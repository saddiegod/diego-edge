import { addDays, dateTimeAt, dayAt, mergedTime, validDay } from './dates.js'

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
  const entries = 1 + Number(tournament.reentries ?? 0)
  const cost = entries * Number(tournament.buyIn) + Number(tournament.addOns ?? 0)
  const awards = tournament.completed ? Number(tournament.prize ?? 0) + Number(tournament.bounty ?? 0) + Number(tournament.otherPrizes ?? 0) : null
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

export function ledger(settings, records, legacy, origins = []) {
  const firstSaved = new Map(origins.map(({ record_id, saved_at }) => [record_id, saved_at]))
  const events = []
  const totals = { deposit: 0, withdrawal: 0, bonus: 0, rakeback: 0, play: 0, exposure: 0, cost: 0, reentries: 0, prizes: 0, bounties: 0 }
  for (const row of legacy) {
    if (row.voided || row.archived || !['cash', 'tournament'].includes(row.type) || row.amount == null) continue
    const amount = Math.round(Number(row.amount) * 100)
    if (!Number.isSafeInteger(amount)) continue
    const identifier = Number(row.id)
    events.push({
      id: 'legacy:' + row.id, kind: 'legacy', type: row.type === 'cash' ? 'legacyCash' : 'legacyTournament',
      day: validDay(row.date) ? row.date : null, time: null,
      registeredAt: identifier > 1e12 && identifier < 1e13 ? new Date(identifier).toISOString() : null,
      balance: amount, profit: amount, play: amount, pending: false,
    })
  }
  for (const record of records) {
    const { id, kind, payload: item } = record
    if (item.voided || !['tournament', 'session', 'transaction'].includes(kind)) continue
    const event = {
      id, kind, record, day: item.day, time: item.effectiveTime ?? null, sessionId: item.sessionId ?? (kind === 'session' ? id : null),
      registeredAt: item.registeredAt ?? firstSaved.get(id) ?? (record.revision === 1 ? record.updated_at : null),
      pending: false, play: 0, profit: 0, balance: 0,
    }
    if (kind === 'tournament') {
      const { cost, net } = tournamentTotals(item)
      event.type = item.completed ? 'tournamentClosed' : 'tournamentOpen'
      event.tournamentId = id
      event.title = item.title
      event.cost = cost
      event.pending = !item.completed
      event.balance = net ?? -cost
      event.play = event.profit = net ?? 0
      if (item.completed) {
        event.day = item.resultDay || item.day
        event.time = item.resultTime ?? null
      }
      totals.cost += cost
      totals.reentries += (item.reentries ?? 0) * item.buyIn
      if (item.completed) {
        event.prize = Number(item.prize ?? 0) + Number(item.otherPrizes ?? 0)
        event.bounty = Number(item.bounty ?? 0)
        totals.prizes += event.prize
        totals.bounties += event.bounty
      } else totals.exposure += cost
    }
    if (kind === 'session') {
      if (item.cashResult == null || !Number.isFinite(item.endedAt) || item.endedAt <= 0) continue
      const [day, time] = dateTimeAt(item.endedAt).split('T')
      Object.assign(event, { type: 'sessionCash', day, time, balance: item.cashResult, play: item.cashResult, profit: item.cashResult })
    }
    if (kind === 'transaction') {
      if (!Object.hasOwn(TRANSACTIONS, item.type) || !Number.isSafeInteger(item.amount)) continue
      event.type = item.type
      event.balance = item.type === 'withdrawal' ? -item.amount : item.amount
      if (item.type === 'bonus' || item.type === 'rakeback') event.profit = item.amount
      totals[item.type] += item.amount
    }
    events.push(event)
  }
  const total = events.reduce((sum, item) => sum + item.balance, 0)
  const profit = events.reduce((sum, item) => sum + item.profit, 0)
  totals.play = events.reduce((sum, item) => sum + item.play, 0)
  return { events, totals, balance: settings.opening == null ? null : settings.opening + total, profit }
}

export function profitBetween(events, start, end, mode = 'profit') {
  return events.reduce((sum, event) => sum + (event.day && event.day >= start && event.day < end ? event[mode] : 0), 0)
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
    if (validDay(row.day)) {
      const current = days.get(row.day) ?? { profit: 0, count: 0 }
      days.set(row.day, { profit: current.profit + net, count: current.count + 1 })
    }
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
  const first = events.reduce((earliest, item) => validDay(item.day) && item.day < earliest ? item.day : earliest, today)
  const start = period === 'all' ? first : period === 'year' ? today.slice(0, 4) + '-01' : period === 'today' ? today : addDays(today, 1 - Number(period))
  return { start, end, all: period === 'all' }
}

export function financialHistory(events, opening, { start, end }, mode = 'balance', resolution = 'movements') {
  let amount = mode === 'balance' ? opening : 0
  if (amount == null) return null
  let undated = 0
  let afterPeriod = 0
  let ambiguousDays = 0
  const days = new Map()
  for (const event of events) {
    const change = event[mode]
    if (!Number.isSafeInteger(change)) continue
    if (!validDay(event.day)) {
      if (change !== 0) undated += 1
    } else if (event.day < start) amount += change
    else if (event.day >= end) {
      if (change !== 0) afterPeriod += 1
    } else if (mode === 'balance' || event.type === 'tournamentClosed' || event.type === 'sessionCash' || change !== 0) {
      const group = days.get(event.day) ?? []
      group.push(event)
      days.set(event.day, group)
    }
  }

  const initial = amount
  const history = []
  const points = []
  for (const [day, operations] of [...days].sort(([a], [b]) => a.localeCompare(b))) {
    const times = new Map()
    const dated = operations.every(({ time }) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time ?? ''))
    // A date-only operation can fall before or after any timed event that day.
    // The daily close is the only balance we can assert for that group.
    if (!dated || resolution === 'daily') {
      times.set('', operations)
      if (!dated && operations.length > 1 && resolution !== 'daily') ambiguousDays += 1
    } else for (const event of operations) {
      const group = times.get(event.time) ?? []
      group.push(event)
      times.set(event.time, group)
    }
    for (const [time, group] of [...times].sort(([a], [b]) => a.localeCompare(b))) {
      const change = group.reduce((sum, event) => sum + event[mode], 0)
      amount += change
      const point = { day, time: time || null, amount, change, operations: group, daily: resolution === 'daily', uncertain: !dated && group.length > 1 }
      history.push(point)
      if (resolution !== 'tournaments' || group.some(({ type }) => type === 'tournamentClosed')) points.push(point)
    }
  }
  const { minimum, maximum } = history.reduce((limits, { amount }) => ({
    minimum: Math.min(limits.minimum, amount), maximum: Math.max(limits.maximum, amount),
  }), { minimum: initial, maximum: initial })
  return { points, history, initial, final: amount, minimum, maximum, undated, afterPeriod, ambiguousDays }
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
