import { addDays, weekOf, validDay } from '../domain/dates.js'
import { cents, cash } from '../life/model.js'
export const clean = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
export const lines = (s) => [
  ...new Set(
    String(s || '')
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean),
  ),
]
const weekdays = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']
export function interpret(input, today, memory = {}, rows = [], selected = today) {
  const raw = input.trim().replace(/[.!]$/, '')
  const s = clean(raw)
  const explicit = s.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0]
  if (explicit && !validDay(explicit)) throw Error('Revisa la fecha.')
  const weekday = weekdays.findIndex((d) => s.split(/\s+/).includes(d))
  const delta = (weekday - new Date(today + 'T12:00Z').getUTCDay() + 7) % 7
  const day =
    explicit ||
    (/\bayer\b/.test(s)
      ? addDays(today, -1)
      : /\bmanana\b/.test(s)
        ? addDays(today, 1)
        : weekday >= 0
          ? addDays(today, delta || 7)
          : selected)
  const grade = s.match(/^(?:saque|obtuve)\s+(\d+(?:[.,]\d+)?)\s+en\s+(.+)/)
  if (grade) {
    const score = Number(grade[1].replace(',', '.'))
    if (score > 10) throw Error('La escala es de 0 a 10.')
    return { type: 'score', subject: raw.slice(-grade[2].length), score, day, title: raw }
  }
  if (/^(recuerdame|pendiente|tengo |examen|entregar|cancelar|cita )/.test(s))
    return { type: 'task', title: raw.replace(/^(recuérdame|recuerdame|pendiente|tengo)[: ]+/i, ''), day }
  const subscription = /cada mes|mensual|me cobra/.test(s)
  const transfer = /^(transferi|traspase|movi)\b/.test(s)
  const income = /^(recibi|cobre|ingreso|me pagaron)\b/.test(s)
  const purchase = /^compre\b/.test(s)
  const financial = subscription || transfer || income || /^(gaste|pague|gasto)\b/.test(s)
  if (financial || purchase) {
    const amounts = s.replace(explicit || '', '').match(/-?\d+(?:[.,]\d+)*/g) || []
    if (purchase && (!amounts.length || !/(\$|pesos|mxn|usd|por |dolares)/.test(s)))
      return { type: 'purchase', title: raw, day }
    if (amounts.length > 1 || /\b(euros?|eur|cad)\b/.test(s))
      throw Error('Indica un solo importe en MXN o USD, sin separadores de miles.')
    const amount = amounts.length ? cents(amounts[0]) : null
    if (amount === 0) throw Error('Indica un importe mayor que cero.')
    const currency = /\b(usd|dolares?)\b/.test(s)
      ? 'USD'
      : /\b(pesos?|mxn)\b/.test(s)
        ? 'MXN'
        : memory.primary || 'MXN'
    if (subscription)
      return {
        type: 'bill',
        currency,
        amount,
        day: explicit || '',
        title: raw.split(/\s+(?:me cobra|\$?\d)/i)[0],
        monthly: /cada mes|mensual/.test(s),
      }
    const group = transfer ? 'Transferencia' : income ? 'Ingreso' : 'Gasto'
    const accounts = rows.filter((x) => x.type === 'account' && x.currency === currency)
    const match = (text) => accounts.find((a) => clean(a.title) === text)?.id || ''
    const pair = s.match(/\bde (.+?) (?:a|hacia) (.+)$/)
    const named = accounts.filter((a) => (' ' + s + ' ').includes(' ' + clean(a.title) + ' '))
    const category = raw.match(/\ben\s+(.+?)(?:\s+con\s+.+|\s+ayer)?$/i)?.[1] || ''
    const prior = rows.filter(
      (x) => x.type === 'move' && !x.void && x.group === group && accounts.some((a) => a.id === x.account),
    )
    const suggested = prior.find((x) => category && clean(x.category) === clean(category)) || prior[0]
    return {
      type: 'move',
      group,
      amount,
      currency,
      title: raw,
      day,
      category,
      account: transfer
        ? match(pair?.[1])
        : named.length === 1
          ? named[0].id
          : suggested?.account || accounts[0]?.id || '',
      target: transfer ? match(pair?.[2]) : '',
      suggested: !transfer && !named.length && !!suggested,
    }
  }
  const projects = [
    ...lines(memory.projects),
    ...rows.filter((x) => x.type === 'project').map((x) => x.title),
  ]
  const project = projects.find((t) =>
    clean(t)
      .split(' ')
      .some((k) => k.length >= 5 && s.split(' ').includes(k)),
  )
  return { type: 'note', day, title: raw, project: project || '' }
}
export function timeline(records, legacy = []) {
  const currencies = new Map(
    records
      .filter((r) => r.payload.lifeV1?.type === 'account')
      .map((r) => [r.id, r.payload.lifeV1.currency]),
  )
  return records
    .flatMap(({ id, kind, payload: p }) => {
      const x = p.lifeV1
      const occurrence = kind === 'activity' ? p.occurrences?.[p.day] : null
      const day = occurrence?.day || x?.day || p.day || p.date
      if (p.archived || !validDay(day) || kind === 'settings' || p.personalDocument || x?.void || p.voided)
        return []
      const amount = x?.type === 'move' ? cash(x.amount, currencies.get(x.account) || 'MXN') : ''
      const title =
        occurrence?.title ||
        x?.title ||
        x?.group ||
        p.title ||
        p.note ||
        { session: 'Sesión', transaction: 'Movimiento de póker', tournament: 'Torneo', hand: 'Mano' }[kind]
      if (!title) return []
      return [
        {
          id,
          day,
          title,
          amount: x?.fromText ? '' : amount,
          tag:
            p.healthType ||
            p.project ||
            {
              account: 'Cuenta',
              move: x?.group,
              bill: 'Previsto',
              order: 'Compra',
              course: 'Materia',
              grade: 'Evaluación',
              project: 'Proyecto',
              budget: 'Presupuesto',
              goal: 'Meta',
            }[x?.type] ||
            { activity: 'Agenda', journal: 'Diario', purchase: 'Compra', score: 'Calificación' }[kind] ||
            'Póker',
        },
      ]
    })
    .concat(
      legacy
        .filter((x) => validDay(x.date) && !x.voided && !x.archived)
        .map((x) => ({
          id: 'legacy:' + x.id,
          day: x.date,
          title: x.type === 'tournament' ? 'Torneo' : 'Sesión',
          tag: 'Póker · histórico',
        })),
    )
    .sort((a, b) => b.day.localeCompare(a.day))
}
export function periodOf(day, scale) {
  if (scale === 'Semana') return weekOf(day)[0]
  return day.slice(0, { Día: 10, Mes: 7, Año: 4 }[scale])
}
export function patterns(rows) {
  const groups = new Map()
  for (const x of rows.filter(
    (x) => x.type === 'move' && !x.void && validDay(x.day) && x.group === 'Gasto',
  )) {
    const name = clean(x.title || x.category)
      .replace(/^(gaste|pague|compre) /, '')
      .replace(/\d+([.,]\d+)?|\$|\b(pesos?|mxn|usd|ayer)\b/g, '')
      .trim()
      .replace(/^en /, '')
      .trim()
    if (!name || name === 'general') continue
    const key = JSON.stringify([name, x.account, x.amount])
    if (!groups.has(key)) groups.set(key, { name, months: new Set(), account: x.account, amount: x.amount })
    groups.get(key).months.add(x.day.slice(0, 7))
  }
  return [...groups.values()].filter((x) => x.months.size >= 2)
}
export function statement(text, accounts, rows, today) {
  const [header, ...body] = text.trim().split(/\r?\n/)
  if (clean(header) !== 'fecha,cuenta,importe,concepto,categoria' || !body.length || body.length > 500)
    throw Error('Revisa el encabezado y usa de 1 a 500 filas.')
  const items = []
  let skipped = 0
  for (const [i, line] of body.entries()) {
    const parts = line.split(',').map((x) => x.trim())
    const [day, name, signed, title, category] = parts
    const matches = accounts.filter((x) => clean(x.title) === clean(name))
    if (
      parts.length !== 5 ||
      line.includes('"') ||
      !validDay(day) ||
      day > today ||
      matches.length !== 1 ||
      !title ||
      !/^-?\d+(\.\d{1,2})?$/.test(signed) ||
      !Number(signed) ||
      /transfer|traspaso/i.test(title)
    )
      throw Error(
        'Revisa la fila ' + (i + 2) + '. Usa una cuenta de la moneda seleccionada y columnas sin comillas.',
      )
    const move = {
      day,
      account: matches[0].id,
      amount: cents(signed.replace(/^-/, '')),
      title,
      category: category || 'General',
      type: 'move',
      group: signed.startsWith('-') ? 'Gasto' : 'Ingreso',
    }
    if (
      [...rows, ...items.map((x) => x.move)].some(
        (r) =>
          r.type === 'move' &&
          r.day === day &&
          r.account === move.account &&
          r.amount === move.amount &&
          r.group === move.group &&
          clean(r.title) === clean(title),
      )
    )
      skipped++
    else {
      const possible = rows.some(
        (r) =>
          r.type === 'move' &&
          !r.void &&
          r.day === day &&
          r.account === move.account &&
          r.amount === move.amount &&
          r.group === move.group,
      )
      items.push({ move, skip: possible, possible })
    }
  }
  return { items, skipped }
}
export function nextMonth(day, anchor = Number(day.slice(-2))) {
  const d = new Date(day + 'T12:00Z')
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 2, 0)).getUTCDate()
  d.setUTCMonth(d.getUTCMonth() + 1, Math.min(anchor, last))
  return d.toISOString().slice(0, 10)
}
export function flow(moves) {
  const months = new Map()
  for (const x of moves) {
    if (x.void || !['Ingreso', 'Gasto'].includes(x.group)) continue
    const key = x.day.slice(0, 7)
    months.set(key, (months.get(key) || 0) + (x.group === 'Ingreso' ? x.amount : -x.amount))
  }
  return [...months]
}
