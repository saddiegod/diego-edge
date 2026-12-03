import { quickPrices, tournamentState } from '../domain/tournaments.js'
import { useState } from 'react'
import { addDays, dayLabel, minutesLabel } from '../domain/dates.js'
import { exposure, financialHistory, financeWindow, financialClass, profitBetween, summarizeTournamentResults, tournamentStats, tournamentTotals, usd, wholeNumber, centsFrom } from '../domain/finance.js'
import { categoryKey, categoryLabel, isScheduled } from '../domain/planning.js'
import { Card, Empty, Field, Icon, MoneyField, PageHeading, TextField } from './ui.jsx'

const PERIODS = { 7: '7 días', 30: '30 días', 90: '90 días', year: 'Año', all: 'Todo' }
const pct = (value) => value == null ? '—' : (value * 100).toFixed(1) + '%'

function Curve({ events, opening, window, mode }) {
  const [picked, setPicked] = useState(null)
  const series = financialHistory(events, opening, window, mode)
  if (!series) return <Empty>Establece tu capital inicial para ver la evolución del bankroll.</Empty>
  const { points, initial, final, minimum, maximum, undated } = series
  const from = Date.parse(window.start)
  const duration = Date.parse(window.end) - from
  const x = (day) => 10 + (Date.parse(day) - from) * 580 / duration
  const y = (value) => maximum === minimum ? 55 : 98 - (value - minimum) * 86 / (maximum - minimum)
  const index = Math.min(picked ?? points.length - 1, points.length - 1)
  const selected = points[index]
  const instructions = undated > 0 && <p className="muted" role="status">
    Historial parcial · {undated} {undated === 1 ? 'registro sin fecha quedó fuera' : 'registros sin fecha quedaron fuera'} de esta gráfica.
  </p>
  let path = 'M 10 ' + y(initial)
  for (const [day, value] of points) path += ' H ' + x(day) + ' V ' + y(value)
  path += ' H 590'

  function pick(event) {
    const bounds = event.currentTarget.getBoundingClientRect()
    if (!bounds.width) return
    const position = (event.clientX - bounds.left) * 600 / bounds.width
    setPicked(points.reduce((best, [day], i) => Math.abs(x(day) - position) < Math.abs(x(points[best][0]) - position) ? i : best, 0))
  }

  return <div className="finance-series">
    {instructions}
    {selected ? <figure className="curve">
      <p className="chart-value"><strong>{usd(selected[1])}</strong><span>{dayLabel(selected[0])} · cierre del día</span></p>
      <svg viewBox="0 0 600 110" preserveAspectRatio="none" role="img"
        aria-label={mode === 'play' ? 'Beneficio acumulado de juego' : 'Evolución del bankroll'}
        onPointerDown={pick} onPointerMove={(event) => { if (event.pointerType === 'mouse') pick(event) }}>
        {[12, 55, 98].map((line) => <line key={line} x1="10" x2="590" y1={line} y2={line} stroke="var(--line)" vectorEffect="non-scaling-stroke" />)}
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <line x1={x(selected[0])} x2={x(selected[0])} y1="6" y2="104" stroke="var(--muted)" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
        <ellipse cx={x(selected[0])} cy={y(selected[1])} rx="4" ry="3" fill="var(--text)" />
      </svg>
      {points.length > 1 && <input className="chart-scrubber" type="range" min="0" max={points.length - 1} value={index}
        aria-label="Explorar gráfica por fecha" aria-valuetext={selected[0] + ': ' + usd(selected[1])} onChange={(event) => setPicked(Number(event.target.value))} />}
      <figcaption><span>{dayLabel(window.start)}</span><span>{dayLabel(addDays(window.end, -1))}</span></figcaption>
    </figure> : <Empty>Sin {mode === 'play' ? 'resultados de juego' : 'movimientos con fecha'} en este periodo.</Empty>}
    <dl className="series-summary">
      {[['Inicial', initial], ['Final', final], ['Máximo', maximum], ['Mínimo', minimum], ['Variación', final - initial]].map(([label, amount]) =>
        <div key={label}><dt>{label}</dt><dd className={label === 'Variación' ? financialClass(amount) : undefined}>{usd(amount, label === 'Variación' ? 'exceptZero' : 'auto')}</dd></div>)}
    </dl>
  </div>
}

export function Dashboard({ today, model, settings, rate, records, totals, navigate, open, startNow }) {
  const [period, setPeriod] = useState('30')
  const window = financeWindow(today, period, model.events)
  const profit = window.all ? model.profit : profitBetween(model.events, window.start, window.end)
  const tournaments = records.filter(({ kind, payload }) => kind === 'tournament' && payload.day < window.end && (window.all || payload.day >= window.start))
    .map(({ payload }) => payload)
  const stats = tournamentStats(tournaments)
  const { itm } = summarizeTournamentResults(tournaments)
  const activities = records.filter(({ kind }) => kind === 'activity')
  const todayItems = activities.filter(({ payload }) => isScheduled(payload, today))
  const latestCheckin = records.find(({ kind, payload }) => kind === 'checkin' && payload.day === today)
  const activityNext = Array.from({ length: 7 }, (_, i) => addDays(today, i + 1))
    .map((day) => ({ day, record: activities.find(({ payload }) => isScheduled(payload, day)) }))
    .find(({ record }) => record)
  const rateLabel = model.balance != null && rate
    ? new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(model.balance * rate.mxn / 100)
    : null
  const widgets = settings.widgets ?? ['bankroll', 'performance', 'time', 'today', 'readiness']
  const pendingTournaments = records.filter(({ kind, payload }) => kind === 'tournament' && tournamentState(payload) === 'pending').length
  const pendingHands = records.filter(({ kind, payload }) => kind === 'hand' && !payload.reviewed).length
  const cards = {
    bankroll: <Card className="balance-card" title="Bankroll" icon="wallet"
      action={<button className="text-button" onClick={() => navigate('bankroll')}>Ver detalle <Icon name="arrow" size={15} /></button>}>
      <div className="balance">{model.balance == null ? '—' : usd(model.balance)} <small>USD</small></div>
      <p className="muted">{rateLabel ? '≈ ' + rateLabel + ' MXN · ' + rate.date :
        model.balance == null ? 'Saldo parcial o capital inicial por configurar' : 'Tipo de cambio pendiente'}</p>
      {settings.opening == null && <div className="button-row"><button className="primary" onClick={() => open('settings', { capitalOnly: true })}>Establecer capital inicial</button></div>}
      <div className="period-switch" aria-label="Periodo financiero">
        {Object.entries(PERIODS).map(([key, label]) => <button key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>)}
      </div>
      {model.available && settings.opening != null && <Curve key={period} events={model.events} opening={settings.opening} window={window} mode="balance" />}
      <div className="balance-breakdown">
        <div><span>Ganancia neta · {PERIODS[period]}</span><strong className={financialClass(profit)}>{model.available ? usd(profit, 'exceptZero') : '—'}</strong></div>
        <button className="metric-link" onClick={() => navigate('sessions', 'pending')}><span>Torneos pendientes</span><strong>{pendingTournaments}</strong></button>
      </div>
    </Card>,
    performance: <Card title="Rendimiento de torneos" icon="chart" action={<button className="text-button" onClick={() => navigate('sessions', 'stats')}>Ver torneos</button>}>
      <p className="muted">{PERIODS[period]} · {stats.completed} cerrados de {tournaments.length} registrados</p>
      <div className="balance-breakdown">
        <div><span>ROI</span><strong>{pct(stats.roi)}</strong></div>
        <div><span>ABI</span><strong>{stats.abi == null ? '—' : usd(stats.abi)}</strong></div>
        <div><span>ITM ordinario</span><strong>{pct(itm)}</strong></div>
      </div>
      {!stats.completed && <Empty>Completa el resultado de un torneo para ver sus métricas.</Empty>}
    </Card>,
    time: <Card title="Tiempo esta semana" icon="time" action={<button className="text-button" onClick={() => navigate('mental', 'agenda')}>Ver semana <Icon name="arrow" size={15} /></button>}>
      <TimeRow label="Póker" actual={totals.poker.actual} reference={settings.limit} limit />
      <TimeRow label="Estudio" actual={totals.study.actual + totals.review.actual}
        reference={totals.study.planned + totals.review.planned} />
    </Card>,
    today: <Card title="Hoy" icon="sessions" action={<button className="text-button" onClick={() => open('activity')}>Añadir actividad</button>}>
      {todayItems.length ? <ul className="plain-list">{todayItems.map((record) =>
        <li key={record.id}><button className="record-button" onClick={() => open('activity', { existing: record })}><span><strong>{record.payload.title}</strong><span>{categoryLabel(categoryKey(record.payload))} · {minutesLabel(record.payload.planned)}</span></span></button></li>)}</ul>
        : <Empty>Sin actividades para hoy.</Empty>}
      {activityNext && <p className="subtle-line">Próxima · {dayLabel(activityNext.day)} · {activityNext.record.payload.title}</p>}
    </Card>,
    readiness: <Card title="Antes de jugar" icon="mental" action={<button className="text-button" onClick={() => open('checkin')}>Registrar estado</button>}>
      {latestCheckin ? <p className="muted">Registraste tu estado de hoy. Puedes revisarlo en Mental.</p> : <Empty>Tu estado de hoy está por registrar.</Empty>}
      <button className="text-button" onClick={() => navigate('lab', 'pending')}>{pendingHands} {pendingHands === 1 ? 'mano por revisar' : 'manos por revisar'}</button>
    </Card>,
  }
  return <>
    <PageHeading title="Inicio" subtitle={dayLabel(today)} />
    <div className="home-actions" aria-label="Accesos de Inicio">
      <button className="primary" onClick={() => open('tournament')}><Icon name="plus" size={18} />Nuevo torneo</button>
      <button onClick={startNow}><Icon name="time" size={18} />Iniciar sesión de juego</button>
      <button onClick={() => open('transaction', { type: 'deposit' })}><Icon name="wallet" size={18} />Depósito</button>
      <button onClick={() => open('hand')}><Icon name="lab" size={18} />Mano rápida</button>
    </div>
    {!widgets.includes('bankroll') && widgets.includes('performance') && <div className="period-switch" aria-label="Periodo financiero">
      {Object.entries(PERIODS).map(([key, label]) => <button key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>)}
    </div>}
    {widgets.length === 0 && <Card><button onClick={() => open('settings')}>Elegir tarjetas de Inicio</button></Card>}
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

export function Bankroll({ model, settings, records, open, rate, today }) {
  const [capital, setCapital] = useState('')
  const [actual, setActual] = useState('')
  const [mode, setMode] = useState('balance')
  const [reserve, setReserve] = useState('')
  const [reference, setReference] = useState('100')
  const [prices, setPrices] = useState({})
  const [customPrice, setCustomPrice] = useState('')
  const [customCount, setCustomCount] = useState('')
  const [period, setPeriod] = useState('30')
  const options = quickPrices(settings)
  const range = financeWindow(today, period, model.events)
  const totalFor = (type) => records.reduce((sum, { kind, payload }) => sum + (kind === 'transaction' && payload.type === type ? payload.amount : 0), 0)
  const tournamentMoney = records.reduce((totals, { kind, payload }) => {
    if (kind !== 'tournament') return totals
    totals.cost += tournamentTotals(payload).cost
    totals.reentries += (payload.reentries ?? 0) * payload.buyIn
    if (payload.completed) {
      totals.prizes += (payload.prize ?? 0) + (payload.otherPrizes ?? 0)
      totals.bounties += payload.bounty ?? 0
    }
    return totals
  }, { cost: 0, reentries: 0, prizes: 0, bounties: 0 })
  let difference = null
  let actualError = ''
  if (actual && model.balance != null) {
    try { difference = centsFrom(actual, { signed: true }) - model.balance }
    catch (failure) { actualError = failure.message }
  }
  const pendingExposure = records.reduce((sum, { kind, payload }) => sum + (kind === 'tournament' && !payload.completed ? tournamentTotals(payload).cost : 0), 0)
  const formatMxn = (amount) => new Intl.NumberFormat('es-MX', { currency: 'MXN', style: 'currency' }).format(amount * rate.mxn / 100)
  function changeCount(price, direction) {
    setPrices((old) => ({ ...old, [price]: Math.min(10000, Math.max(0, (Number(old[price]) || 0) + direction)) }))
  }
  const rows = records.filter(({ kind }) => kind === 'transaction')
  let scenario, amount, buyIns, error
  try {
    amount = capital ? centsFrom(capital) : model.balance
    const minimum = reserve ? centsFrom(reserve) : settings.reserve ?? 0
    buyIns = wholeNumber(reference, 1, 10000)
    const combination = options.map((price) => ({ price, count: wholeNumber(prices[price] || '0', 0, 10000) }))
    if (customCount) {
      const count = wholeNumber(customCount, 0, 10000)
      if (count) combination.push({ price: centsFrom(customPrice), count })
    }
    if (amount != null) scenario = exposure(amount, minimum, combination)
  } catch (failure) { error = failure.message }
  return <>
    <PageHeading title="Bankroll" subtitle="Capital, movimientos y exposición." />
    <div className="dashboard-grid">
      <Card title="Bankroll disponible" className="capital-panel full-width" icon="wallet" action={<button className="text-button" onClick={() => open('settings')}>Configurar</button>}>
        <div className="balance">{model.balance == null ? '—' : usd(model.balance)} <small>USD</small></div>
        {model.balance != null && rate && <p className="muted">{formatMxn(model.balance)} MXN · {rate.date}</p>}
        {settings.opening == null && <button className="primary" onClick={() => open('settings', { capitalOnly: true })}>Establecer capital inicial</button>}
        <div className="period-switch" aria-label="Gráfica financiera">
          <button aria-pressed={mode === 'balance'} onClick={() => setMode('balance')}>Evolución del bankroll</button>
          <button aria-pressed={mode === 'play'} onClick={() => setMode('play')}>Beneficio acumulado</button>
        </div>
        {mode === 'play' && <p className="muted">Resultados de juego confirmados. Excluye depósitos, retiros, bonificaciones y rakeback.</p>}
        <div className="period-switch" aria-label="Periodo financiero">
          {Object.entries(PERIODS).map(([key, label]) => <button key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>)}
        </div>
        {model.available && <Curve key={mode + period} events={model.events} opening={settings.opening} window={range} mode={mode} />}
        <div className="balance-breakdown money-ledger">
          {[['Capital inicial', settings.opening], ['Depósitos', totalFor('deposit')], ['Retiros', totalFor('withdrawal')], ['Exposición abierta', pendingExposure], ['Beneficio de juego', model.events.reduce((sum, event) => sum + event.play, 0)], ['Premios', tournamentMoney.prizes], ['Bounties', tournamentMoney.bounties], ['Costes totales de torneos', tournamentMoney.cost], ['Reentradas incluidas en el coste', tournamentMoney.reentries]].map(([label, amount]) =>
            <div key={label}><span>{label}</span><strong>{amount == null || !model.available ? '—' : usd(amount)}</strong></div>)}
        </div>
        <p className="muted">{settings.reserve > 0 ? usd(settings.reserve) + ' de reserva personal' : 'Sin reserva personal configurada'}</p>
        {model.balance != null && <p className="subtle-line">Disponible sobre la reserva · {usd(Math.max(0, model.balance - (settings.reserve ?? 0)))}</p>}
        {settings.moneyLimit != null && <p className="subtle-line">Límite personal por combinación · {usd(settings.moneyLimit)}</p>}
        <div className="button-row"><button onClick={() => open('transaction', { type: 'deposit' })}>Depósito</button>
          <button onClick={() => open('transaction', { type: 'withdrawal' })}>Retiro</button>
          <button onClick={() => open('transaction', { type: 'bonus' })}>Otros movimientos</button></div>
      </Card>
      <Card title="Conciliación de saldo" icon="wallet">
        <MoneyField label="Saldo real (USD)" min={undefined} value={actual} onChange={(event) => setActual(event.target.value)} disabled={model.balance == null} />
        {model.balance == null && <Empty>Establece el capital inicial para comparar saldos.</Empty>}
        {actualError && <p className="error" role="alert">{actualError}</p>}
        {difference != null && <p role="status"><strong className={financialClass(difference)}>{difference === 0 ? 'Los saldos coinciden' : 'Saldo real − saldo en Diego · ' + usd(difference, 'exceptZero')}</strong></p>}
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
        <div className="exposure-rows">{options.map((price) => <div key={price}>
          <span><strong>{usd(price)}</strong>{amount != null && <small>{Math.max(0, Math.floor(amount / price))} buy-ins equivalentes</small>}</span>
          <div className="entry-counter">
            <button type="button" aria-label={'Quitar entrada de ' + usd(price)} disabled={!Number(prices[price])} onClick={() => changeCount(price, -1)}>−</button>
            <TextField label={'Entradas de ' + usd(price)} type="number" inputMode="numeric" min="0" max="10000" placeholder="0" value={prices[price] ?? ''} onChange={(e) => setPrices({ ...prices, [price]: e.target.value })} />
            <button type="button" aria-label={'Añadir entrada de ' + usd(price)} disabled={Number(prices[price]) >= 10000} onClick={() => changeCount(price, 1)}>+</button>
          </div>
        </div>)}</div>
        <div className="form-grid">
          <MoneyField label="Otro buy-in (USD)" value={customPrice} onChange={(e) => setCustomPrice(e.target.value)} />
          <TextField label="Cantidad de ese buy-in" type="number" min="0" max="10000" value={customCount} onChange={(e) => setCustomCount(e.target.value)} />
        </div>
        {error && <p role="alert" className="error">{error}</p>}
        {scenario && settings.moneyLimit != null && scenario.cost > settings.moneyLimit &&
          <p className="attention" role="status">La exposición supera tu límite personal por {usd(scenario.cost - settings.moneyLimit)}.</p>}
        {scenario && amount > 0 && <p className="subtle-line">Referencias hipotéticas, sin garantía de seguridad · {[50, 100, 150].map((count) => count + ' entradas a ' + usd(Math.floor(amount / count))).join(' · ')}</p>}
        {scenario && <div className="balance-breakdown planner-results">
          <div><span>Coste total</span><strong>{usd(scenario.cost)}</strong></div>
          <div><span>ABI del escenario</span><strong>{scenario.average == null ? '—' : usd(scenario.average)}</strong></div>
          <div><span>Exposición</span><strong>{scenario.fraction == null ? '—' : (scenario.fraction * 100).toFixed(1) + '%'}</strong></div>
          <div><span>Saldo si pierdes todo</span><strong className={financialClass(scenario.remaining)}>{usd(scenario.remaining)}</strong></div>
          <div><span>Saldo sobre la reserva</span><strong>{usd(scenario.aboveReserve)}</strong></div>
          <div><span>{buyIns} buy-ins de referencia</span><strong>{amount > 0 ? usd(Math.floor(amount / buyIns)) + ' por entrada' : '—'}</strong></div>
        </div>}
      </Card>
    </div>
  </>
}
