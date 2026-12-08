import { addDays, validDay, weekOf } from './dates.js'

// Stable per account (the database primary key includes user_id).
export const documentIds = {
  profile: '85cd629e-55a2-41b2-af1e-68d2b373b400',
  layout: '85cd629e-55a2-41b2-af1e-68d2b373b401',
  minimal: '85cd629e-55a2-41b2-af1e-68d2b373b402',
  normal: '85cd629e-55a2-41b2-af1e-68d2b373b403',
  productive: '85cd629e-55a2-41b2-af1e-68d2b373b404',
}
export function isPersonalDocument(row) {
  return row.kind === 'journal' && documentIds[row.payload.personalDocument] === row.id
}
export const routineNames = { minimal: 'Día mínimo', normal: 'Día normal', productive: 'Día productivo' }
const defaults = {
  minimal: [['Comer con calma', 'personal', 20], ['Tomar una pausa', 'rest', 10]],
  normal: [['Desayunar', 'personal', 20], ['Dedicar tiempo al estudio', 'university', 30], ['Salir a caminar', 'exercise', 15], ['Descansar', 'rest', 15]],
  productive: [['Preparar una comida', 'personal', 30], ['Trabajar en un proyecto', 'work', 45], ['Hacer una pausa', 'rest', 15], ['Tiempo libre', 'personal', 30]],
}
export function defaultRoutine(key) {
  return { name: routineNames[key], steps: defaults[key].map(([title, category, planned], i) => ({
    slot: String(i), title, category, planned, time: '', priority: false,
  })) }
}
export const cardNames = { schedule: 'Mi agenda', priorities: 'Prioridades', habits: 'Hábitos', wellbeing: 'Mi estado', bankroll: 'Bankroll' }
export function layoutOf(saved = {}) {
  const order = [...new Set([...(saved.order ?? []), ...Object.keys(cardNames)])].filter(key => Object.hasOwn(cardNames, key))
  return { order, hidden: saved.hidden ?? ['bankroll'] }
}
export function calendarDays(anchor, view) {
  if (view === 'day') return [anchor]
  const start = view === 'week' ? weekOf(anchor)[0] : anchor.slice(0, 7) + '-01'
  const length = view === 'week' ? 7 : new Date(Date.UTC(+anchor.slice(0, 4), +anchor.slice(5, 7), 0)).getUTCDate()
  return Array.from({ length }, (_, i) => addDays(start, i))
}
export function shiftCalendar(day, view, direction) {
  if (view !== 'month') return addDays(day, direction * (view === 'week' ? 7 : 1))
  const date = new Date(day.slice(0, 7) + '-01T12:00Z')
  date.setUTCMonth(date.getUTCMonth() + direction)
  return date.toISOString().slice(0, 10)
}
export function normallyScheduled(item, day) {
  if (!validDay(item.day) || day < item.day) return false
  if (item.repeat === 'daily') return true
  if (!item.repeat) return day === item.day
  return (Date.parse(day) - Date.parse(item.day)) % (7 * 86400000) === 0
}
// An exception belongs to its original occurrence even after moving across days.
export function occurrences(item, day) {
  const changes = item.occurrences ?? {}
  const sources = normallyScheduled(item, day) && (!changes[day]?.day || changes[day].day === day) ? [day] : []
  for (const [source, change] of Object.entries(changes)) {
    if (source !== day && change.day === day) sources.push(source)
  }
  return sources.map(source => {
    const change = changes[source] ?? {}
    return { source, day, title: change.title ?? item.title, time: change.time ?? item.time,
      state: change.state ?? (item.completed?.[source] != null ? 'done' : 'pending'),
      actual: item.completed?.[source] ?? null, planned: item.planned, allDay: item.allDay, priority: item.priority }
  })
}
export function dayEntries(records, day) {
  return records.filter(r => r.kind === 'activity' && !r.payload.voided)
    .flatMap(record => occurrences(record.payload, day).map(event => ({ ...event, record })))
    .sort((a, b) => (a.allDay ? '' : a.time || '99').localeCompare(b.allDay ? '' : b.time || '99') ||
      (a.record.payload.routineIndex ?? 999) - (b.record.payload.routineIndex ?? 999) || a.title.localeCompare(b.title))
}
export function withOccurrence(item, source, changes) {
  const previous = item.occurrences?.[source] ?? {}
  return { ...item, occurrences: { ...item.occurrences, [source]: { ...previous, ...changes } } }
}
export function overlaps(entries) {
  const start = e => Number(e.time.slice(0, 2)) * 60 + Number(e.time.slice(3))
  const scheduled = entries.filter(e => e.time && e.state !== 'skipped')
  return scheduled.some((e, index) => scheduled.slice(index + 1).some(other =>
    start(e) < start(other) + other.planned && start(other) < start(e) + e.planned))
}
// Deterministic keys let two devices apply the same template without duplicating steps.
export async function routineId(key, day, slot) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(['diego.routine.v1', key, day, slot].join('/'))))
  bytes[6] = (bytes[6] & 15) | 128
  bytes[8] = (bytes[8] & 63) | 128
  const hex = [...bytes.slice(0, 16)].map(n => n.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

export const dayStyles = ['Normal', 'Con gimnasio', 'Sin gimnasio', 'Descanso', 'Sábado', 'Domingo', 'Personalizado']
export function dayDraft(style) {
  const gym = style === 'Con gimnasio'
  const flexible = ['Sábado', 'Domingo', 'Descanso'].includes(style)
  const steps = style === 'Personalizado' ? [] : [
    ['Despertar', 'personal', 10, gym ? '06:15' : '08:30'],
    ...(gym ? [['Gimnasio', 'exercise', 50, '07:00'], ['Aseo, traslado y preparar desayuno', 'personal', 60, '07:50']] : []),
    ...(!flexible ? [['Sesión matutina (fin estimado)', 'poker', 360, '09:00']] : []),
    ['Desayuno preparado', 'personal', 25, '10:00'], ['Comida', 'personal', 40, '16:00'],
    ...(!flexible ? [['Escuela en línea', 'university', 180, '']] : []),
    ['Cena', 'personal', 30, '20:00'], ['Leer o escribir', 'personal', 30, flexible ? '' : '22:00'],
  ]
  return { name: style, steps: steps.map(([title, category, planned, time]) => ({
    title, category, planned, time, priority: false, slot: 'base-' + title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 35),
  })) }
}
