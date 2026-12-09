import { validDay } from './dates.js'
import { placementShare, summarizeTournamentResults, tournamentStats, tournamentTotals } from './finance.js'

export function tournamentDay(item) {
  const day = item.completed ? item.resultDay || item.day : item.day
  return validDay(day) ? day : null
}

const verifiedTime = (time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time ?? '')
const instant = (value) => {
  const time = Date.parse(value ?? '')
  return Number.isFinite(time) ? time : null
}

export function tournamentPerformance(records, origins = []) {
  const firstSaved = new Map(origins.map(({ record_id, saved_at }) => [record_id, saved_at]))
  const buckets = new Map()
  for (const record of records) {
    const { id, revision, updated_at, payload } = record
    if (record.kind !== 'tournament' || payload.voided || !payload.completed) continue
    const day = tournamentDay(payload)
    const key = day ?? '\uffff'
    const group = buckets.get(key) ?? []
    group.push({ record, day, time: payload.resultTime, order: Number.isInteger(payload.resultOrder) && payload.resultOrder > 0 ? payload.resultOrder : Infinity,
      registered: instant(payload.registeredAt) ?? instant(firstSaved.get(id)) ?? (revision === 1 ? instant(updated_at) : null),
      net: tournamentTotals(payload).net })
    buckets.set(key, group)
  }
  const points = [{ n: 0, amount: 0, net: 0 }]
  const daily = [points[0]]
  const methods = new Set()
  let amount = 0
  let peak = 0
  let drawdown = 0
  for (const [, group] of [...buckets].sort(([a], [b]) => a.localeCompare(b))) {
    const fallback = (a, b) => {
      if (a.registered !== b.registered) return (a.registered ?? Infinity) - (b.registered ?? Infinity)
      return String(a.record.id).localeCompare(String(b.record.id))
    }
    const automatic = group.filter(({ order }) => order === Infinity).sort(fallback)
    const manual = group.filter(({ order }) => order !== Infinity).sort((a, b) => a.order - b.order || fallback(a, b))
    // Preserve known relative finish times in the slots occupied by timed
    // records, even when date-only records also exist in this day.
    const timed = automatic.filter(({ day, time }) => day && verifiedTime(time)).sort((a, b) => a.time.localeCompare(b.time) || fallback(a, b))
    let nextTimed = 0
    const ordered = automatic.map((entry) => entry.day && verifiedTime(entry.time) ? timed[nextTimed++] : entry)
    let lastSlot = -1
    for (const entry of manual) {
      const slot = Math.min(ordered.length, Math.max(lastSlot + 1, entry.order - 1))
      ordered.splice(slot, 0, entry)
      lastSlot = slot
    }
    if (manual.length) methods.add('manual')
    const effectiveTies = new Set(timed.map(({ time }) => time)).size < timed.length
    if (automatic.length > 1 && (automatic.length !== timed.length || effectiveTies)) {
      if (automatic.some((entry) => entry.registered != null)) methods.add('registered')
      if (automatic.some((entry) => entry.registered == null) ||
          new Set(automatic.map((entry) => entry.registered)).size < automatic.length) methods.add('technical')
    }
    if (!group[0].day) methods.add('undated')
    let net = 0
    for (const entry of ordered) {
      net += entry.net
      amount += entry.net
      peak = Math.max(peak, amount)
      drawdown = Math.max(drawdown, peak - amount)
      points.push({ ...entry, n: points.length, amount })
    }
    daily.push({ n: points.length - 1, day: group[0].day, amount, net, count: group.length })
  }
  return { points, daily, methods, drawdown }
}

const mean = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
const ratio = (n, basis) => basis ? n / basis : null
export const TOP_LIMITS = [1, 5, 10, 25, 50]
export const POSITION_BANDS = ['Top 1%', '(1%, 5%]', '(5%, 10%]', '(10%, 25%]', '(25%, 50%]', 'Mitad inferior']

export function tournamentReport(rows) {
  const selected = rows.filter((item) => !item.voided)
  const closed = selected.filter((item) => item.completed)
  const base = tournamentStats(selected)
  const { itm, best, worst } = summarizeTournamentResults(selected)
  const countITM = closed.filter((item) => item.prize != null).length
  const positions = []
  const relative = []
  const rivals = []
  const fields = []
  const bands = Array(6).fill(0)
  const fieldSources = { players: 0, entries: 0, unknown: 0 }
  const top = Array(5).fill(0)
  let finalTables = 0
  let knownTable = 0
  let wins = 0
  let profitable = 0
  let maxPrize = null
  let minimum = null
  let maximum = null
  let reentries = 0
  let bounties = 0
  let totalEntries = 0
  for (const item of selected) {
    const extra = Number(item.reentries ?? 0)
    reentries += extra
    totalEntries += 1 + extra
    if (!item.completed) continue
    const { awards, net } = tournamentTotals(item)
    profitable += Number(net > 0)
    maxPrize = Math.max(maxPrize ?? 0, awards)
    minimum = Math.min(minimum ?? Infinity, Number(item.buyIn))
    maximum = Math.max(maximum ?? 0, Number(item.buyIn))
    bounties += Number(item.bounty ?? 0)
    if (typeof item.finalTable === 'boolean') {
      knownTable += 1
      finalTables += Number(item.finalTable)
    }
    const { place, fieldSize } = item
    const validField = Number.isInteger(fieldSize) && fieldSize >= 1
    if (validField) {
      fields.push(fieldSize)
      fieldSources[['players', 'entries'].includes(item.fieldKind) ? item.fieldKind : 'unknown'] += 1
    }
    if (!Number.isInteger(place) || place < 1 || (validField && place > fieldSize)) continue
    positions.push(place)
    wins += Number(place === 1)
    if (!validField) continue
    relative.push(place / fieldSize)
    const share = placementShare(place, fieldSize)
    if (share != null) rivals.push(share)
    const bucket = TOP_LIMITS.findIndex((limit) => place * 100 <= limit * fieldSize)
    bands[bucket < 0 ? 5 : bucket] += 1
    if (bucket >= 0) for (let i = bucket; i < top.length; i += 1) top[i] += 1
  }
  positions.sort((a, b) => a - b)
  return {
    ...base, itm, countITM, best, worst, maxPrize, minimum, maximum, reentries, bounties, totalEntries,
    profitable: ratio(profitable, closed.length), wins, winShare: ratio(wins, positions.length),
    finalTables, tableShare: ratio(finalTables, knownTable), knownTable, meanPlace: mean(positions),
    medianPlace: positions.length ? (positions[Math.floor((positions.length - 1) / 2)] + positions[Math.floor(positions.length / 2)]) / 2 : null,
    bestPlace: positions[0] ?? null, meanField: mean(fields), meanRelative: mean(relative), meanRivals: mean(rivals),
    countPlace: positions.length, countField: fields.length, countRelative: relative.length, countRivals: rivals.length,
    bands, top, fieldSources,
  }
}
