import { centsFrom, usd } from './finance.js'

export const DEFAULT_BUY_INS = [25, 50, 100, 150, 200, 250, 300, 500, 1000]
export const GAMES = [["No Limit Hold’em", 'Hold’em'], ['Pot Limit Omaha', 'PLO'], ['Omaha de cinco cartas', 'PLO5'], ['Short Deck', 'Short Deck']]
export const FORMATS = ['Classic', 'Bounty Hunters', 'Progressive Knockout', 'Mystery Bounty', 'Mystery Battle Royale', 'Spin & Gold', 'Satellite', 'Freezeout']
export const SPEEDS = ['Regular', 'Turbo', 'Hyper Turbo']

export function quickPrices(settings) {
  const list = settings.buyIns?.filter((price) => Number.isSafeInteger(price) && price > 0 && price <= 9999999999)
  return list?.length ? [...new Set(list)].slice(0, 12) : DEFAULT_BUY_INS
}

export function parseQuickPrices(value) {
  const prices = value.trim().split(/[\s,]+/).filter(Boolean).map((item) => centsFrom(item.startsWith('.') ? '0' + item : item))
  if (prices.length > 12 || prices.includes(0) || new Set(prices).size !== prices.length) {
    throw new Error('Usa hasta 12 importes positivos y sin repetir, separados por comas.')
  }
  return prices
}

export const gameLabel = (game) => GAMES.find(([key]) => key === game)?.[1] ?? (game || 'Modalidad sin registrar')
export const tournamentTitle = (format, game, buyIn) => [gameLabel(game), format, usd(buyIn)].join(' · ')
export const tournamentHeading = (item) => gameLabel(item.game) + ' · ' + usd(item.buyIn)

export function tournamentDefaults(game, records, settings) {
  const recent = records.filter(({ payload }) => payload.game === game && !payload.voided && !payload.archived)
    .map((record) => [record.payload, record.payload.registeredAt ?? (record.revision === 1 ? record.updated_at : '') ?? ''])
    .sort((a, b) => b[1].localeCompare(a[1]))[0]?.[0]
  const preset = settings.gameDefaults?.[game]
  return {
    format: preset?.format || recent?.format || 'Classic',
    speed: preset?.speed || recent?.speed || settings.defaultSpeed || 'Regular',
    platform: preset?.platform || recent?.platform || settings.defaultPlatform || 'GGPoker',
  }
}

export function tournamentState(item) {
  if (item.archived) return 'archived'
  return item.completed ? 'completed' : 'pending'
}

export function orderedTemplates(templates, tournaments) {
  const last = new Map()
  for (const { payload, updated_at } of tournaments) {
    const id = payload.templateId
    const used = payload.templateUsedAt || updated_at
    if (id && (!last.has(id) || used > last.get(id))) last.set(id, used)
  }
  return [...templates].sort((a, b) =>
    Number(Boolean(b.payload.favorite)) - Number(Boolean(a.payload.favorite)) ||
    (a.payload.order ?? 9999) - (b.payload.order ?? 9999) ||
    (last.get(b.id) ?? '').localeCompare(last.get(a.id) ?? '') ||
    a.payload.title.localeCompare(b.payload.title))
}
