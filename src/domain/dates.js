export const ZONE = 'America/Mexico_City'

const localDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
})
const localTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
const displayDate = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short',
})

export function dayAt(instant = Date.now()) {
  const parts = Object.fromEntries(localDate.formatToParts(instant).map(({ type, value }) => [type, value]))
  return [parts.year, parts.month, parts.day].join('-')
}

export function dateTimeAt(instant = Date.now()) {
  return dayAt(instant) + 'T' + localTime.format(instant)
}

// The IANA time zone is independent of the device. Reject gaps when clocks change.
export function instantAt(local) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return NaN
  const wall = Date.parse(local + ':00Z')
  if (!Number.isFinite(wall)) return NaN
  let guess = wall
  for (let attempts = 0; attempts < 3; attempts += 1) {
    const actual = dateTimeAt(guess)
    if (actual === local) return guess
    guess += wall - Date.parse(actual + ':00Z')
  }
  return NaN
}

export function addDays(day, count) {
  const date = new Date(day + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

export function weekOf(day) {
  const offset = (new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7
  const start = addDays(day, -offset)
  return [start, addDays(start, 7)]
}

export const dayLabel = (day) => displayDate.format(new Date(day + 'T12:00:00Z'))

export function validDay(day) {
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
    && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day
}

export function mergedTime(intervals, start = -Infinity, end = Infinity) {
  const ordered = intervals.map(([from, to]) => [Math.max(from, start), Math.min(to, end)])
    .filter(([from, to]) => Number.isFinite(from) && Number.isFinite(to) && to > from)
    .sort(([a], [b]) => a - b)
  let total = 0
  let lastEnd = -Infinity
  for (const [from, to] of ordered) {
    if (to > lastEnd) total += to - Math.max(lastEnd, from)
    lastEnd = Math.max(lastEnd, to)
  }
  return total
}

export const minutesLabel = (minutes) => {
  const count = Math.round(minutes)
  return count < 60 ? count + ' min' : Math.floor(count / 60) + ' h ' + (count % 60) + ' min'
}
