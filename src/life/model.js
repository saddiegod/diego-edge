export const kinds = {
  account: 'Cuenta',
  budget: 'Presupuesto mensual',
  goal: 'Meta de ahorro',
  move: 'Movimiento',
  bill: 'Pago pendiente',
  course: 'Materia',
  grade: 'Evaluación',
  project: 'Proyecto',
  order: 'Compra',
}
export function cents(value) {
  const clean = String(value).trim().replace(',', '.')
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(clean))
    throw Error('Usa un importe positivo con hasta dos decimales.')
  const [whole, fraction = ''] = clean.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}
export function cash(n, currency = 'MXN') {
  return (n / 100).toLocaleString('es-MX', {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
  })
}
export function wallet(rows, today, currency) {
  const accounts = rows
    .filter((x) => x.type === 'account' && x.currency === currency)
    .map((x) => ({
      ...x,
      balance: ['Crédito', 'Deuda'].includes(x.group) ? -x.amount : x.amount,
    }))
  const index = new Map(accounts.map((a) => [a.id, a]))
  const categories = new Map()
  let spent = 0,
    income = 0
  const moves = rows
    .filter(
      (x) =>
        x.type === 'move' && index.has(x.account) && !x.void && x.day <= today,
    )
    .sort((a, b) => b.day.localeCompare(a.day))
  for (const m of moves) {
    const source = index.get(m.account)
    if (m.group === 'Transferencia') {
      const target = index.get(m.target)
      if (!target || source === target)
        throw Error('Transferencia incompleta. Revisa las cuentas.')
      target.balance += m.amount
    }
    source.balance += m.group === 'Ingreso' ? m.amount : -m.amount
    if (m.day.slice(0, 7) !== today.slice(0, 7)) continue
    if (m.group === 'Ingreso') income += m.amount
    if (m.group === 'Gasto') {
      spent += m.amount
      categories.set(m.category, (categories.get(m.category) || 0) + m.amount)
    }
  }
  const sum = (xs) => xs.reduce((n, a) => n + a.balance, 0)
  return {
    accounts,
    moves,
    spent,
    income,
    categories: [...categories].sort((a, b) => b[1] - a[1]),
    net: sum(accounts),
    liquid: sum(
      accounts.filter((a) => ['Banco', 'Efectivo'].includes(a.group)),
    ),
  }
}
export function grades(rows, id, goal) {
  const items = rows.filter(
    (x) => x.type === 'grade' && x.course === id && !x.void,
  )
  const weight = items.reduce((n, x) => n + Number(x.weight), 0)
  const points = items.reduce(
    (n, x) => n + Number(x.weight) * Number(x.score),
    0,
  )
  return {
    weight,
    average: weight ? points / weight : null,
    needed:
      weight < 100
        ? Math.max(0, (Math.round(goal * 100) - points) / (100 - weight))
        : null,
  }
}
export function upcoming(rows) {
  return rows
    .filter(
      (x) => ['bill', 'project', 'order'].includes(x.type) && !x.done && x.due,
    )
    .sort((a, b) => a.due.localeCompare(b.due))
}
