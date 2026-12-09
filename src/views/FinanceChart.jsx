import { useState } from 'react'
import { dateTimeAt, dayLabel, validDay } from '../domain/dates.js'
import { financialClass, TRANSACTIONS, usd } from '../domain/finance.js'
import { Empty } from './ui.jsx'

const titles = {
  ...TRANSACTIONS, tournamentOpen: 'Entrada de torneo pendiente', tournamentClosed: 'Resultado de torneo',
  sessionCash: 'Resultado de sesión cash', legacyCash: 'Cash histórico', legacyTournament: 'Torneo histórico',
}

const pointDate = ({ day, time, daily, uncertain }) => day
  ? dayLabel(day) + (time ? ' · ' + time : daily || uncertain ? ' · cierre del día' : ' · sin hora') : 'Fecha efectiva desconocida'
function markerType(point) {
  const deposits = point.operations.some(({ type }) => type === 'deposit')
  const withdrawals = point.operations.some(({ type }) => type === 'withdrawal')
  return deposits && withdrawals ? 'both' : deposits ? 'deposit' : withdrawals ? 'withdrawal' : 'default'
}

export function FinanceChart({ series, mode, resolution, open }) {
  const [picked, setPicked] = useState(null)
  if (!series) return <Empty>Establece tu capital inicial para ver la evolución del bankroll.</Empty>
  const { points, initial, final, minimum, maximum, undated, afterPeriod, ambiguousDays } = series
  const nodes = points.length > 1 ? [{ amount: initial, operations: [] }, ...points] : points
  const index = Math.min(picked ?? nodes.length - 1, nodes.length - 1)
  const selected = nodes[index]
  const low = minimum === maximum ? minimum - 100 : minimum
  const high = minimum === maximum ? maximum + 100 : maximum
  const x = (i) => nodes.length === 1 ? 300 : 8 + i * 584 / (nodes.length - 1)
  const y = (amount) => 106 - (amount - low) * 96 / (high - low)
  const path = nodes.map(({ amount }, i) => (i ? 'L ' : 'M ') + x(i) + ' ' + y(amount)).join(' ')
  const label = { balance: 'Evolución del bankroll', play: 'Beneficio acumulado de juego', profit: 'Resultado financiero acumulado' }[mode]
  const ticks = [...new Set([0, Math.floor((nodes.length - 1) / 2), nodes.length - 1])]
  const sameDay = points[0]?.day === points.at(-1)?.day
  const tickLabel = ({ day, time }) => {
    if (!day) return 'Inicio'
    const date = day.slice(8) + '/' + day.slice(5, 7)
    return time ? sameDay ? time : date + ' · ' + time : date
  }

  function pick(event) {
    if (nodes.length < 2) return
    const bounds = event.currentTarget.getBoundingClientRect()
    if (!bounds.width) return
    const position = 600 * (event.clientX - bounds.left) / bounds.width
    setPicked(Math.max(0, Math.min(nodes.length - 1, Math.round((position - 8) * (nodes.length - 1) / 584))))
  }

  return <div className="finance-series">
    {undated > 0 && <p className="muted" role="status">Historial parcial · {undated} {undated === 1 ? 'registro sin fecha efectiva' : 'registros sin fecha efectiva'} fuera de la gráfica.</p>}
    {afterPeriod > 0 && <p className="muted">{afterPeriod} {afterPeriod === 1 ? 'operación posterior' : 'operaciones posteriores'} al periodo fuera del saldo graficado.</p>}
    {ambiguousDays > 0 && <p className="muted">Hay días agrupados por falta de hora. Se conoce su cierre, pero el orden de sus operaciones es incierto.</p>}
    {selected ? <figure className="curve">
      <div className="chart-value" data-testid="finance-selection">
        <strong>{usd(selected.amount)}</strong>
        <span>{selected.operations.length ? pointDate(selected) : 'Saldo al inicio del periodo'}</span>
        {selected.operations.length > 0 && <span>{selected.operations.length === 1 ? titles[selected.operations[0].type]
          : selected.uncertain ? selected.operations.length + ' operaciones · orden desconocido' : selected.operations.length + ' operaciones'} · {usd(selected.change, 'exceptZero')}</span>}
      </div>
      <div className="finance-plot">
        <div className="finance-axis" aria-hidden="true">{[high, Math.round((low + high) / 2), low].map((amount, i) => <span key={i}>{usd(amount)}</span>)}</div>
        <svg viewBox="0 0 600 116" preserveAspectRatio="none" role="img" aria-label={label}
          onPointerDown={pick} onPointerMove={(event) => { if (event.pointerType === 'mouse') pick(event) }}>
          {[10, 58, 106].map((line) => <line key={line} x1="0" x2="600" y1={line} y2={line} stroke="var(--line)" vectorEffect="non-scaling-stroke" />)}
          {nodes.length > 1 && <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
          <line x1={x(index)} x2={x(index)} y1="5" y2="111" stroke="var(--muted)" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
          {nodes.map((point, i) => <ellipse key={i} data-point={point.amount} data-movement={markerType(point)}
            cx={x(i)} cy={y(point.amount)} rx={i === index ? 4 : 2.7} ry={i === index ? 3.5 : 2.3} />)}
        </svg>
        <figcaption>{ticks.map((i) => <span key={i}>{tickLabel(nodes[i])}</span>)}</figcaption>
      </div>
      {mode === 'balance' && points.some((point) => markerType(point) !== 'default') && <p className="finance-legend">
        <span className="positive">● Depósito</span><span className="negative">● Retiro</span>
        {points.some((point) => markerType(point) === 'both') && <span>◉ Depósito y retiro agrupados</span>}
      </p>}
      {nodes.length > 1 && <input className="chart-scrubber" type="range" min="0" max={nodes.length - 1} value={index}
        aria-label="Explorar puntos de la gráfica" aria-valuetext={(selected.day ? pointDate(selected) : 'Inicio') + ', ' + usd(selected.amount)}
        onChange={(event) => setPicked(Number(event.target.value))} />}
      {open && selected.operations.length > 0 && <details className="disclosure chart-operation">
        <summary>Consultar {selected.operations.length === 1 ? 'operación' : 'operaciones'} del punto</summary>
        <OperationList operations={selected.operations} open={open} />
      </details>}
    </figure> : <Empty>{resolution === 'tournaments' ? 'Sin resultados de torneos fechados en este periodo.' : 'Sin operaciones con fecha en este periodo.'}</Empty>}
    <dl className="series-summary">
      {[['Inicial', initial], ['Final', final], ['Máximo', maximum], ['Mínimo', minimum], ['Variación', final - initial]].map(([name, amount]) =>
        <div key={name}><dt>{name}</dt><dd className={name === 'Variación' ? financialClass(amount) : undefined}>{usd(amount, name === 'Variación' ? 'exceptZero' : 'auto')}</dd></div>)}
    </dl>
  </div>
}

function OperationList({ operations, open }) {
  return <ul className="plain-list operation-list">{operations.map((operation) => {
    const { id, type, record, balance, registeredAt, title, cost, prize, bounty } = operation
    const instant = Date.parse(registeredAt ?? '')
    return <li key={id}>
      <div className="finance-row">
        <strong>{title ?? titles[type]}</strong>
        <strong className={financialClass(balance)}>{usd(balance, 'exceptZero')}</strong>
      </div>
      {title && <small>{titles[type]}</small>}
      {cost != null && <small>Coste {usd(cost)}{prize != null && ' · Premios ' + usd(prize) + ' · Bounties ' + usd(bounty)}</small>}
      <small>{Number.isFinite(instant) ? 'Registro en Diego · ' + dateTimeAt(instant).replace('T', ' ') + ' CDMX' : 'Fecha de registro desconocida'}</small>
      {record && <button className="text-button" onClick={() => open(record.kind, { existing: record })}>Abrir registro</button>}
    </li>
  })}</ul>
}

const filters = {
  all: ['Todo', () => true], deposit: ['Depósitos', ({ type }) => type === 'deposit'],
  withdrawal: ['Retiros', ({ type }) => type === 'withdrawal'],
  prizes: ['Premios', ({ prize, bounty }) => (prize ?? 0) + (bounty ?? 0) > 0],
  costs: ['Costes', ({ cost }) => cost > 0],
  rewards: ['Bonificaciones y rakeback', ({ type }) => type === 'bonus' || type === 'rakeback'],
}

export function FinanceHistory({ series, events, open }) {
  const [filter, setFilter] = useState('all')
  const [limit, setLimit] = useState(12)
  const matches = filters[filter][1]
  const groups = [...(series?.history ?? [])].reverse().filter(({ operations }) => operations.some(matches))
  const unknown = events.filter((operation) => !validDay(operation.day) && matches(operation))
  return <>
    <div className="period-switch" aria-label="Filtrar operaciones">{Object.entries(filters).map(([key, [label]]) =>
      <button key={key} aria-pressed={key === filter} onClick={() => { setFilter(key); setLimit(12) }}>{label}</button>)}</div>
    {!groups.length && !unknown.length && <Empty>Sin operaciones para este filtro y periodo.</Empty>}
    {groups.slice(0, limit).map((point) => <details className="disclosure" key={point.day + (point.time ?? '')}>
      <summary>{pointDate(point)} · {point.operations.length === 1 ? titles[point.operations[0].type] : point.operations.length + ' operaciones'}
        {point.amount != null && ' · Saldo ' + usd(point.amount)}</summary>
      <OperationList operations={point.operations.filter(matches)} open={open} />
    </details>)}
    {groups.length > limit && <button onClick={() => setLimit(limit + 12)}>Mostrar más</button>}
    {unknown.length > 0 && <details className="disclosure"><summary>{unknown.length} sin fecha efectiva</summary>
      <OperationList operations={unknown} open={open} />
    </details>}
  </>
}
