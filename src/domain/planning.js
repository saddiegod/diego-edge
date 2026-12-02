import { addDays, instantAt, mergedTime, weekOf } from './dates.js'

export const CATEGORIES = {
  poker: 'Póker', study: 'Estudio de póker', review: 'Revisión de manos',
  university: 'Universidad', work: 'Trabajo', exercise: 'Ejercicio',
  sleep: 'Sueño', rest: 'Descanso', personal: 'Tiempo personal', social: 'Vida social', other: 'Otra actividad',
}

export const checkinSignals = {
  alcohol: 'Consumí alcohol recientemente',
  chasing: 'Siento urgencia por recuperar pérdidas',
  tired: 'Me cuesta mantener la atención por cansancio',
  time: 'Tengo poco tiempo para jugar con calma',
}

export function readiness(flags) {
  if (flags.chasing || flags.alcohol) return 'Pospón la sesión. Registraste una señal que conviene atender antes de tomar decisiones con dinero.'
  if (flags.tired || flags.time) return 'Considera descansar o mover la sesión a otro momento.'
  return 'No marcaste señales en este registro. Decide según cómo te sientes y el tiempo que tienes.'
}

export function isScheduled(activity, day) {
  if (day < activity.day) return false
  if (!activity.repeat) return day === activity.day
  const delta = (Date.parse(day) - Date.parse(activity.day)) / 86400000
  return delta % 7 === 0
}

export const activeRecords = (records, kind) =>
  records.filter((record) => (kind == null || record.kind === kind) && !record.payload.voided)

export function intervalsFor(sessions) {
  return sessions.flatMap(({ payload }) => payload.endedAt ? payload.intervals : [])
}

export function weekTotals(day, activities, sessions) {
  const [start, end] = weekOf(day)
  const byCategory = Object.fromEntries(Object.keys(CATEGORIES).map((key) => [key, { planned: 0, actual: 0 }]))
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index))
  for (const { payload } of activities) {
    const category = byCategory[payload.category]
    if (!category) continue
    for (const current of days) {
      if (isScheduled(payload, current)) category.planned += payload.planned
      if (payload.category !== 'poker') category.actual += payload.completed?.[current] ?? 0
    }
  }
  byCategory.poker.actual = mergedTime(intervalsFor(sessions), instantAt(start + 'T00:00'), instantAt(end + 'T00:00')) / 60000
  return byCategory
}
