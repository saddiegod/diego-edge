import test from 'node:test'
import assert from 'node:assert/strict'
import { cents, wallet, grades, upcoming } from '../src/life/model.js'
test('Patrimonio, tarjeta y transferencia interna sin doble gasto', () => {
  const rows = ['Banco', 'Crédito', 'Ahorro'].map((group, id) => ({
    type: 'account',
    currency: 'MXN',
    group,
    id,
    amount: [10000, 2000, 0][id],
  }))
  const move = {
    type: 'move',
    account: 0,
    day: '2026-12-20',
    amount: 1000,
    group: 'Transferencia',
  }
  const w = wallet(
    [
      ...rows,
      { ...move, target: 1 },
      { ...move, target: 2 },
      { ...move, group: 'Gasto', account: 1 },
      { ...move, group: 'Ingreso', day: '2026-11-01' },
    ],
    '2026-12-21',
    'MXN',
  )
  assert.deepEqual([w.net, w.liquid, w.spent, w.income], [8000, 9000, 1000, 0])
  assert.equal(wallet(rows, '2026-12-21', 'USD').accounts.length, 0)
  assert.throws(() =>
    wallet([...rows, { ...move, target: 0 }], '2026-12-21', 'MXN'),
  )
})
test('Importes, entregas y ponderaciones', () => {
  assert.equal(cents('2,50'), 250)
  assert.throws(() => cents('2.501'))
  assert.equal(
    grades([{ type: 'grade', course: 'A', weight: 50, score: 9 }], 'A', 8.8)
      .needed,
    8.6,
  )
  assert.equal(
    upcoming([{ type: 'bill', done: true, due: '2026-12-15' }]).length,
    0,
  )
})
