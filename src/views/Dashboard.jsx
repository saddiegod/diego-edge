import { useState } from 'react'
import { addDays, dayLabel, minutesLabel, weekOf } from '../domain/dates.js'
import { exposure, financialClass, profitBetween, usd, wholeNumber, centsFrom } from '../domain/finance.js'
import { CATEGORIES, isScheduled } from '../domain/planning.js'
import { Card, Empty, Field, Icon, MoneyField, PageHeading, TextField } from './ui.jsx'

function Curve({ events, opening }) {
  const daily = new Map()
  for (const event of events) {
    if (event.day) daily.set(event.day, (daily.get(event.day) ?? 0) + event.balance)
  }
  if (!daily.size || opening == null || events.some((event) => !event.day)) return null
  const ordered = [...daily].sort(([a], [b]) => a.localeCompare(b))
  const first = Date.parse(ordered[0][0])
  const last = Date.parse(addDays(ordered.at(-1)[0], 1))
  const points = [[0, opening]]
  let minimum = opening
  let maximum = opening
  for (const [day, delta] of ordered) {
    const x = (Date.parse(day) - first) * 600 / (last - first)
    const previous = points.at(-1)[1]
    const balance = previous + delta
    minimum = Math.min(minimum, balance)
    maximum = Math.max(maximum, balance)
    points.push([x, previous], [x, balance])
  }
  points.push([600, points.at(-1)[1]])
  const span = maximum - minimum || 1
  const line = points.map(([x, value]) => x + ',' + (74 - (value - minimum) * 62 / span)).join(' ')
  return <figure className="curve">
    <svg viewBox="0 0 600 82" preserveAspectRatio="none" role="img" aria-label="Saldo acumulado por día registrado">
      <defs><linearGradient id="curve-fill" x2="0%" y2="100%" gradientUnits="objectBoundingBox">
        <stop stopColor="var(--accent)" stopOpacity=".24" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
      </linearGradient></defs>
      <polygon points={'0,82 ' + line + ' 600,82'} fill="url(#curve-fill)" />
      <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
    <figcaption><span>{ordered[0][0]}</span><span>{ordered.at(-1)[0]}</span></figcaption>
  </figure>
}

export function Dashboard({ today, model, settings, rate, records, totals, navigate, open }) {
  const [weekStart, nextWeek] = weekOf(today)
  const monthStart = today.slice(0, 7) + '-01'
  const nextMonth = new Date(monthStart + 'T00:00:00Z')
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1)
  const week = profitBetween(model.events, weekStart, nextWeek)
  const month = profitBetween(model.events, monthStart, nextMonth.toISOString().slice(0, 10))
  const activities = records.filter(({ kind }) => kind === 'activity')
  const todayItems = activities.filter(({ payload }) => isScheduled(payload, today))
  const latestCheckin = records.find(({ kind, payload }) => kind === 'checkin' && payload.day === today)
  const activityNext = Array.from({ length: 7 }, (_, i) => addDays(today, i + 1))
    .map((day) => ({ day, record: activities.find(({ payload }) => isScheduled(payload, day)) }))
    .find(({ record }) => record)
  const rateLabel = model.balance != null && rate
    ? new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(model.balance * rate.mxn / 100)
    : null
  const widgets = settings.widgets ?? ['bankroll', 'time', 'today', 'readiness']
  const pendingTournaments = records.filter(({ kind, payload }) => kind === 'tournament' && !payload.completed).length
  const pendingHands = records.filter(({ kind, payload }) => kind === 'hand' && !payload.reviewed).length
  const cards = {
    bankroll: <Card className="balance-card" title="Bankroll" icon="wallet"
      action={<button className="text-button" onClick={() => navigate('bankroll')}>Ver detalle <Icon name="arrow" size={15} /></button>}>
      <div className="balance">{model.balance == null ? '—' : usd(model.balance)} <small>USD</small></div>
      <p className="muted">{rateLabel ? '≈ ' + rateLabel + ' MXN · ' + rate.date :
        model.balance == null ? 'Saldo parcial o capital inicial por configurar' : 'Tipo de cambio pendiente'}</p>
      <Curve events={model.events} opening={model.balance == null ? null : settings.opening} />
      <div className="balance-breakdown">
        {[[week, 'Esta semana'], [month, 'Este mes'], [model.profit, 'Resultado registrado']].map(([amount, label]) =>
          <div key={label}><span>{label}</span><strong className={financialClass(amount)}>{model.available ? usd(amount, 'exceptZero') : '—'}</strong></div>)}
      </div>
    </Card>,
    time: <Card title="Tiempo esta semana" icon="time" action={<button className="text-button" onClick={() => navigate('mental')}>Ver semana <Icon name="arrow" size={15} /></button>}>
      <TimeRow label="Póker" actual={totals.poker.actual} reference={settings.limit} limit />
      <TimeRow label="Estudio" actual={totals.study.actual + totals.review.actual}
        reference={totals.study.planned + totals.review.planned} />
    </Card>,
    today: <Card title="Hoy" icon="sessions" action={<button className="text-button" onClick={() => open('activity')}>Añadir actividad</button>}>
      {todayItems.length ? <ul className="plain-list">{todayItems.map(({ id, payload }) =>
        <li key={id}><strong>{payload.title}</strong><span>{CATEGORIES[payload.category]} · {minutesLabel(payload.planned)}</span></li>)}</ul>
        : <Empty>Sin actividades para hoy.</Empty>}
      {activityNext && <p className="subtle-line">Próxima · {dayLabel(activityNext.day)} · {activityNext.record.payload.title}</p>}
    </Card>,
    readiness: <Card title="Antes de jugar" icon="mental" action={<button className="text-button" onClick={() => open('checkin')}>Registrar estado</button>}>
      {latestCheckin ? <p className="muted">Registraste tu estado de hoy. Puedes revisarlo en Mental.</p> : <Empty>Tu estado de hoy está por registrar.</Empty>}
      <p className="subtle-line">{pendingTournaments} {pendingTournaments === 1 ? 'torneo pendiente' : 'torneos pendientes'} · {pendingHands} {pendingHands === 1 ? 'mano por revisar' : 'manos por revisar'}</p>
    </Card>,
  }
  return <>
    <PageHeading title="Inicio" subtitle={dayLabel(today)} />
    <div className="dashboard-grid">{widgets.map((key) => cards[key] && <div className={key === 'bankroll' ? 'full-width' : ''} key={key}>{cards[key]}</div>)}</div>
  </>
}

export function TimeRow({ label, actual, reference, limit }) {
  const above = limit && reference != null && actual > reference
  return <div className="time-row">
    <div><span>{label}</span><strong>{minutesLabel(actual)}</strong></div>
    {reference > 0 && <progress aria-label={label} max={reference} value={Math.min(actual, reference)} />}
    <p className={above ? 'attention' : 'muted'}>
      {reference > 0 ? (limit ? 'Límite ' : 'Plan ') + minutesLabel(reference) +
        (above ? ' · superado por ' + minutesLabel(actual - reference) : '') : limit ? 'Límite por configurar' : 'Sin plan semanal'}
    </p>
  </div>
}

export function Bankroll({ model, settings, records, open }) {
  const [capital, setCapital] = useState('')
  const [reserve, setReserve] = useState('')
  const [reference, setReference] = useState('100')
  const [prices, setPrices] = useState({})
  const [customPrice, setCustomPrice] = useState('')
  const [customCount, setCustomCount] = useState('')
  const options = ['0.25', '0.50', '1.00', '1.50', '2.00', '2.50', '3.00']
  const rows = records.filter(({ kind }) => kind === 'transaction')
  let scenario, amount, buyIns, error
  try {
    amount = capital ? centsFrom(capital) : model.balance
    const minimum = reserve ? centsFrom(reserve) : settings.reserve ?? 0
    buyIns = wholeNumber(reference, 1, 10000)
    const combination = options.map((price) => ({ price: centsFrom(price), count: wholeNumber(prices[price] || '0', 0, 10000) }))
    if (customCount) combination.push({ price: centsFrom(customPrice), count: wholeNumber(customCount, 0, 10000) })
    if (amount != null) scenario = exposure(amount, minimum, combination)
  } catch (failure) { error = failure.message }
  return <>
    <PageHeading title="Bankroll" subtitle="Capital, movimientos y exposición." />
    <div className="dashboard-grid">
      <Card title="Capital" icon="wallet" action={<button className="text-button" onClick={() => open('settings')}>Configurar</button>}>
        <div className="balance">{model.balance == null ? '—' : usd(model.balance)} <small>USD</small></div>
        <p className="muted">{settings.reserve > 0 ? usd(settings.reserve) + ' de reserva personal' : 'Sin reserva personal configurada'}</p>
        {model.balance != null && <p className="subtle-line">Disponible sobre la reserva · {usd(Math.max(0, model.balance - (settings.reserve ?? 0)))}</p>}
        <div className="button-row"><button onClick={() => open('transaction', { type: 'deposit' })}>Depósito</button>
          <button onClick={() => open('transaction', { type: 'withdrawal' })}>Retiro</button>
          <button onClick={() => open('transaction', { type: 'bonus' })}>Otros movimientos</button></div>
      </Card>
      <Card title="Movimientos" icon="chart">
        {rows.length ? <ul className="plain-list">{rows.map((record) => {
          const item = record.payload
          const names = { deposit: 'Depósito', withdrawal: 'Retiro', bonus: 'Bonificación', rakeback: 'Rakeback' }
          return <li key={record.id}><button className="record-button" onClick={() => open('transaction', { existing: record })}>
            <span><strong>{names[item.type]}</strong><span>{item.day}{item.platform && ' · ' + item.platform}</span></span>
            <strong>{usd(item.type === 'withdrawal' ? -item.amount : item.amount, 'exceptZero')}</strong>
          </button></li>
        })}</ul> : <Empty>Sin movimientos registrados.</Empty>}
      </Card>
      <Card className="full-width" title="Planificador de exposición">
        <p className="muted">Elige una combinación para calcular cuánto capital quedaría si pierdes todas las entradas.</p>
        <div className="form-grid">
          <MoneyField label="Bankroll del escenario (USD)" placeholder={model.balance == null ? '' : (model.balance / 100).toFixed(2)} value={capital} onChange={(e) => setCapital(e.target.value)} />
          <MoneyField label="Reserva del escenario (USD)" placeholder={String((settings.reserve ?? 0) / 100)} value={reserve} onChange={(e) => setReserve(e.target.value)} />
          <Field label="Referencia de buy-ins"><input type="number" list="buy-in-reference" min="1" max="10000" value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
          <datalist id="buy-in-reference">{[50, 100, 150].map((value) => <option value={value} key={value} />)}</datalist>
        </div>
        <div className="exposure-grid">{options.map((price) => <div key={price}>
          <TextField label={'Entradas de $' + price} type="number" inputMode="numeric" min="0" max="10000" placeholder="0" value={prices[price] ?? ''} onChange={(e) => setPrices({ ...prices, [price]: e.target.value })} />
          {amount > 0 && <small>{Math.floor(amount / centsFrom(price))} buy-ins eq.</small>}
        </div>)}</div>
        <div className="form-grid">
          <MoneyField label="Otro buy-in (USD)" value={customPrice} onChange={(e) => setCustomPrice(e.target.value)} />
          <TextField label="Cantidad de ese buy-in" type="number" min="0" max="10000" value={customCount} onChange={(e) => setCustomCount(e.target.value)} />
        </div>
        {error && <p role="alert" className="error">{error}</p>}
        {scenario && <div className="balance-breakdown planner-results">
          <div><span>Coste total</span><strong>{usd(scenario.cost)}</strong></div>
          <div><span>Buy-in promedio</span><strong>{scenario.average == null ? '—' : usd(scenario.average)}</strong></div>
          <div><span>Exposición</span><strong>{scenario.fraction == null ? '—' : (scenario.fraction * 100).toFixed(1) + '%'}</strong></div>
          <div><span>Saldo si pierdes todo</span><strong className={financialClass(scenario.remaining)}>{usd(scenario.remaining)}</strong></div>
          <div><span>Saldo sobre la reserva</span><strong>{usd(scenario.aboveReserve)}</strong></div>
          <div><span>{buyIns} buy-ins de referencia</span><strong>{amount > 0 ? usd(Math.floor(amount / buyIns)) + ' por entrada' : '—'}</strong></div>
        </div>}
      </Card>
    </div>
  </>
}

