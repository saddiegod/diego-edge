import test from 'node:test'
import assert from 'node:assert/strict'
import {
  interpret,
  statement,
  patterns,
  periodOf,
  timeline,
  nextMonth,
  flow,
} from '../src/local/context.js'
import { wallet } from '../src/life/model.js'
import { backup, empty, merge, unpack } from '../src/local/store.js'
const today = '2026-12-21'
const accounts = ['Norte', 'Sur'].map((title) => ({
  title,
  id: title,
  currency: 'MXN',
  type: 'account',
  group: 'Banco',
  amount: 50000,
}))
const parse = (s, rows = accounts) => interpret(s, today, { projects: 'Galería digital' }, rows)
test('Transferencia, gasto y previsión conservan la contabilidad separada', () => {
  const transfer = parse('Transferí 500 pesos de Norte a Sur.')
  const cost = parse('Gasté 250 pesos en comida.')
  const bill = parse('Cine me cobra 299 pesos cada mes.')
  assert.equal(bill.day, '')
  assert.equal(bill.monthly, true)
  assert.equal(bill.amount, 29900)
  assert.equal(cost.category, 'comida')
  const w = wallet([...accounts, transfer, cost, bill], today, 'MXN')
  assert.equal(w.net, 75000)
  assert.equal(w.accounts[1].balance, 100000)
  assert.deepEqual(flow(w.moves), [['2026-12', -25000]])
  assert.equal(parse('Pagué en comida').amount, null)
  assert.throws(() => parse('Pagué 1,000'))
  assert.throws(() => parse('Gasté 20 y 30'))
  assert.equal(parse('Recibí 30 USD').account, '')
})
test('Agenda, compras, calificación y contexto creativo', () => {
  assert.equal(parse('Tengo un examen el viernes').day, '2026-12-25')
  assert.equal(parse('Recuérdame llamar mañana').day, '2026-12-22')
  assert.equal(parse('Saqué 9.5 en Física').score, 9.5)
  assert.equal(parse('Terminé una exposición de Galería').project, 'Galería digital')
  assert.equal(parse('Compré unos tenis').type, 'purchase')
  assert.equal(parse('Gasté 20 ayer').day, '2026-12-20')
  assert.equal(periodOf('2027-01-01', 'Semana'), '2026-12-28')
  assert.equal(nextMonth(nextMonth('2024-01-31'), 31), '2024-03-31')
  assert.equal(nextMonth('2025-01-31'), '2025-02-28')
})
test('CSV no duplica movimientos y detecta patrones sin cargar previsiones', () => {
  const csv =
    'fecha,cuenta,importe,concepto,categoria\n2026-11-01,Norte,-5.50,Cine,Ocio\n2026-12-01,Norte,-5.50,Cine,Ocio'
  const rows = statement(csv, accounts, [], today).items.map((x) => x.move)
  assert.equal(patterns(rows).length, 1)
  assert.equal(statement(csv, accounts, rows, today).skipped, 2)
  assert.equal(wallet([...accounts, ...rows], today, 'MXN').net, 98900)
  assert.throws(() => statement(csv.replace('Cine', 'Traspaso'), accounts, [], today))
  assert.throws(() => statement(csv.replace('2026', '2027'), accounts, [], today))
})
test('Respaldo privado, conflicto y fechas sin inventar', async () => {
  const state = { ...empty(), memory: { projects: 'Galería' } }
  assert.deepEqual(merge(empty(), await unpack(await backup(state))), state)
  assert.throws(() => merge(state, { ...empty(), memory: { name: 'Test' } }))
  assert.deepEqual(
    timeline([{ kind: 'journal', payload: { note: 'x' }, updated_at: new Date().toISOString() }]),
    [],
  )
})
