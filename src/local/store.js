import { wallet } from '../life/model.js'
import { changeDraft, readTimer } from '../data/cache.js'
const key = 'diego:local:2'
export const empty = () => ({
  records: [],
  legacySessions: [],
  legacyDailyHabits: [],
  financialHistory: [],
  revisions: [],
  version: 2,
  serial: 0,
})
export async function read() {
  return (await readTimer(key)) ?? empty()
}
export async function commit(serial, change) {
  return changeDraft(key, (previous) => {
    const state = previous ?? empty()
    if (state.serial !== serial) throw Error('Hubo un cambio en otra pestaña. Recarga antes de guardar.')
    const next = change(state)
    return { ...next, serial: serial + 1 }
  })
}
export function write(state, kind, payload, existing) {
  const old = state.records.find((x) => x.id === existing?.id)
  if (existing && old?.revision !== existing.revision) throw Error('Revisa la versión guardada.')
  const row = {
    id: old?.id ?? crypto.randomUUID(),
    kind,
    payload:
      old?.payload.project && kind === 'journal' ? { project: old.payload.project, ...payload } : payload,
    revision: (old?.revision ?? 0) + 1,
    updated_at: new Date().toISOString(),
  }
  return {
    ...state,
    records: [row, ...state.records.filter((x) => x.id !== row.id)],
    revisions: old ? [...state.revisions, old] : state.revisions,
  }
}
async function checksum(data) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(data)))
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}
export async function backup(state) {
  return { format: 'diego-local', data: state, digest: await checksum(state) }
}
export async function unpack(file) {
  if (Array.isArray(file) && file.length === 1 && file[0]?.diego) file = file[0].diego
  let state = file.data
  if (file.format === 'diego-local') {
    if (state?.version !== 2 || file.digest !== (await checksum(state)))
      throw Error('El respaldo está dañado.')
  } else if (file.version === 1 && (Array.isArray(file.records) || Array.isArray(file.legacySessions))) {
    state = {
      ...empty(),
      ...file,
      version: 2,
      records: file.records ?? [],
      legacySessions: file.legacySessions ?? [],
      legacyDailyHabits: file.legacyDailyHabits ?? [],
    }
    for (const w of file.pending ?? []) {
      const old = state.records.find((r) => r.id === w.p_id)
      if (old?.mutation_id === w.p_mutation) continue
      if ((old?.revision ?? 0) !== w.p_revision)
        throw Error('Hay cambios pendientes en conflicto. Conserva el archivo original.')
      state.records = [
        {
          kind: w.p_kind,
          id: w.p_id,
          payload: w.p_payload,
          revision: w.p_revision + 1,
          updated_at: new Date(w.queuedAt).toISOString(),
        },
        ...state.records.filter((r) => r.id !== w.p_id),
      ]
    }
  } else throw Error('Elige un respaldo JSON de Diego.')
  for (const field of ['records', 'legacySessions', 'legacyDailyHabits', 'revisions', 'financialHistory'])
    if (!Array.isArray(state[field])) throw Error('Faltan datos del respaldo.')
  if (state.records.some((r) => !r.id || !r.kind || !r.payload || !Number.isInteger(r.revision)))
    throw Error('Registro inválido.')
  return state
}
export function merge(current, incoming) {
  const result = { ...incoming, ...current }
  const m = incoming.memory
  if (m !== undefined) {
    if (
      !m ||
      typeof m !== 'object' ||
      Array.isArray(m) ||
      Object.values(m).some((v) => typeof v !== 'string') ||
      (m.primary && !['USD', 'MXN'].includes(m.primary))
    )
      throw Error('Perfil inválido.')
    if (Object.keys(m).length) {
      if (Object.keys(current.memory || {}).length && JSON.stringify(current.memory) !== JSON.stringify(m))
        throw Error('Los perfiles difieren. Importa en un espacio vacío.')
      result.memory = m
    }
  }
  for (const name of ['records', 'legacySessions', 'legacyDailyHabits', 'financialHistory', 'revisions']) {
    const index = new Map()
    for (const row of [...current[name], ...incoming[name]]) {
      const id = JSON.stringify([
        row.id ?? row.record_id,
        ['financialHistory', 'revisions'].includes(name) ? row.revision : null,
      ])
      if (index.has(id) && JSON.stringify(index.get(id)) !== JSON.stringify(row))
        throw Error('Versiones distintas del mismo registro. Importa en un espacio vacío.')
      index.set(id, row)
    }
    result[name] = [...index.values()]
  }
  if (
    current.legacySettings &&
    incoming.legacySettings &&
    JSON.stringify(current.legacySettings) !== JSON.stringify(incoming.legacySettings)
  )
    throw Error('El capital anterior no coincide.')
  if (result.records.filter((x) => x.kind === 'settings').length > 1)
    throw Error('Ya existe una configuración de póker. Importa en un espacio vacío.')
  const personal = result.records
    .filter((r) => r.payload.lifeV1)
    .map((r) => ({ ...r.payload.lifeV1, id: r.id }))
  for (const row of personal) {
    if (row.type === 'move' && !personal.some((a) => a.type === 'account' && a.id === row.account))
      throw Error('Falta la cuenta de un movimiento.')
    if (row.amount != null && !Number.isSafeInteger(row.amount)) throw Error('Importe inválido.')
  }
  for (const code of ['MXN', 'USD']) wallet(personal, '9999-12-31', code)
  return result
}
