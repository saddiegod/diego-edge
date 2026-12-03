import { validDay } from './dates.js'
import { centsFrom, placementShare, tournamentTotals, wholeNumber } from './finance.js'
import { GAMES } from './tournaments.js'

export const DEMO_HEADER = 'DIEGO-SYNTHETIC v1'
export const DEMO_PLATFORM = 'Sala sintética'

function parseAmount(text) {
  const match = /^(?:(T\$|US\$|USD\s*|EUR\s*|€|\$)\s*)?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\s*(USD|EUR|T\$)?$/i.exec(text.trim())
  if (!match) return null
  const code = (raw) => ({ 'T$': 'T$', '€': 'EUR', 'EUR': 'EUR', '$': 'USD', 'US$': 'USD', 'USD': 'USD' }[raw?.toUpperCase().trim()] ?? null)
  const prefix = code(match[1])
  const suffix = code(match[3])
  if (prefix && suffix && prefix !== suffix) return null
  const currency = suffix ?? prefix
  return { kind: currency === 'T$' ? 'tmoney' : 'cash', currency, amount: centsFrom(match[2].replace(/,/g, '')) }
}

function readPrize(text) {
  if (!text) return null
  const money = parseAmount(text)
  if (money) return money
  if (/\btickets?\b/i.test(text)) return { kind: 'ticket', currency: null, amount: null, description: text.slice(0, 140) }
  return { kind: 'other', currency: null, amount: null, description: text.slice(0, 140) }
}

function classification(title, game) {
  const source = title + ' ' + game
  const gameKey = /short[ -]?deck|6\+/i.test(game) ? GAMES[3][0]
    : /plo\s*5|5[- ]card omaha|omaha 5/i.test(game) ? GAMES[2][0]
    : /\bplo\b|omaha/i.test(game) ? GAMES[1][0] : /hold[’']?em/i.test(game) ? GAMES[0][0] : game || null
  const formats = [
    [/mystery battle royale/i, 'Mystery Battle Royale'], [/mystery bounty/i, 'Mystery Bounty'],
    [/progressive knockout|\bpko\b/i, 'Progressive Knockout'], [/bounty hunters/i, 'Bounty Hunters'],
    [/spin\s*(?:&|and)\s*gold/i, 'Spin & Gold'], [/satellite/i, 'Satellite'], [/classic/i, 'Classic'],
  ]
  return { game: gameKey, format: formats.find(([regex]) => regex.test(source))?.[1] ?? null,
    speed: /\bhyper\b/i.test(source) ? 'Hyper Turbo' : /\bturbo\b/i.test(source) ? 'Turbo' : /\bregular\b/i.test(source) ? 'Regular' : null }
}

function parseSummary(lines) {
  const [, originalId, title, game] = /^Tournament\s+#(\d{1,20}),\s*(.+?)(?:,\s*([^,]+))?$/i.exec(lines[0]) ?? []
  if (!originalId || !title) throw new Error('Encabezado de torneo inválido.')
  const warnings = []
  const get = (regex, index = 1) => lines.map((line) => regex.exec(line)).find(Boolean)?.[index]
  const feeText = get(/^Buy-in\s*:\s*(.+)$/i)
  const fees = feeText?.split(/\s*\+\s*/).map(parseAmount) ?? []
  const supportedFees = fees.length > 0 && fees.length <= 2 && fees.every((part) => part && part.kind === 'cash' && part.currency === 'USD')
  const unsupportedCost = Boolean(feeText && !supportedFees)
  const dayAndTime = lines.map((line) => /^Tournament started\s+(\d{4})[/-](\d{2})[/-](\d{2})(?:[ T]([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?)?\s*$/i.exec(line)).find(Boolean)
  const day = dayAndTime ? dayAndTime.slice(1, 4).join('-') : null
  const position = get(/^You finished (?:the tournament )?in\s+([\d,]+)(?:st|nd|rd|th)?\s+place\.?$/i)
  const hero = lines.map((line) => /^([\d,]+)(?:st|nd|rd|th)?\s*:\s*Hero\s*,\s*(.+)$/i.exec(line)).find(Boolean)
  const reen = get(/^You made\s+([\d,]+)\s+re[- ]?entr(?:y|ies)\b/i)
  const total = get(/^You made\s+[\d,]+\s+re[- ]?entr(?:y|ies)\s+and received a total of\s+(.+)$/i)
    ?? get(/^You received a total of\s+(.+)$/i)
  const personal = total?.replace(/\.$/, '') ?? hero?.[2]
  const numeric = (value) => /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value ?? '') ? Number(value.replace(/,/g, '')) : null
  const field = lines.map((line) => /^([\d,]+)\s+(Players|Entries)\s*$/i.exec(line)).find(Boolean)
  if (position && hero && numeric(position) !== numeric(hero[1])) warnings.push('Las líneas de posición no coinciden. Revisa la posición.')
  const prize = readPrize(personal)
  if (total && hero) {
    const other = readPrize(hero[2])
    if (other?.kind !== prize?.kind || other?.currency !== prize?.currency || other?.amount !== prize?.amount ||
        other?.description !== prize?.description) warnings.push('Las líneas de premio individual difieren. Revisa el premio.')
  }
  return {
    originalId: canonicalId(originalId), platform: DEMO_PLATFORM, title: title.trim().slice(0, 120),
    ...classification(title, game ?? ''), day: validDay(day) ? day : null,
    startTime: dayAndTime?.[4] ? dayAndTime.slice(4, 7).filter(Boolean).join(':') : null,
    buyIn: supportedFees ? fees.reduce((sum, part) => sum + part.amount, 0) : null,
    rake: supportedFees && fees.length === 2 ? fees[1].amount : null,
    fieldSize: field ? numeric(field[1]) : null, fieldKind: field?.[2].toLowerCase() === 'entries' ? 'entries' : null,
    place: numeric(position ?? hero?.[1]), reentries: numeric(reen), award: prize, unsupportedCost, warnings,
  }
}

export function readSyntheticSummaries(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).map((line) => line.trim()).filter(Boolean)
  if (lines.shift() !== DEMO_HEADER) throw new Error('Esta versión solo admite archivos sintéticos de Diego.')
  const results = []
  let current = []
  for (const line of lines) {
    if (/^Tournament\s+#/i.test(line) && current.length) {
      results.push(parseSummary(current))
      current = []
    }
    current.push(line)
    if (results.length >= 100) throw new Error('El archivo supera el máximo de 100 resúmenes.')
  }
  if (current.length) results.push(parseSummary(current))
  if (!results.length) throw new Error('El archivo está vacío.')
  return results
}

export function importMetrics(row) {
  if (!Number.isSafeInteger(row.buyIn) || !Number.isSafeInteger(row.reentries) || !row.award) return null
  if (row.award.kind === 'cash' && (row.award.currency !== 'USD' || !Number.isSafeInteger(row.award.amount))) return null
  const prize = row.award.kind === 'cash' ? row.award.amount : 0
  const totals = tournamentTotals({ completed: true, buyIn: row.buyIn, reentries: row.reentries, prize, addOns: row.addOns ?? 0 })
  return { ...totals, prize, fees: row.rake == null ? null : row.rake * totals.entries,
    roi: totals.cost > 0 ? totals.net / totals.cost : null,
    relative: row.place > 0 && row.fieldSize >= row.place ? row.place / row.fieldSize : null,
    surpassed: placementShare(row.place, row.fieldSize) }
}

const normalize = (value) => String(value ?? '').trim().toLowerCase()
const canonicalId = (value) => value.replace(/^0+(?=\d)/, '')
export const importKey = ({ platform, originalId }) => originalId ? normalize(platform) + ':' + canonicalId(originalId) : null

export function importMatches(row, records) {
  const key = importKey(row)
  const exact = key ? records.find(({ payload }) => importKey(payload) === key) : null
  const manual = exact ? [] : records.filter(({ payload }) => !payload.originalId && !payload.voided &&
    normalize(payload.platform) === normalize(row.platform) && payload.day === row.day &&
    payload.buyIn === row.buyIn && (!payload.game || !row.game || payload.game === row.game))
    .sort((a, b) => Number(normalize(b.payload.title) === normalize(row.title)) - Number(normalize(a.payload.title) === normalize(row.title)))
  return { exact, manual }
}

export function validateImport(row) {
  if (row.platform !== DEMO_PLATFORM || !/^\d{1,20}$/.test(row.originalId) || !/[1-9]/.test(row.originalId) || !row.title.trim() || !validDay(row.day)) throw new Error('Revisa el ID, el título y la fecha.')
  if (!row.game?.trim()) throw new Error('Indica la modalidad.')
  if (row.startTime != null && !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(row.startTime)) throw new Error('La hora de inicio es inválida.')
  if (row.unsupportedCost || !Number.isSafeInteger(row.buyIn) || row.buyIn < 0 || row.buyIn > 9999999999) throw new Error('Indica el coste confirmado en USD.')
  if (row.rake != null && (!Number.isSafeInteger(row.rake) || row.rake < 0 || row.rake > row.buyIn)) throw new Error('La comisión debe estar incluida en el buy-in.')
  if (row.reentries == null) throw new Error('Indica las reentradas. Usa cero cuando corresponda.')
  wholeNumber(row.reentries, 0, 999)
  if (row.fieldSize != null) wholeNumber(row.fieldSize, 1, 1000000)
  if (row.place != null) wholeNumber(row.place, 1, row.fieldSize ?? 1000000)
  if (row.award?.kind === 'tmoney' && (!Number.isSafeInteger(row.award.amount) || row.award.amount < 0)) throw new Error('Indica el importe en T$.')
  if (!importMetrics(row) || importMetrics(row).prize < 0 || importMetrics(row).prize > 9999999999) {
    throw new Error('Indica el premio individual confirmado. Solo el efectivo en USD entra al saldo.')
  }
}

function payloadFor(row, existing) {
  const before = existing?.payload ?? {}
  const gross = importMetrics(row).prize
  const previousParts = (before.bounty ?? 0) + (before.otherPrizes ?? 0)
  const keepBreakdown = row.award.kind === 'cash' && gross >= previousParts
  return {
    ...before, platform: DEMO_PLATFORM, originalId: canonicalId(row.originalId), title: row.title.trim(),
    game: row.game, format: row.format ?? before.format ?? null, speed: row.speed ?? before.speed ?? null,
    day: row.day, startTime: row.startTime ?? before.startTime ?? null, completed: true,
    buyIn: row.buyIn, rake: row.rake ?? (before.rake <= row.buyIn ? before.rake : null) ?? null, reentries: row.reentries,
    addOns: before.addOns ?? 0, place: row.place ?? before.place ?? null, fieldSize: row.fieldSize ?? before.fieldSize ?? null,
    fieldKind: row.fieldKind ?? before.fieldKind ?? null, prize: keepBreakdown ? gross - previousParts : gross,
    bounty: keepBreakdown ? before.bounty ?? 0 : 0, otherPrizes: keepBreakdown ? before.otherPrizes ?? 0 : 0,
    importedAward: row.award, voided: false,
  }
}

export const emptyImportDemo = () => ({ records: [], batches: [] })

export function applyImportBatch(state, drafts, batchId, registeredAt) {
  const records = new Map(state.records.map((record) => [record.id, record]))
  const originals = new Set()
  const changed = []
  for (const { row, action, confirmedWarnings } of drafts) {
    validateImport(row)
    if (row.warnings?.length && !confirmedWarnings) throw new Error('Confirma las discrepancias del resumen.')
    const key = importKey(row)
    if (originals.has(key)) throw new Error('El lote contiene el mismo torneo más de una vez.')
    originals.add(key)
    const { exact, manual } = importMatches(row, [...records.values()])
    const target = exact ?? manual.find((record) => record.id === action?.id)
    if (target && (action?.id !== target.id || action?.revision !== target.revision) ||
        !target && (action?.id || (manual.length && action?.kind !== 'separate'))) {
      throw new Error('La coincidencia requiere confirmación o cambió desde la revisión. Revisa el lote.')
    }
    if (changed.some(({ id }) => id === target?.id)) throw new Error('Dos filas apuntan al mismo registro manual.')
    const payload = payloadFor(row, target)
    if ((payload.place ?? 0) > (payload.fieldSize ?? Infinity)) throw new Error('La posición de la fusión excede el field.')
    if (target && Object.keys(payload).every((key) => JSON.stringify(payload[key]) === JSON.stringify(target.payload[key]))) continue
    payload.registeredAt ??= registeredAt
    const id = target?.id ?? key
    const revision = (target?.revision ?? 0) + 1
    records.set(id, { id, kind: 'tournament', revision, payload, updated_at: registeredAt })
    changed.push({ id, revision, before: target?.payload ?? null })
  }
  if (!changed.length) return state
  return { records: [...records.values()], batches: [...state.batches, { id: batchId, registeredAt, changed }] }
}

export function revertImportBatch(state, id, stamp) {
  const batch = state.batches.find((entry) => entry.id === id)
  if (!batch || batch.revertedAt) throw new Error('El lote ya se revirtió o no existe.')
  const changes = new Map(batch.changed.map((change) => [change.id, change]))
  if (batch.changed.some((change) => state.records.find((record) => record.id === change.id)?.revision !== change.revision)) {
    throw new Error('El lote contiene registros modificados después. Se conservaron todos los cambios.')
  }
  return {
    records: state.records.map((record) => {
      const change = changes.get(record.id)
      return change ? { ...record, updated_at: stamp, revision: record.revision + 1,
        payload: change.before ?? { ...record.payload, voided: true } } : record
    }),
    batches: state.batches.map((entry) => entry.id === id ? { ...entry, revertedAt: stamp } : entry),
  }
}

export function seedManualExample(state, row, stamp) {
  validateImport(row)
  const { exact, manual } = importMatches(row, state.records)
  if (exact || manual.length) throw new Error('El ejemplo ya tiene un registro previo.')
  const payload = payloadFor(row)
  delete payload.originalId
  delete payload.importedAward
  payload.completed = false
  payload.prize = null
  payload.registeredAt = stamp
  return { ...state, records: [...state.records, { id: 'manual-demo', kind: 'tournament', payload, revision: 1, updated_at: stamp }] }
}
