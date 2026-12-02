import { addDays, dayAt, mergedTime, validDay } from './dates.js'

export const TRANSACTIONS = {
  deposit: 'Depósito', withdrawal: 'Retiro', bonus: 'Bonificación', rakeback: 'Rakeback',
}

export const usd = (cents, signDisplay = 'auto') =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', signDisplay })
    .format(cents / 100)

export function centsFrom(input, { signed = false, optional = false } = {}) {
  const text = String(input ?? '').trim()
  if (!text && optional) return null
  if (!/^-?\d{1,8}(?:\.\d{1,2})?$/.test(text) || (!signed && text.startsWith('-'))) {
    throw new Error('Escribe un monto con hasta dos decimales.')
  }
  const [whole, fraction = ''] = text.replace(/^-/, '').split('.')
  const magnitude = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return text.startsWith('-') ? -magnitude : magnitude
}

export const dollarsInput = (cents) => cents == null ? '' : (cents / 100).toFixed(2)

export function wholeNumber(input, min, max, { optional = false } = {}) {
  if (optional && input === '') return null
  const result = Number(input)
  if (String(input).trim() === '' || !Number.isInteger(result) || result < min || result > max) {
    throw new Error('Introduce un número entero entre ' + min + ' y ' + max + '.')
  }
  return result
}

export function tournamentTotals(tournament) {
  const entries = 1 + tournament.reentries
  const cost = entries * tournament.buyIn + tournament.addOns
  const awards = tournament.completed ? tournament.prize + tournament.bounty + tournament.otherPrizes : null
  return { entries, cost, awards, net: awards === null ? null : awards - cost }
}

export function tournamentStats(tournaments) {
  const completed = tournaments.filter((item) => item.completed)
  const totals = completed.reduce((all, item) => {
    const current = tournamentTotals(item)
    return {
      entries: all.entries + current.entries,
      buyIns: all.buyIns + current.entries * item.buyIn,
      invested: all.invested + current.cost,
      awards: all.awards + current.awards,
      paid: all.paid + Number(current.awards > 0),
      wins: all.wins + Number(item.place === 1),
    }
  }, { entries: 0, buyIns: 0, invested: 0, awards: 0, paid: 0, wins: 0 })
  return {
    ...totals, completed: completed.length, pending: tournaments.length - completed.length,
    profit: totals.awards - totals.invested,
    abi: totals.entries ? totals.buyIns / totals.entries : null,
    roi: totals.invested ? (totals.awards - totals.invested) / totals.invested : null,
    paidShare: completed.length ? totals.paid / completed.length : null,
  }
}

export function legacyDay(row) {
  if (validDay(row.date)) return row.date
  const instant = Number(row.id)
  // Original client assigns Date.now() at registration. This is the registration date.
  if (instant > 1e12 && instant < 1e13) return dayAt(instant)
  return null
}

export function ledger(settings, records, legacy) {
  const events = []
  function add(day, balance, profit, pending = false) {
    events.push({ day, balance, profit, pending })
  }
  for (const row of legacy) {
    if (!row.archived && ['cash', 'tournament'].includes(row.type) && row.amount != null) {
      const amount = Math.round(Number(row.amount) * 100)
      if (Number.isSafeInteger(amount)) add(legacyDay(row), amount, amount)
    }
  }
  for (const { kind, payload: item } of records) {
    if (item.voided) continue
    if (kind === 'tournament') {
      const totals = tournamentTotals(item)
      add(item.day, totals.net ?? -totals.cost, totals.net ?? 0, !item.completed)
    }
    if (kind === 'session' && item.cashResult != null && item.endedAt) add(item.day, item.cashResult, item.cashResult)
    if (kind === 'transaction') {
      const amount = item.type === 'withdrawal' ? -item.amount : item.amount
      const isTransfer = ['deposit', 'withdrawal'].includes(item.type)
      add(item.day, amount, isTransfer ? 0 : amount)
    }
  }
  const total = events.reduce((sum, item) => sum + item.balance, 0)
  const profit = events.reduce((sum, item) => sum + item.profit, 0)
  return { events, balance: settings.opening == null ? null : settings.opening + total, profit }
}

export function profitBetween(events, start, end) {
  return events.reduce((sum, event) => sum + (event.day && event.day >= start && event.day < end ? event.profit : 0), 0)
}

export function exposure(bankroll, reserve, combinations) {
  const cost = combinations.reduce((sum, { price, count }) => sum + price * count, 0)
  const entries = combinations.reduce((sum, { count }) => sum + count, 0)
  return {
    cost, entries, remaining: bankroll - cost, aboveReserve: bankroll - cost - reserve,
    fraction: bankroll > 0 ? cost / bankroll : null,
    average: entries > 0 ? cost / entries : null,
  }
}

export function financialClass(amount) {
  return amount > 0 ? 'positive' : amount < 0 ? 'negative' : ''
}


export function summarizeTournamentResults(tournaments) {
  const closed = tournaments.filter((row) => row.completed)
  const days = new Map()
  const distribution = { losses: 0, gains: 0, flat: 0 }
  let best = null
  let worst = null
  let ordinaryCashes = 0
  let ordinaryCashKnown = 0
  for (const row of closed) {
    const { net } = tournamentTotals(row)
    best = best == null ? net : Math.max(best, net)
    worst = worst == null ? net : Math.min(worst, net)
    distribution[net < 0 ? 'losses' : net > 0 ? 'gains' : 'flat'] += 1
    const current = days.get(row.day) ?? { profit: 0, count: 0 }
    days.set(row.day, { profit: current.profit + net, count: current.count + 1 })
    if (row.prize != null) {
      ordinaryCashKnown += 1
      ordinaryCashes += Number(row.prize > 0)
    }
  }
  let cumulative = 0
  let high = 0
  let drawdown = 0
  for (const [day, result] of [...days].sort(([a], [b]) => a.localeCompare(b))) {
    cumulative += result.profit
    high = Math.max(high, cumulative)
    drawdown = Math.max(drawdown, high - cumulative)
    days.set(day, { ...result, cumulative })
  }
  return { best, worst, drawdown: closed.length ? drawdown : null, distribution, days,
    itm: ordinaryCashKnown ? ordinaryCashes / ordinaryCashKnown : null }
}

export function placementShare(place, fieldSize) {
  if (place == null || !Number.isInteger(fieldSize) || fieldSize < 2 || place > fieldSize) return null
  return (fieldSize - place) / (fieldSize - 1)
}

export function financeWindow(today, period, events) {
  const end = addDays(today, 1)
  const first = events.reduce((earliest, item) => item.day && item.day < earliest ? item.day : earliest, today)
  const start = period === 'all' ? first : period === 'year' ? today.slice(0, 4) + '-01' : addDays(today, 1 - Number(period))
  return { start, end, all: period === 'all' }
}

export function balanceHistory(events, opening, { start, end }) {
  if (opening == null || events.some(({ day }) => !day)) return null
  const earned = new Map()
  let balance = opening
  for (const event of events) {
    if (event.day < start) balance += event.balance
    else if (event.day < end) earned.set(event.day, (earned.get(event.day) ?? 0) + event.balance)
  }
  if (!earned.size) return []
  const points = [[start, balance]]
  for (const [day, change] of [...earned].sort(([a], [b]) => a.localeCompare(b))) {
    points.push([day, balance])
    balance += change
    points.push([day, balance])
  }
  points.push([end, balance])
  return points
}

export function coveredProfit(sessions, tournaments) {
  const linkedIds = new Set(tournaments.map(({ payload }) => payload.sessionId))
  const closed = sessions.filter(({ id, payload: p }) => p.endedAt && mergedTime(p.intervals ?? []) > 0
    && (p.cashResult != null || linkedIds.has(id)))
  const ids = new Set(closed.map(({ id }) => id))
  const linked = tournaments.filter(({ payload }) => ids.has(payload.sessionId))
  const hours = mergedTime(closed.flatMap(({ payload }) => payload.intervals)) / 3600000
  const cash = closed.reduce((total, { payload }) => total + (payload.cashResult ?? 0), 0)
  const known = closed.some(({ payload }) => payload.cashResult != null) || linked.some(({ payload }) => payload.completed)
  return { perHour: hours && known && linked.every(({ payload }) => payload.completed)
    ? (cash + tournamentStats(linked.map(({ payload }) => payload)).profit) / hours : null, hours }
}
