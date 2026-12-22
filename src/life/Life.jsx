import { useState } from 'react'
import { Dialog } from '../views/ui.jsx'
import { wallet, cash, cents, grades, kinds, upcoming } from './model.js'
import './life.css'

function Editor({ item, rows, today, close, save }) {
  const { type } = item
  const [group, setGroup] = useState(item.group || 'Gasto')
  const [account, setAccount] = useState(
    item.account || rows.find((x) => x.type === 'account')?.id,
  )
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const accounts = rows.filter(
    (x) => x.type === 'account' && (item.id || x.currency === item.currency),
  )
  const current = accounts.find((x) => x.id === account)
  function field(label, name, kind = 'text', required = true, attrs = {}) {
    return (
      <label>
        {label}
        <input
          type={kind}
          name={name}
          required={required}
          maxLength={100}
          defaultValue={item[name] ?? ''}
          {...attrs}
        />
      </label>
    )
  }
  function select(label, name, values, change) {
    return (
      <label>
        {label}
        <select
          required
          name={name}
          defaultValue={item[name]}
          onChange={change}
        >
          {values.map((x) => (
            <option key={x.id || x} value={x.id || x}>
              {x.title || x}
            </option>
          ))}
        </select>
      </label>
    )
  }
  async function submit(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    try {
      setBusy(true)
      if (type !== 'move' && data.title !== undefined && !data.title.trim())
        throw Error('Escribe un nombre.')
      if ('amount' in data) {
        data.amount = cents(data.amount)
        if (!data.amount && type !== 'account') throw Error('Falta el importe.')
      }
      if (
        type === 'budget' &&
        rows.some(
          (r) =>
            r.type === 'budget' &&
            r.id !== item.id &&
            r.currency === data.currency,
        )
      )
        throw Error(
          'Ya existe un presupuesto para esta moneda. Edita el actual.',
        )
      if (type === 'account') {
        if (
          accounts.some(
            (a) =>
              a.id !== item.id &&
              a.title.toLowerCase() === data.title.trim().toLowerCase(),
          )
        )
          throw Error('Ya existe esa cuenta.')
        if (item.id) {
          data.currency = item.currency
          data.group = item.group
        }
      }
      if (type === 'move') {
        if (
          !current ||
          (data.group === 'Transferencia' &&
            !accounts.some(
              (a) =>
                a.id === data.target &&
                a.currency === current.currency &&
                a.id !== account,
            ))
        )
          throw Error('Necesitas otra cuenta de la misma moneda.')
        if (
          !item.id &&
          rows.some(
            (x) =>
              !x.void &&
              x.type === 'move' &&
              ['account', 'day', 'amount', 'group', 'target', 'title'].every(
                (k) => x[k] === data[k],
              ),
          ) &&
          !confirm('Hay un movimiento similar. ¿Registrar otra operación?')
        )
          return
      }
      if (
        type === 'grade' &&
        grades(
          rows.filter((x) => x.id !== item.id),
          data.course,
          0,
        ).weight +
          Number(data.weight) >
          100
      )
        throw Error('Las ponderaciones superan el 100 %.')
      if (item.id && ['project', 'bill', 'order'].includes(type))
        data.done = data.done === 'on'
      if (
        item.id &&
        ['move', 'grade'].includes(type) &&
        !confirm('¿Aplicar la corrección al historial?')
      )
        return
      if (
        item.id &&
        type === 'account' &&
        item.amount !== data.amount &&
        !confirm('¿Corregir el saldo inicial? Cambiará el patrimonio.')
      )
        return
      await save(item, data)
      close()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog title={kinds[type]} close={close}>
      <form className="editor life-form" onSubmit={submit}>
        {type === 'move' && (
          <>
            {select(
              'Operación',
              'group',
              ['Gasto', 'Ingreso', 'Transferencia'],
              (e) => setGroup(e.target.value),
            )}
            {select('Cuenta de origen', 'account', accounts, (e) =>
              setAccount(e.target.value),
            )}
            {group === 'Transferencia'
              ? select(
                  'Destino',
                  'target',
                  accounts.filter(
                    (a) => a.id !== account && a.currency === current?.currency,
                  ),
                )
              : field('Categoría', 'category', 'text', true, {
                  placeholder: 'Transporte, comida…',
                })}
          </>
        )}
        {type === 'goal' &&
          select(
            'Cuenta vinculada',
            'account',
            accounts.filter((a) => !['Crédito', 'Deuda'].includes(a.group)),
          )}
        {type === 'account' &&
          !item.id &&
          select('Tipo', 'group', [
            'Banco',
            'Efectivo',
            'Ahorro',
            'Inversión',
            'Crédito',
            'Deuda',
          ])}
        {['account', 'bill', 'order', 'budget'].includes(type) &&
          !(type === 'account' && item.id) &&
          select('Moneda', 'currency', ['MXN', 'USD'])}
        {['account', 'move', 'bill', 'order', 'budget', 'goal'].includes(
          type,
        ) &&
          field(
            type === 'account'
              ? 'Saldo inicial o deuda pendiente (positivo)'
              : 'Importe ' +
                  (current && type === 'move' ? current.currency : ''),
            'amount',
            'text',
            true,
            {
              inputMode: 'decimal',
              defaultValue:
                item.amount != null ? (item.amount / 100).toFixed(2) : '',
              placeholder: '0.00',
            },
          )}
        {field(
          type === 'move' ? 'Concepto opcional' : 'Nombre',
          'title',
          'text',
          type !== 'move',
        )}
        {type === 'move' &&
          field('Fecha', 'day', 'date', true, {
            max: today,
            defaultValue: item.day || today,
          })}
        {type === 'bill' &&
          select('Clase', 'group', ['Pago único', 'Suscripción', 'Tarjeta'])}
        {type === 'course' && (
          <>
            {field('Semestre', 'term')}
            {field('Meta sobre 10', 'goal', 'number', true, {
              min: 0,
              max: 10,
              step: 0.01,
              defaultValue: item.goal ?? 8.8,
            })}
          </>
        )}
        {type === 'grade' && (
          <>
            {select(
              'Materia',
              'course',
              rows
                .filter((x) => x.type === 'course')
                .map((x) => ({ ...x, title: x.title + ' · ' + x.term })),
            )}
            {field('Calificación', 'score', 'number', true, {
              min: 0,
              max: 10,
              step: 0.01,
            })}
            {field('Peso (%)', 'weight', 'number', true, { min: 1, max: 100 })}
          </>
        )}
        {type === 'order' && (
          <>
            {select('Prioridad', 'group', ['Deseo', 'Necesidad'])}
            {select('Estado', 'stage', [
              'Comparando',
              'Pedido',
              'Recibido',
              'Devolución',
              'Reembolso pendiente',
            ])}
            {field('Guía', 'tracking', 'text', false)}
          </>
        )}
        {type === 'project' && (
          <>
            {select('Área', 'group', [
              'Literatura',
              'Museo',
              'Software',
              'Universidad',
              'Personal',
            ])}
            {field('Siguiente acción', 'action', 'text', false)}
            {field('Enlace', 'link', 'url', false, { pattern: 'https://.*' })}
            <label>
              Notas
              <textarea
                name="notes"
                maxLength={6000}
                defaultValue={item.notes}
              />
            </label>
          </>
        )}
        {['bill', 'project', 'order'].includes(type) && (
          <>
            {field('Fecha prevista', 'due', 'date', type === 'bill')}
            {item.id && (
              <label>
                <input type="checkbox" name="done" defaultChecked={item.done} />{' '}
                Cerrado · sin generar movimientos
              </label>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          Guardar
        </button>
      </form>
    </Dialog>
  )
}
export function Life({ rows, today, save, initial, available }) {
  const [tab, change] = useState(
    initial === 'USD' ? 'Dinero' : initial || 'Dinero',
  )
  const [currency, setCurrency] = useState(initial === 'USD' ? 'USD' : 'MXN')
  const [item, edit] = useState(null)
  const [rate, setRate] = useState('')
  const w = wallet(rows, today, currency)
  const money = (n) => cash(n, currency)
  const of = (type) => rows.filter((x) => x.type === type)
  function add(type) {
    return (
      <button
        disabled={!available}
        onClick={() => edit({ type, currency, account: w.accounts[0]?.id })}
      >
        + {kinds[type]}
      </button>
    )
  }
  function line(x, detail, value) {
    return (
      <button
        className="life-row"
        key={x.id}
        disabled={x.pending || !available}
        onClick={() => edit(x)}
      >
        <span>
          {x.title || x.group}
          <small>
            {x.pending ? 'Por sincronizar · ' : ''}
            {detail}
          </small>
        </span>
        <strong>{value}</strong>
      </button>
    )
  }
  const budget = of('budget').find((x) => x.currency === currency)
  const goals = of('goal').filter((g) =>
    w.accounts.some((a) => a.id === g.account),
  )
  const bills = upcoming(rows).filter(
    (x) => x.type === 'bill' && x.currency === currency,
  )
  return (
    <div className="life">
      <h1>Mi espacio</h1>
      <nav>
        {['Dinero', 'Universidad', 'Proyectos', 'Compras'].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => change(t)}>
            {t}
          </button>
        ))}
      </nav>
      {tab === 'Dinero' ? (
        <>
          <div className="life-total">
            <select
              aria-label="Moneda del resumen"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              <option>MXN</option>
              <option>USD</option>
            </select>
            <small>Patrimonio · {currency}</small>
            <h2>
              {w.accounts.length ? money(w.net) : 'Añade tu primera cuenta'}
            </h2>
            {w.accounts.length > 0 && (
              <>
                <p>Disponible en banco y efectivo · {money(w.liquid)}</p>
                <div className="life-stats">
                  {[
                    ['Ingresos', w.income],
                    ['Gastos', w.spent],
                    ['Flujo del mes', w.income - w.spent],
                  ].map(([label, n]) => (
                    <span key={label}>
                      <small>{label}</small>
                      {money(n)}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="life-controls">
            {w.accounts.length > 0 && add('move')}
            {add('account')}
            {add('bill')}
          </div>
          {w.accounts.map((a) => line(a, a.group, money(a.balance)))}
          {bills.length > 0 && (
            <h3>
              Por pagar · {money(bills.reduce((n, x) => n + x.amount, 0))}
            </h3>
          )}
          {bills.map((b) => line(b, b.group + ' · ' + b.due, money(b.amount)))}
          {budget &&
            line(
              budget,
              'Presupuesto mensual · ' + money(budget.amount),
              money(budget.amount - w.spent) + ' restantes',
            )}
          {goals.map((g) =>
            line(
              g,
              'Meta · ' + money(g.amount),
              money(w.accounts.find((a) => a.id === g.account).balance),
            ),
          )}
          <details>
            <summary>Planificar el mes</summary>
            <div className="life-controls">
              {!budget && add('budget')}
              {w.accounts.some(
                (a) => !['Crédito', 'Deuda'].includes(a.group),
              ) && add('goal')}
            </div>
            <p>
              Liquidez menos pagos abiertos ·{' '}
              {money(w.liquid - bills.reduce((sum, b) => sum + b.amount, 0))}
            </p>
            <p>
              Suscripciones pendientes ·{' '}
              {money(
                bills
                  .filter((b) => b.group === 'Suscripción')
                  .reduce((sum, b) => sum + b.amount, 0),
              )}
            </p>
          </details>
          {w.categories.length > 0 && (
            <details>
              <summary>Gastos por categoría</summary>
              {w.categories.map(([k, v]) => (
                <p key={k}>
                  {k} · {money(v)}
                </p>
              ))}
            </details>
          )}
          <details>
            <summary>Convertir patrimonio</summary>
            <label>
              MXN por USD
              <input
                inputMode="decimal"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
              />
            </label>
            {Number(rate) > 0 &&
              Number.isFinite(+rate) &&
              cash(
                Math.round(currency === 'USD' ? w.net * rate : w.net / rate),
                currency === 'USD' ? 'MXN' : 'USD',
              )}
          </details>
          {w.moves.length > 0 && <h3>Movimientos</h3>}
          {w.moves.map((m) =>
            line(
              m,
              [
                m.day,
                of('account').find((a) => a.id === m.account)?.title,
                m.group,
                m.category,
                of('account').find((a) => a.id === m.target)?.title,
              ]
                .filter(Boolean)
                .join(' · '),
              money(m.amount),
            ),
          )}
          <details>
            <summary>Pagos cerrados</summary>
            {of('bill')
              .filter((b) => b.done)
              .map((b) => line(b, b.due, cash(b.amount, b.currency)))}
          </details>
        </>
      ) : tab === 'Universidad' ? (
        <>
          <div className="life-controls">
            {add('course')}
            {of('course').length > 0 && add('grade')}
          </div>
          {of('course').map((c) => {
            const g = grades(rows, c.id, c.goal)
            return (
              <section key={c.id}>
                {line(
                  c,
                  c.term + ' · Meta ' + c.goal,
                  g.average?.toFixed(2) ?? 'Sin notas',
                )}
                <p>
                  {g.weight}% evaluado ·{' '}
                  {g.weight > 100
                    ? 'Revisa ponderaciones'
                    : g.needed === null
                      ? 'Cerrado'
                      : g.needed > 10
                        ? 'Meta fuera de alcance'
                        : 'Necesitas ' +
                          Math.ceil(g.needed * 100 - 1e-9) / 100 +
                          ' en el resto'}
                </p>
                {of('grade')
                  .filter((x) => x.course === c.id)
                  .map((x) => line(x, x.weight + '%', x.score))}
              </section>
            )
          })}
        </>
      ) : tab === 'Proyectos' ? (
        <>
          {add('project')}
          {of('project').map((p) => (
            <section key={p.id}>
              {line(
                p,
                [p.group, p.due, p.action].filter(Boolean).join(' · '),
                p.done ? 'Cerrado' : 'Activo',
              )}
              {p.link?.startsWith('https://') && (
                <a href={p.link} target="_blank" rel="noreferrer">
                  Abrir enlace ↗
                </a>
              )}
            </section>
          ))}
        </>
      ) : (
        <>
          {add('order')}
          {of('order').map((o) =>
            line(
              o,
              [o.group, o.done ? 'Cerrado' : o.stage, o.due, o.tracking]
                .filter(Boolean)
                .join(' · '),
              cash(o.amount, o.currency),
            ),
          )}
        </>
      )}
      {item && (
        <Editor {...{ item, rows, today, save }} close={() => edit(null)} />
      )}
    </div>
  )
}
