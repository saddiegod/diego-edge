import test from 'node:test'
import assert from 'node:assert/strict'
import { pokerBreak } from '../src/domain/pokerBreak.js'
test('Descanso por calendario, al reabrir y al cerrar sesión', () => {
  const at = time => Date.parse('2026-12-08T' + time + '-06:00')
  const session = { startedAt: at('10:37') }
  assert.equal(pokerBreak(at('10:37'), session).target, at('10:55'))
  assert.equal(pokerBreak(at('10:54'), session).seconds, 60)
  assert.equal(pokerBreak(at('10:55'), session).seconds, 300)
  assert.equal(pokerBreak(at('10:59:58'), session).seconds, 2)
  assert.equal(pokerBreak(at('11:00'), session).active, false)
  assert.equal(pokerBreak(at('11:01'), {...session, endedAt: at('11:00')}), null)
})

import { dayDraft } from '../src/domain/personal.js'
test('Plantillas editables con traslado y escuela flexible', () => {
  const gym = dayDraft('Con gimnasio').steps
  assert.deepEqual(gym, dayDraft('Con gimnasio').steps)
  assert.ok(gym.every(step => /^[a-zA-Z0-9-]{1,40}$/.test(step.slot)))
  assert.equal(gym.find(s => s.category === 'exercise').time, '07:00')
  assert.equal(gym.find(s => s.category === 'university').planned, 180)
  assert.equal(gym.find(s => s.category === 'university').time, '')
  assert.ok(!dayDraft('Domingo').steps.some(s => s.category === 'poker'))
})
