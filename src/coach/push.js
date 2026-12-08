import { supabase } from '../supabase.js'
export const publicKey = import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY
export function pushAvailable() {
  return Boolean(
    publicKey && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  )
}
async function registration() {
  const sw = await navigator.serviceWorker.getRegistration()
  if (!sw?.active) throw new Error('La PWA todavía no tiene un service worker activo. Recarga el Preview.')
  return sw
}
async function check(query) {
  const { data, error } = await query
  if (error)
    throw new Error('Supabase no confirmó el cambio. Revisa la conexión y la configuración de Push.')
  return data
}
export async function subscribe(owner) {
  if ((await Notification.requestPermission()) !== 'granted')
    throw new Error('El dispositivo no concedió permiso.')
  const manager = (await registration()).pushManager
  const bytes = Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')), (v) =>
    v.charCodeAt(0),
  )
  const sub =
    (await manager.getSubscription()) ??
    (await manager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes }))
  const payload = sub.toJSON()
  await check(
    supabase
      .from('diego_push_devices')
      .upsert({ owner, endpoint: sub.endpoint, keys: payload.keys }, { onConflict: 'owner,endpoint' }),
  )
}
export async function schedule(owner, id, due, category) {
  if (!Number.isFinite(due) || due <= Date.now()) throw new Error('Elige una hora futura.')
  const sub = await (await registration()).pushManager.getSubscription()
  if (!sub) throw new Error('Activa primero los avisos en este dispositivo.')
  await check(
    supabase
      .from('diego_push_jobs')
      .insert({ owner, id, endpoint: sub.endpoint, due_at: new Date(due).toISOString(), category }),
  )
}
export const cancel = (owner, id) =>
  check(supabase.from('diego_push_jobs').delete().eq('owner', owner).eq('id', id))
export const listJobs = (owner) =>
  check(
    supabase
      .from('diego_push_jobs')
      .select('id,due_at,category,status')
      .eq('owner', owner)
      .order('due_at', { ascending: false })
      .limit(25),
  )
export async function revoke(owner) {
  const sub = await (await registration()).pushManager.getSubscription()
  if (sub) {
    await check(
      supabase.from('diego_push_devices').delete().eq('owner', owner).eq('endpoint', sub.endpoint),
    )
    await sub.unsubscribe()
  }
}
