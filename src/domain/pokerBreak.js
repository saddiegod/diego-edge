// Calendar minute in the selected zone. Recalculate from wall time after suspension.
export function pokerBreak(now, session, minute = 55, duration = 5, zone = 'America/Mexico_City') {
  if (!session?.startedAt || session.startedAt > now || session.endedAt) return null
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: zone, minute: '2-digit' })
  const current = Number(clock.format(now))
  const offset = (current - minute + 60) % 60
  const start = now - now % 60000 - offset * 60000
  const active = offset < duration
  const target = active ? start + duration * 60000 : start + 3600000
  return { active, target, seconds: Math.ceil((target - now) / 1000) }
}
