// Invoke from Supabase Cron using a server-only bearer secret.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'
const secret = (name: string) => Deno.env.get(name)
Deno.serve(async (req) => {
  if (
    req.method !== 'POST' ||
    !secret('COACH_CRON_SECRET') ||
    req.headers.get('authorization') !== 'Bearer ' + secret('COACH_CRON_SECRET')
  )
    return new Response(null, { status: 403 })
  const db = createClient(secret('SUPABASE_URL')!, secret('SUPABASE_SERVICE_ROLE_KEY')!)
  webpush.setVapidDetails(
    secret('VAPID_SUBJECT')!,
    secret('VAPID_PUBLIC_KEY')!,
    secret('VAPID_PRIVATE_KEY')!,
  )
  const { data, error } = await db.rpc('diego_claim_push')
  if (error) return new Response(null, { status: 503 })
  for (const job of data) {
    const current = () =>
      db
        .from('diego_push_jobs')
        .select('id')
        .eq('owner', job.owner)
        .eq('id', job.id)
        .eq('claim_id', job.claim_id)
        .maybeSingle()
    const result = await db
      .from('diego_push_devices')
      .select('keys')
      .eq('owner', job.owner)
      .eq('endpoint', job.endpoint)
      .maybeSingle()
    if (!result.data || !(await current()).data) continue
    let code = 0
    try {
      const u = new URL(job.endpoint)
      if (
        u.protocol !== 'https:' ||
        u.username ||
        u.password ||
        u.port ||
        !/^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com)$/.test(
          u.hostname,
        )
      )
        throw { statusCode: 400 }
      const response = await webpush.sendNotification(
        { endpoint: job.endpoint, keys: result.data.keys },
        JSON.stringify({ id: job.id }),
        { TTL: 300, timeout: 8000 },
      )
      code = response.statusCode
    } catch (err) {
      code = err && typeof err === 'object' && 'statusCode' in err ? Number(err.statusCode) || 0 : 0
    }
    if (code === 404 || code === 410) {
      await db.from('diego_push_devices').delete().eq('owner', job.owner).eq('endpoint', job.endpoint)
      continue
    }
    const retry = (code === 0 || code === 429 || code >= 500) && job.attempts < 3
    const status = code >= 200 && code < 300 ? 'accepted' : retry ? 'pending' : 'failed'
    await db
      .from('diego_push_jobs')
      .update({
        status,
        response_code: code,
        lease_until: retry ? new Date(Date.now() + 60000 * job.attempts).toISOString() : null,
      })
      .eq('owner', job.owner)
      .eq('id', job.id)
      .eq('claim_id', job.claim_id)
  }
  return Response.json({ claimed: data.length })
})
