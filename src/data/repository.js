import { supabase } from '../supabase.js'

const PAGE_SIZE = 250

async function allPages(table, owner, keys, signal) {
  const rows = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let query = supabase.from(table).select('*').eq('user_id', owner)
      .range(offset, offset + PAGE_SIZE - 1)
    for (const key of keys) query = query.order(key, { ascending: true })
    if (signal) query = query.abortSignal(signal)
    const { data, error } = await query
    if (error) throw new Error(error.message || 'No se pudo leer ' + table, { cause: error })
    rows.push(...data)
    if (data.length < PAGE_SIZE) return rows
  }
}

export async function fetchSnapshot(owner, signal, previous = {}) {
  const tables = [
    ['records', 'diego_records', ['id']],
    ['sessions', 'sessions', ['id']],
    ['habits', 'daily_habits', ['id']],
  ]
  const results = await Promise.allSettled(tables.map(([, table, keys]) => allPages(table, owner, keys, signal)))
  const data = {}
  const errors = {}
  results.forEach((result, index) => {
    const [key] = tables[index]
    data[key] = result.status === 'fulfilled' ? result.value : previous[key] ?? null
    if (result.status === 'rejected') errors[key] = result.reason.message
  })
  return { ...data, errors, fetchedAt: new Date().toISOString() }
}

export const fetchHistory = (owner) => allPages('diego_ledger_history', owner, ['record_id', 'revision'])

export async function sendWrite(write, signal) {
  const { p_id, p_kind, p_payload, p_revision, p_mutation } = write
  const { data, error, status } = await supabase.rpc('diego_save_record', {
    p_id, p_kind, p_payload, p_revision, p_mutation,
  }).abortSignal(signal)
  if (error) throw Object.assign(new Error('No se pudo sincronizar.'), {
    rejected: status === 400 || status === 422,
  })
  return data?.id != null ? data : null
}
