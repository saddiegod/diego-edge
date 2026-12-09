import test from 'node:test'
import assert from 'node:assert/strict'
import {
  exercises,
  loggedPhase,
  modes,
  newClock,
  plan,
  progression,
  remaining,
  toggleClock,
  weekBody,
} from '../src/coach/domain.js'

test('cada modalidad y equipo suma el tiempo anunciado e incluye calentamiento y vuelta a la calma', () => {
  for (const mode of Object.keys(modes))
    for (const m of [10, 20, 30, 45])
      for (const eq of [[], ['chair'], ['weights'], ['weights', 'chair']]) {
        const steps = plan(mode, m, eq)
        assert.equal(
          steps.reduce((n, p) => n + p.seconds, 0),
          m * 60,
        )
        assert.equal(steps[0].phase, 'Calentamiento')
        assert.equal(steps.at(-1).phase, 'Vuelta a la calma')
        for (const p of steps) {
          assert.ok(exercises[p.key])
          assert.ok(p.seconds > 0)
          if (p.key === 'chair') assert.ok(eq.includes('chair'))
          if (p.key === 'curl') assert.ok(eq.includes('weights'))
        }
      }
})
test('suspender cinco minutos, recargar durante una pausa y volver tarde no suma tiempo extra', () => {
  const c = newClock(300, 1000)
  const paused = toggleClock(c, 61000)
  assert.equal(remaining(JSON.parse(JSON.stringify(paused)), 1000000), 240000)
  const resumed = toggleClock(paused, 1000000)
  assert.equal(remaining(resumed, 1300000), 0)
  const log = loggedPhase({ steps: [{ key: 'recovery' }], index: 0, clock: resumed }, 3000000, '')
  assert.equal(log.ms, 300000)
  assert.equal(log.reps, null)
})
test('la progresión optativa exige dos sesiones cómodas y recuperación actual', () => {
  const w = { mode: 'strength', complete: true, effort: 4, comfort: 'bien' }
  assert.ok(progression([w, w], 'bien'))
  assert.equal(progression([w, w], 'rest'), false)
  for (const patch of [{ effort: null }, { effort: 8 }, { comfort: 'dolor' }, { complete: false }])
    assert.equal(progression([w, { ...w, ...patch }], 'bien'), false)
  assert.equal(progression([w], 'bien'), false)
})
test('peso medio por días y actividad confirmada sin imputar datos', () => {
  const result = weekBody(
    [
      { day: '2026-01-03', kg: 70 },
      { day: '2026-01-03', kg: 72 },
      { day: '2026-01-04', kg: 75 },
    ],
    [
      { day: '2026-01-04', minutes: 4 },
      { day: '2026-01-04', minutes: 6 },
    ],
    '2026-01-06',
  )
  assert.equal(result.current.mean, 73)
  assert.equal(result.change, null)
  assert.equal(result.minutes, 10)
  assert.equal(result.days, 1)
})
