import assert from 'node:assert/strict'
import test from 'node:test'
import { dayAt, instantAt, mergedTime, validDay, weekOf } from '../src/domain/dates.js'
import { centsFrom, exposure, ledger, profitBetween, tournamentStats, tournamentTotals } from '../src/domain/finance.js'
import { isScheduled, readiness, weekTotals } from '../src/domain/planning.js'
import { callMath } from '../src/domain/poker.js'
import { tournamentAmounts, tournamentFixture } from './tournament-fixture.mjs'
import { tournamentPerformance, tournamentReport } from '../src/domain/tournamentPerformance.js'
import { financeFixture, fixtureBalances } from './finance-fixture.mjs'
import { legacyCsv } from '../src/data/export.js'

const day = '2026-12-02'
const record = (kind, payload) => ({ kind, payload: { day, ...payload } })
const tournament = { day, completed: true, buyIn: 250, reentries: 1, addOns: 25, prize: 700, bounty: 75, otherPrizes: 0, place: 2 }

test('centavos exactos y validación de precisión', () => {
  assert.equal(centsFrom('2.50'), 250)
  assert.equal(centsFrom('-0.10', { signed: true }), -10)
  assert.equal(centsFrom('', { optional: true }), null)
  assert.throws(() => centsFrom('1.234'))
  assert.throws(() => centsFrom('-1'))
})

test('coste, premios y entradas de un torneo sin contar la comisión dos veces', () => {
  const row = { ...tournament, rake: 30 }
  assert.deepEqual(tournamentTotals(row), { entries: 2, cost: 525, awards: 775, net: 250 })
  assert.deepEqual(tournamentTotals({ ...row, completed: false }), { entries: 2, cost: 525, awards: null, net: null })
})

test('ROI, ABI y entradas usan torneos cerrados, con resultados ganadores y perdedores', () => {
  const result = tournamentStats([
    tournament, { ...tournament, buyIn: 100, reentries: 0, addOns: 0, prize: 0, bounty: 0, otherPrizes: 0, place: null },
    { ...tournament, completed: false },
  ])
  assert.equal(result.abi, 200)
  assert.equal(result.roi, 150 / 625)
  assert.equal(result.paidShare, 0.5)
  assert.equal(result.entries, 3)
  assert.equal(result.pending, 1)
  assert.equal(tournamentStats([]).roi, null)
})

test('saldo, rendimiento y exposición pendiente contablemente separados', () => {
  const records = [
    record('transaction', { type: 'deposit', amount: 5000 }),
    record('transaction', { type: 'withdrawal', amount: 2500 }),
    record('transaction', { type: 'rakeback', amount: 25 }),
    record('tournament', tournament),
    record('tournament', { ...tournament, completed: false, buyIn: 100, addOns: 0, reentries: 0 }),
    record('session', { cashResult: -50, endedAt: instantAt(day + 'T09:05') }),
    record('session', { cashResult: 3000, endedAt: null }),
  ]
  const historic = [
    { type: 'sports', amount: 500, date: day },
    { type: 'leak', amount: 800, date: day },
    { type: 'cash', amount: 1000, archived: true, date: day },
    { type: 'cash', amount: '1.00', date: '2026-11-25' },
  ]
  const data = ledger({ opening: 1000 }, records, historic)
  assert.equal(data.balance, 3725)
  assert.equal(data.profit, 325)
  assert.equal(profitBetween(data.events, '2026-11-30', '2026-12-07'), 225)
  assert.equal(ledger({ opening: null }, records, historic).balance, null)
})

test('exposición mezcla precios y permite un saldo hipotético bajo la reserva', () => {
  assert.deepEqual(exposure(1000, 800, [{ price: 25, count: 2 }, { price: 150, count: 2 }]), {
    cost: 350, entries: 4, remaining: 650, aboveReserve: -150, fraction: 0.35, average: 87.5,
  })
  assert.equal(exposure(0, 0, []).fraction, null)
})

test('fechas independientes del dispositivo y semana desde el lunes', () => {
  assert.equal(dayAt(Date.parse('2026-12-02T05:59:00Z')), '2026-12-01')
  assert.equal(instantAt('2026-12-02T00:00'), Date.parse('2026-12-02T06:00:00Z'))
  assert.deepEqual(weekOf('2026-12-06'), ['2026-11-30', '2026-12-07'])
  assert.equal(validDay('2026-02-30'), false)
  assert.ok(Number.isNaN(instantAt('2026-02-30T12:00')))
})

test('horas reales excluyen solapamientos y recortan al periodo', () => {
  assert.equal(mergedTime([[0, 120], [30, 80], [90, 160], [300, 320]], 20, 305), 145)
  const time = (hour) => instantAt(day + 'T' + hour)
  const sessions = [
    record('session', { endedAt: time('12:30'), intervals: [[time('11:00'), time('12:00')], [time('12:15'), time('12:30')]] }),
    record('session', { endedAt: time('12:00'), intervals: [[time('11:30'), time('12:00')]] }),
  ]
  const activities = [record('activity', { planned: 40, category: 'study', repeat: true, completed: { [day]: 25 } })]
  const result = weekTotals(day, activities, sessions)
  assert.deepEqual(result.poker, { planned: 0, actual: 75 })
  assert.deepEqual(result.study, { planned: 40, actual: 25 })
  assert.equal(isScheduled(activities[0].payload, '2026-12-09'), true)
  assert.equal(isScheduled(activities[0].payload, '2026-11-25'), false)
})

test('readiness utiliza señales declaradas y cálculos de call usan equity como supuesto', () => {
  assert.match(readiness({ chasing: true }), /Pospón/)
  assert.match(readiness({}), /No marcaste/)
  assert.deepEqual(callMath(120, 40, 0.3), { requiredEquity: 0.25, ev: 8 })
  assert.equal(callMath(120, 40, 1.1), null)
  assert.equal(callMath(120, 0), null)
})

test('CSV conserva archivados, notas y escape para hojas de cálculo', () => {
  const csv = legacyCsv([{ id: 1, type: 'sports', archived: true, note: '=1+2' },
    { id: 2, note: 'Dijo "hola", ayer\nSegunda línea' }])
  assert.match(csv, /"'=1\+2"/)
  assert.match(csv, /"true"/)
  assert.match(csv, /"Dijo ""hola"", ayer\nSegunda línea"/)
})

test('calendario agrupa resultados por día y mide drawdown diario', async () => {
  const { placementShare, summarizeTournamentResults } = await import('../src/domain/finance.js')
  const stats = summarizeTournamentResults([
    tournament,
    { ...tournament, day: '2026-12-03', prize: 0, bounty: 25, addOns: 0 },
    { ...tournament, day: '2026-12-04', prize: 500, bounty: 200, addOns: 0 },
  ])
  assert.equal(stats.best, 250)
  assert.equal(stats.worst, -475)
  assert.equal(stats.drawdown, 475)
  assert.equal(stats.itm, 2 / 3)
  assert.equal(stats.days.get('2026-12-04').cumulative, -25)
  assert.equal(placementShare(1, 100), 1)
  assert.equal(placementShare(100, 100), 0)
  assert.equal(placementShare(null, 100), null)
})

test('la configuración de prueba excluye Supabase de producción y claves privadas', async () => {
  const { backendConfig } = await import('../src/data/backendConfig.js')
  const key = 'sb_publishable_fixture_only'
  const production = 'https://rqtdnapngdqhnewzdwzo.supabase.co'
  assert.ok(backendConfig({}).problem)
  assert.ok(backendConfig({ VITE_SUPABASE_URL: production, VITE_SUPABASE_PUBLISHABLE_KEY: key, VITE_VERCEL_ENV: 'preview' }).problem)
  assert.ok(backendConfig({ VITE_SUPABASE_URL: production, VITE_SUPABASE_PUBLISHABLE_KEY: key }).problem)
  assert.ok(backendConfig({ VITE_SUPABASE_URL: production, VITE_SUPABASE_PUBLISHABLE_KEY: key, VITE_VERCEL_ENV: 'production', VITE_VERCEL_GIT_COMMIT_REF: 'feature' }).problem)
  assert.equal(backendConfig({ VITE_SUPABASE_URL: production, VITE_SUPABASE_PUBLISHABLE_KEY: key, VITE_VERCEL_ENV: 'production', VITE_VERCEL_GIT_COMMIT_REF: 'main' }).url, production)
  for (const invalid of ['https://fixture-diego.supabase.co.attacker.test', 'https://fixture-diego.supabase.co/path', 'http://fixture-diego.supabase.co']) {
    assert.ok(backendConfig({ VITE_SUPABASE_URL: invalid, VITE_SUPABASE_PUBLISHABLE_KEY: key }).problem)
  }
  assert.ok(backendConfig({ VITE_SUPABASE_URL: 'https://fixture-diego.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_example' }).problem)
  assert.equal(backendConfig({ VITE_SUPABASE_URL: 'https://fixture-diego.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: key }).key, key)
})

test('el gráfico arrastra el saldo anterior y conserva datos fechados junto a historial sin fecha', async () => {
  const { financialHistory, financeWindow } = await import('../src/domain/finance.js')
  const events = [
    { day: '2026-10-01', balance: 1000 },
    { day: '2026-12-02', balance: -500 },
    { day: '2026-12-02', balance: 50 },
    { day: null, balance: 100 },
    { day: '2026-02-30', balance: 200 },
    { day: '2026-12-03', balance: 99 },
  ]
  const window = financeWindow('2026-12-02', '7', events)
  const series = financialHistory(events, 5000, window)
  assert.deepEqual(series.points.map(({ day, amount, uncertain }) => [day, amount, uncertain]), [['2026-12-02', 5550, true]])
  assert.deepEqual([series.initial, series.final, series.minimum, series.maximum, series.undated, series.afterPeriod],
    [6000, 5550, 5550, 6000, 2, 1])
  assert.equal(financialHistory(events, null, window), null)
  assert.deepEqual(financialHistory([], 0, window).points, [])
  assert.deepEqual(financialHistory(events.slice(0, 1), 5000, window).points, [])
})

test('beneficio de juego y bankroll divergen por movimientos, premios y exposición', async () => {
  const { financialHistory, financeWindow } = await import('../src/domain/finance.js')
  const base = [
    record('transaction', { type: 'deposit', amount: 3000 }),
    record('transaction', { type: 'withdrawal', day: '2026-12-01', amount: 1000 }),
    record('transaction', { type: 'bonus', amount: 200 }),
    record('transaction', { type: 'rakeback', amount: 50 }),
    record('session', { cashResult: -50, endedAt: instantAt(day + 'T09:05') }),
  ]
  const row = { ...tournament, archived: true, completed: false }
  const model = ledger({ opening: 1000 }, [...base, record('tournament', row)], [])
  const window = financeWindow(day, 'all', model.events)
  assert.deepEqual(financialHistory(model.events, null, window, 'play').points.map(({ day, amount }) => [day, amount]), [[day, -50]])
  assert.deepEqual(financialHistory(model.events, 1000, window).points.map(({ day, amount }) => [day, amount]), [['2026-12-01', 0], [day, 2675]])
  const closed = ledger({ opening: 1000 }, [...base, record('tournament', { ...row, completed: true })], [])
  assert.equal(closed.balance - model.balance, 775)
  assert.equal(financialHistory(closed.events, null, window, 'play').final, 200)
  assert.equal(ledger({ opening: 1000 }, [...base, record('tournament', { ...row, archived: false, completed: true })], []).balance, closed.balance)
})

test('la serie diaria conserva cientos de fechas con actividad sin rellenar huecos', async () => {
  const { financialHistory } = await import('../src/domain/finance.js')
  const { addDays } = await import('../src/domain/dates.js')
  const start = '2024-01-01'
  const events = Array.from({ length: 300 }, (_, i) => ({ day: addDays(start, i * 2), balance: 20 }))
  const result = financialHistory(events, -50, { start, end: '2026-01-01' })
  assert.equal(result.points.length, 300)
  assert.deepEqual([result.points[1].day, result.points[1].amount], ['2024-01-03', -10])
  assert.equal(result.minimum, -50)
  assert.equal(result.maximum, 5950)
})

test('beneficio por hora combina cash y torneos vinculados sin duplicar horas', async () => {
  const { coveredProfit } = await import('../src/domain/finance.js')
  const sessions = [
    { id: 'a', payload: { endedAt: 3600000, intervals: [[0, 3600000]], cashResult: 200 } },
    { id: 'b', payload: { endedAt: 3600000, intervals: [[1800000, 3600000]], cashResult: 100 } },
  ]
  const item = { sessionId: 'a', completed: true, buyIn: 100, reentries: 0, addOns: 0, prize: 350, bounty: 0, otherPrizes: 0 }
  assert.deepEqual(coveredProfit(sessions, [{ payload: item }]), { perHour: 550, hours: 1 })
  assert.equal(coveredProfit(sessions, [{ payload: { ...item, completed: false } }]).perHour, null)
})

test('Hold’em evalúa rueda, full doble, kicker y empate de tablero', async () => {
  const { evaluateHand, headsUpEquity } = await import('../src/domain/holdem.js')
  assert.equal(evaluateHand('As 2s 3s 4s 5s Kd Qc'.split(' ')).name, 'Escalera de color')
  assert.equal(evaluateHand('As Ah Ad Ks Kc Kd 3c'.split(' ')).name, 'Full')
  assert.ok(evaluateHand('As Ad Kc Qd 9h Js 3s'.split(' ')).value > evaluateHand('As Ad Kc Qd 9h Ts 3s'.split(' ')).value)
  const result = headsUpEquity(['2h', '3h'], 'As Ks Qs Js Ts'.split(' '), [{ cards: ['4c', '5c'], weight: 1 }])
  assert.equal(result.equity, 0.5)
  assert.equal(result.method, 'exact')
})

test('equity ponderada, bloqueadores, outs e ICM conservan sus denominadores', async () => {
  const { headsUpEquity, icm, combinations, immediateOuts, stackToPot } = await import('../src/domain/holdem.js')
  const board = '2s 5c 7d 9h Jc'.split(' ')
  const result = headsUpEquity(['As', 'Ad'], board, [
    { cards: ['Js', 'Jh'], weight: 3 }, { cards: ['Ks', 'Kh'], weight: 1 }, { cards: ['As', 'Ks'], weight: 99 },
  ])
  assert.equal(result.equity, 0.25)
  assert.equal(result.blocked, 1)
  assert.equal(combinations(52, 2), 1326)
  assert.equal(stackToPot(2000, 500), 4)
  assert.deepEqual(immediateOuts(['As', 'Ad'], ['Ks', 'Kh'], '2s 5c Kd 9h'.split(' ')).sort(), ['Ac', 'Ah'])
  assert.deepEqual(icm([50, 50], [80, 20]), [50, 50])
  assert.deepEqual(icm([75, 25], [80, 20]), [65, 35])
  const sim = headsUpEquity(['As', 'Ad'], [], [{ cards: ['Ks', 'Kh'], weight: 1 }], 100, () => 0.5)
  assert.equal(sim.method, 'simulation')
  assert.equal(sim.trials, 100)
})

test('reconstrucción NLHE valida turnos, all-ins y dos botes con manos conocidas', async () => {
  const { reconstruct } = await import('../src/domain/handReplay.js')
  const hand = {
    sb: 5, bb: 10, ante: 0, board: ['2s', '3s', '5d', '8c', 'Jh'],
    players: [{ stack: 300, cards: ['As', 'Ac'] }, { stack: 100, cards: ['Js', 'Jc'] }, { stack: 300, cards: ['Qs', 'Qc'] }],
    actions: [{ type: 'raise', seat: 0, to: 300 }, { type: 'call', seat: 1 }, { type: 'call', seat: 2 },
      { type: 'next' }, { type: 'next' }, { type: 'next' }, { type: 'next' }],
  }
  assert.equal(reconstruct(hand, 0).seat, 0)
  assert.equal(reconstruct(hand, 1).seat, 1)
  assert.equal(reconstruct(hand).pot, 700)
  assert.deepEqual(reconstruct(hand).pots.map(({ amount, winners }) => [amount, winners]), [[300, [1]], [400, [0]]])
  assert.throws(() => reconstruct({ ...hand, actions: [{ type: 'call', seat: 2 }] }), /turno/)
  assert.throws(() => reconstruct({ ...hand, actions: [{ type: 'raise', seat: 0, to: 11 }] }), /mínimo/)
  const open = reconstruct({ ...hand, actions: [{ type: 'raise', seat: 0, to: 300 }] })
  assert.equal(open.pots.at(-1).returned, 0)
})

test('agenda diaria conserva la repetición semanal histórica y cuenta hábitos', async () => {
  const { isScheduled, periodActivityTotals, readiness } = await import('../src/domain/planning.js')
  const item = { day: '2026-12-01', category: 'study', planned: 20, repeat: 'daily', habit: true, completed: { '2026-12-02': 25 } }
  assert.equal(isScheduled(item, '2026-12-02'), true)
  assert.equal(isScheduled({ ...item, repeat: true }, '2026-12-02'), false)
  assert.equal(isScheduled({ ...item, repeat: true }, '2026-12-08'), true)
  assert.deepEqual(periodActivityTotals('2026-12-01', '2026-12-04', [{ kind: 'activity', payload: item }]),
    { study: 25, planned: 60, logged: 25, habitDone: 1, habitPlanned: 3 })
  assert.match(readiness({}, { fatigue: 5 }), /descansar/)
})

test('buy-ins frecuentes validan centavos y respetan orden personalizado', async () => {
  const { parseQuickPrices, quickPrices, tournamentTitle } = await import('../src/domain/tournaments.js')
  assert.deepEqual(parseQuickPrices('1, .25, .75'), [100, 25, 75])
  assert.deepEqual(quickPrices({ buyIns: [100, 25, 100] }), [100, 25])
  assert.throws(() => parseQuickPrices('1, 1.00'))
  assert.throws(() => parseQuickPrices('0'))
  assert.equal(tournamentTitle('Classic', 'No Limit Hold’em', 25), 'Hold’em · Classic · $0.25')
})

test('archivar un torneo cambia su estado y conserva el dinero comprometido', async () => {
  const { tournamentState, orderedTemplates } = await import('../src/domain/tournaments.js')
  assert.equal(tournamentState({ completed: false }), 'pending')
  assert.equal(tournamentState({ completed: true }), 'completed')
  assert.equal(tournamentState({ completed: true, archived: true }), 'archived')
  const chosen = orderedTemplates([
    { id: 'a', payload: { title: 'A', order: 1 } },
    { id: 'b', payload: { title: 'B', favorite: true } },
  ], [])
  assert.equal(chosen[0].id, 'b')
  const model = ledger({ opening: 1000 }, [{ kind: 'tournament', payload: { day: '2026-12-03', buyIn: 25, reentries: 1, addOns: 0, completed: false, archived: true } }], [])
  assert.equal(model.balance, 950)
})

test('la decisión usa solo información de su calle y recorta una apuesta no igualable', async () => {
  const { decisionAt } = await import('../src/domain/handReplay.js')
  const hand = {
    players: [{ stack: 40, cards: ['As', 'Ad'] }, { stack: 200, cards: ['Ks', 'Kh'] }],
    hero: 0, sb: 5, bb: 10, ante: 0, board: ['2s', '5c', '7d', '9h', 'Jc'],
    actions: [{ type: 'call', seat: 0 }, { type: 'check', seat: 1 }, { type: 'next' }, { type: 'bet', seat: 1, to: 100 }],
  }
  const pre = decisionAt(hand, 0)
  assert.deepEqual(pre.board, [])
  assert.deepEqual(pre.hero, ['As', 'Ad'])
  assert.equal(pre.pot, 15)
  assert.equal(pre.call, 5)
  assert.equal(decisionAt(hand, 3), null)
  const flop = decisionAt(hand, 4)
  assert.deepEqual(flop.board, ['2s', '5c', '7d'])
  assert.equal(flop.pot, 50) // Both paid 10 preflop; only 30 more from the opponent are contestable.
  assert.equal(flop.call, 30)
  assert.equal(callMath(flop.pot, flop.call).requiredEquity, 3 / 8)
  assert.equal(flop.sprStack / flop.sprPot, 1.5)
  assert.ok(!JSON.stringify(flop).includes('Ks'))
})

test('referencias independientes de Hold’em: turn preparado, empate, bloqueadores e ICM', async () => {
  const { evaluateHand, headsUpEquity, icm, immediateOuts, stackToPot } = await import('../src/domain/holdem.js')
  const { expandRange, RANGE_CLASSES } = await import('../src/domain/ranges.js')
  assert.equal(RANGE_CLASSES.flat().length, 169)
  assert.equal(Object.keys(Object.fromEntries(RANGE_CLASSES.flat().map((key) => [key, 1]))).length, 169)
  const range = expandRange({ AA: 2, AKs: 3, AKo: 1 })
  assert.deepEqual([1, 2, 3].map((weight) => range.filter((entry) => entry.weight === weight).length), [12, 6, 4])
  const board = ['2s', '5c', '7d', '9h']
  const kings = { cards: ['Ks', 'Kh'], weight: 1 }
  const turn = headsUpEquity(['As', 'Ad'], board, [kings])
  assert.equal(turn.trials, 44)
  assert.equal(turn.equity, 42 / 44)
  assert.equal(turn.tie, 0)
  const royal = ['Ts', 'Js', 'Qs', 'Ks', 'As']
  const tied = headsUpEquity(['2c', '2d'], royal, [kings, { cards: ['3h', '4h'], weight: 7 }])
  assert.equal(tied.blocked, 1)
  assert.equal(tied.tie, 1)
  assert.equal(tied.equity, 1 / 2)
  const scoped = headsUpEquity(['As', 'Ad'], [...board, 'Jc'], expandRange({ AA: 3, KK: 1 }))
  assert.equal(scoped.blocked, 5)
  assert.equal(scoped.tie, 1 / 3)
  assert.equal(scoped.equity, 5 / 6)
  const flush = immediateOuts(['As', 'Ks'], ['Qh', 'Qd'], ['Qs', '8s', '3c', '2d'])
  assert.deepEqual(new Set(flush), new Set(['4s', '5s', '6s', '7s', '9s', 'Ts', 'Js']))
  assert.ok(evaluateHand(['2s', '3d', '4h', '5c', '6c']).value > evaluateHand(['As', '2d', '3h', '4c', '5c']).value)
  assert.throws(() => evaluateHand(['As', 'As', '3h', '4c', '5c']))
  assert.deepEqual(callMath(120, 40, .30), { requiredEquity: .25, ev: 8 })
  assert.equal(stackToPot(1200, 300), 4)
  assert.equal(stackToPot(1200, 0), null)
  const shares = icm([50, 30, 20], [60, 30, 10])
  const second = .30 * 50 / 70 + .20 * 50 / 80
  assert.ok(Math.abs(shares[0] - (60 * .5 + 30 * second + 10 * (.5 - second))) < 1e-10)
  assert.ok(Math.abs(shares.reduce((sum, value) => sum + value, 0) - 100) < 1e-10)
})

test('Monte Carlo heads-up para dos pares de ases respeta simetría y precisión pedida', async () => {
  const { headsUpEquity } = await import('../src/domain/holdem.js')
  let state = 1729
  const next = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 2 ** 32
  }
  const result = headsUpEquity(['As', 'Ad'], [], [{ cards: ['Ac', 'Ah'], weight: 1 }], 2500, next)
  assert.equal(result.method, 'simulation')
  assert.equal(result.trials, 2500)
  assert.ok(result.tie > .9)
  assert.ok(result.error > 0)
  assert.ok(Math.abs(result.equity - .5) < .02)
})

test('seis operaciones intradía producen los siete saldos y un beneficio de $17.26', async () => {
  const { financialHistory, financeWindow } = await import('../src/domain/finance.js')
  const data = ledger({ opening: 1000 }, financeFixture(day).reverse(), [])
  const window = financeWindow(day, 'today', data.events)
  const series = financialHistory(data.events, 1000, window)
  assert.deepEqual([series.initial, ...series.points.map(({ amount }) => amount)], fixtureBalances)
  assert.equal(series.final, data.balance)
  assert.equal(data.totals.play, 1726)
  assert.equal(financialHistory(data.events, null, window, 'play').final, 1726)
  assert.equal(financialHistory(data.events, 1000, window, 'balance', 'tournaments').points.length, 5)
  assert.equal(financialHistory(data.events, 1000, window, 'balance', 'daily').points.length, 1)
  assert.equal(data.totals.deposit, 500)
})

test('coincidencias de hora y operaciones sin hora jamás reciben orden artificial', async () => {
  const { financialHistory, financeWindow } = await import('../src/domain/finance.js')
  const records = financeFixture(day)
  records[2].payload.resultTime = records[1].payload.resultTime
  const ledgerFor = (records) => ledger({ opening: 1000 }, records, [])
  const window = financeWindow(day, 'today', [])
  const data = ledgerFor(records)
  const complete = financialHistory(data.events, 1000, window)
  assert.equal(complete.points[1].operations.length, 2)
  assert.equal(complete.points[1].amount, 1350)
  records[0].payload.effectiveTime = null
  const daily = financialHistory(ledgerFor(records).events, 1000, window)
  assert.equal(daily.points.length, 1)
  assert.equal(daily.points[0].time, null)
  assert.equal(daily.ambiguousDays, 1)
  assert.equal(daily.final, 3226)
})

test('la revisión retroactiva conserva fecha de registro independiente y reconcilia totales', async () => {
  const { financialHistory, financeWindow } = await import('../src/domain/finance.js')
  const [deposit, tournament] = financeFixture(day)
  deposit.id = 'dep'; deposit.revision = 3; deposit.updated_at = '2026-12-02T19:00:00Z'
  deposit.payload.day = '2026-12-01'
  const original = '2026-12-01T16:00:00Z'
  const origins = [{ record_id: 'dep', saved_at: original }]
  const records = [deposit, { ...tournament, payload: { ...tournament.payload, archived: true } },
    record('transaction', { type: 'withdrawal', amount: 2000, effectiveTime: '10:00' }),
    record('transaction', { type: 'bonus', amount: 25, effectiveTime: '11:00' }),
    record('transaction', { type: 'rakeback', amount: 25, effectiveTime: '11:20' }),
    record('transaction', { type: 'deposit', amount: 600, voided: true }),
    { ...tournament, payload: { ...tournament.payload, voided: true } },
  ]
  const data = ledger({ opening: 1000 }, records, [], origins)
  assert.equal(data.events[0].registeredAt, original)
  assert.equal(data.events[0].day, '2026-12-01')
  assert.equal(data.totals.deposit, 500)
  assert.equal(data.totals.cost, 100)
  assert.equal(data.totals.play, -100)
  assert.equal(data.profit, -50)
  const window = financeWindow(day, 'today', data.events)
  const series = financialHistory(data.events, 1000, window)
  assert.equal(series.initial, 1500)
  assert.equal(series.final, -550)
  assert.equal(series.final, data.balance)
  const unknown = ledger({ opening: 1000 }, [], [{ id: 1786485600000, type: 'cash', amount: 1, date: '11 ago' }])
  assert.equal(unknown.events[0].day, null)
  assert.ok(unknown.events[0].registeredAt)
  assert.equal(unknown.balance, 1100)
})


test('ocho torneos sin hora conservan nueve puntos y cuadran con el bankroll', () => {
  const rows = tournamentFixture(day)
  const deposit = record('transaction', { type: 'deposit', amount: 500 })
  const pending = { kind: 'tournament', payload: { ...rows[0].payload, completed: false } }
  const unrelated = { kind: 'session', payload: { day, endedAt: instantAt(day+'T15:00'), cashResult: 5000 } }
  const excluded = { kind: 'tournament', payload: { ...rows[0].payload, voided: true } }
  const mixed = [...rows, deposit, pending, unrelated, excluded].reverse()
  const series = tournamentPerformance(mixed)
  assert.deepEqual(series.points.map(({ amount }) => amount), tournamentAmounts)
  assert.deepEqual(series.daily.map(({ amount }) => amount), [0, 1726])
  assert.equal(series.drawdown, 250)
  assert.ok(series.methods.has('registered'))
  assert.equal(ledger({ opening: 1000 }, [...rows, deposit], []).balance, 3226)
  assert.equal(tournamentPerformance(rows.map((row) => ({ ...row, updated_at: '2030-01-01T00:00:00Z', revision: 99 }))).points[8].amount, 1726)
})

test('orden manual, horas efectivas y un orden técnico estable sin editar fechas', () => {
  const rows = tournamentFixture(day, 3)
  rows[0].payload.resultTime = '13:00'
  rows[2].payload.resultTime = '09:00'
  assert.deepEqual(tournamentPerformance(rows).points.slice(1).map(({ record }) => record.id), [rows[2].id, rows[1].id, rows[0].id])
  rows[0].payload.resultOrder = 2
  assert.deepEqual(tournamentPerformance(rows).points.slice(1).map(({ record }) => record.id), [rows[1].id, rows[0].id, rows[2].id])
  const none = rows.map(({ id, kind, payload }) => ({ id, kind, payload: { ...payload, resultTime: null, resultOrder: null, registeredAt: null }, revision: 2 }))
  const technical = tournamentPerformance(none.toReversed())
  assert.ok(technical.methods.has('technical'))
  assert.deepEqual(technical.points.slice(1).map(({ record }) => record.id), rows.map(({ id }) => id))
  const origins = rows.map(({ id }, i) => ({ record_id: id, saved_at: '2026-12-02T09:0' + (3 - i) + ':00Z' }))
  assert.deepEqual(tournamentPerformance(none, origins).points.slice(1).map(({ record }) => record.id), rows.toReversed().map(({ id }) => id))
})

test('estadísticas de posición respetan los límites y denominadores explícitos', () => {
  const rows = tournamentFixture(day).map(({ payload }) => payload)
  const result = tournamentReport(rows)
  assert.equal(result.meanPlace, 157 / 7)
  assert.equal(result.medianPlace, 15)
  assert.equal(result.bestPlace, 1)
  assert.equal(result.meanField, 100)
  assert.ok(Math.abs(result.meanRivals - (700 - 157) / 99 / 7) < 1e-12)
  assert.ok(Math.abs(result.meanRelative - 157 / 700) < 1e-12)
  assert.deepEqual(result.bands, [1, 1, 1, 2, 1, 1])
  assert.deepEqual(result.top, [1, 2, 3, 5, 6])
  assert.equal(result.tableShare, .5)
  assert.equal(result.winShare, 1 / 7)
  assert.equal(result.maxPrize, 1251)
  assert.equal(result.best, 1151)
  assert.equal(result.worst, -250)
  assert.equal(result.profitable, 3 / 8)
  const singleton = tournamentReport([{ ...rows[0], fieldSize: 1, place: 1 }])
  assert.equal(singleton.meanRelative, 1)
  assert.equal(singleton.meanRivals, null)
  const invalid = tournamentReport([{ ...rows[0], fieldSize: 50, place: 51 }, { ...rows[0], fieldSize: null, place: 3 }])
  assert.equal(invalid.countPlace, 1)
  assert.equal(invalid.countRelative, 0)
})

test('la serie conserva todos los puntos para 0, 1, 8, 100 y 2249 torneos', () => {
  for (const count of [0, 1, 8, 100, 2249]) {
    const rows = tournamentFixture(day, count)
    const series = tournamentPerformance(rows)
    assert.equal(series.points.length, count + 1)
    assert.equal(series.points[0].amount, 0)
    assert.equal(series.points.at(-1).amount, tournamentReport(rows.map(({ payload }) => payload)).profit)
  }
})
