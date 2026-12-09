import { addDays, instantAt, mergedTime, weekOf } from './dates.js'

import { occurrences } from './personal.js'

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

export function readiness(flags = {}, context = {}) {
  if (flags.chasing || flags.alcohol) return 'Pospón la sesión. Registraste una señal que conviene atender antes de tomar decisiones con dinero.'
  if (flags.tired || flags.time || context.fatigue >= 4 || context.impulsivity >= 4 || context.available === 0) return 'Considera descansar o mover la sesión a otro momento.'
  return 'No marcaste señales en este registro. Decide según cómo te sientes y el tiempo que tienes.'
}

export function isScheduled(activity, day) {
  return occurrences(activity, day).length > 0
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
    const key = categoryKey(payload)
    const category = byCategory[key] ??= { planned: 0, actual: 0 }
    for (const current of days) {
      for (const event of occurrences(payload, current)) {
        category.planned += event.planned ?? 0
        if (payload.category !== 'poker') category.actual += event.actual ?? 0
      }
      if (!isScheduled(payload, current) && !payload.occurrences?.[current]?.day && payload.category !== 'poker') category.actual += payload.completed?.[current] ?? 0
    }
  }
  byCategory.poker.actual = mergedTime(intervalsFor(sessions), instantAt(start + 'T00:00'), instantAt(end + 'T00:00')) / 60000
  return byCategory
}

export const categoryKey = (activity) => activity.customCategory ? 'custom:' + activity.customCategory : Object.hasOwn(CATEGORIES, activity.category) ? activity.category : 'other'
export const categoryLabel = (key) => CATEGORIES[key] ?? key.slice(7)

export function periodActivityTotals(start, end, records) {
  const activities = records.filter(({ kind }) => kind === 'activity')
  const totals = { study: 0, planned: 0, logged: 0, habitDone: 0, habitPlanned: 0 }
  for (const { payload: item } of activities) {
    for (let day = start; day < end; day = addDays(day, 1)) {
      const events = occurrences(item, day)
      for (const event of events) {
        totals.planned += event.planned ?? 0
        if (item.habit) {
          totals.habitPlanned += 1
          if (event.state === 'done') totals.habitDone += 1
        }
      }
      const duration = events.length ? events.reduce((n, e) => n + (e.actual ?? 0), 0)
        : (item.occurrences?.[day]?.day ? 0 : item.completed?.[day] ?? 0)
      totals.logged += duration
      if (['study', 'review'].includes(item.category)) totals.study += duration
    }
  }
  return totals
}
