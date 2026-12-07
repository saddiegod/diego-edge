import test from 'node:test'
import assert from 'node:assert/strict'
import { calendarDays, dayEntries, defaultRoutine, documentIds, isPersonalDocument, layoutOf, overlaps, routineId, shiftCalendar, withOccurrence } from '../src/domain/personal.js'
import { periodActivityTotals, weekTotals } from '../src/domain/planning.js'

const start = '2025-02-03'
const item = { title: 'Lectura', category: 'personal', planned: 15, repeat: 'daily', day: start, time: '11:15', habit: true }
const record = payload => ({ id: 'activity-id', kind: 'activity', payload })

test('agenda diaria, semanal y mensual atraviesan meses, años y febrero bisiesto', () => {
  assert.deepEqual(calendarDays(start, 'day'), [start])
  assert.equal(calendarDays('2024-02-29', 'month').length, 29)
  assert.equal(calendarDays('2027-01-01', 'week')[0], '2026-12-28')
  assert.equal(shiftCalendar('2025-12-31', 'month', 1), '2026-01-01')
})
test('reprogramar una ocurrencia diaria al mismo día que otra conserva ambas, los minutos y los estados', () => {
  const moved = withOccurrence({ ...item, completed: { [start]: 12 } }, start, { day: '2025-02-05', title: 'Otra lectura', state: 'done' })
  const rows = [record(moved)]
  assert.equal(dayEntries(rows, start).length, 0)
  assert.equal(dayEntries(rows, '2025-02-05').length, 2)
  assert.deepEqual(weekTotals(start, rows, []).personal, { planned: 105, actual: 12 })
  assert.equal(periodActivityTotals(start, '2025-02-06', rows).habitDone, 1)
})
test('completar un hábito u omitirlo no atribuye tiempo inventado', () => {
  const done = withOccurrence(item, start, { state: 'done' })
  const skipped = withOccurrence(done, '2025-02-04', { state: 'skipped' })
  const totals = periodActivityTotals(start, '2025-02-05', [record(skipped)])
  assert.equal(totals.habitDone, 1)
  assert.equal(totals.logged, 0)
  assert.equal(dayEntries([record(skipped)], '2025-02-04')[0].state, 'skipped')
})
test('los cambios en una plantilla y las claves de aplicación se aíslan por paso y fecha', async () => {
  const first = defaultRoutine('minimal')
  first.steps[0].title = 'Actividad de prueba'
  assert.notEqual(first.steps[0].title, defaultRoutine('minimal').steps[0].title)
  const id = await routineId('minimal', start, '0')
  assert.equal(await routineId('minimal', start, '0'), id)
  assert.notEqual(await routineId('minimal', start, '1'), id)
  assert.notEqual(await routineId('minimal', '2025-02-04', '0'), id)
  assert.ok(defaultRoutine('normal').steps.every(s => !s.time))
})
test('la distribución conserva orden y visibilidad, y el perfil se distingue por tipo e ID', () => {
  assert.equal(layoutOf().hidden.includes('bankroll'), true)
  assert.deepEqual(layoutOf({ order: ['habits', 'habits', 'unknown'] }).order.slice(0, 2), ['habits', 'schedule'])
  const profile = { kind: 'journal', id: documentIds.profile, payload: { personalDocument: 'profile' } }
  assert.ok(isPersonalDocument(profile))
  assert.equal(isPersonalDocument({ ...profile, id: 'other' }), false)
})
test('solapamientos de bloques reales y recurrencia semanal heredada', () => {
  const weekly = { ...item, repeat: true }
  assert.equal(dayEntries([record(weekly)], '2025-02-10').length, 1)
  assert.equal(dayEntries([record(weekly)], '2025-02-11').length, 0)
  assert.equal(overlaps([item, { ...item, time: '11:30' }]), false)
  assert.equal(overlaps([item, { ...item, time: '11:29' }]), true)
  assert.equal(overlaps([item, { ...item, state: 'skipped' }]), false)
})
