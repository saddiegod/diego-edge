import { useMemo, useState } from 'react'
import { dayLabel } from '../domain/dates.js'
import { financeWindow, financialClass, usd } from '../domain/finance.js'
import { gameLabel, GAMES, tournamentHeading } from '../domain/tournaments.js'
import { POSITION_BANDS, TOP_LIMITS, tournamentDay, tournamentPerformance, tournamentReport } from '../domain/tournamentPerformance.js'
import { Card, Empty, Field } from './ui.jsx'

const periods = [['today', 'Hoy'], ['7', '7 días'], ['30', '30 días'], ['90', '90 días'], ['year', 'Año'], ['all', 'Todo']]
const categories = [['game', 'Modalidad'], ['format', 'Formato'], ['speed', 'Velocidad'], ['platform', 'Plataforma']]
const money = (value) => value == null ? '—' : usd(value)
const signed = (value) => value == null ? '—' : usd(value, 'exceptZero')
const percent = (value) => value == null ? '—' : (value * 100).toFixed(1) + '%'
const number = (value) => value == null ? '—' : new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 }).format(value)

function Metrics({ cells }) {
  return <dl className="tournament-metrics">{cells.map(([label, value, sample, tone]) => <div key={label}>
    <dt>{label}</dt><dd className={tone}>{value}</dd>{sample && <small>{sample}</small>}
  </div>)}</dl>
}

function Curve({ series, view, open }) {
  const [picked, setPicked] = useState(null)
  const [zoom, setZoom] = useState(false)
  const source = view === 'daily' ? series.daily : series.points
  const nodes = zoom ? source.slice(-101) : source
  const index = Math.max(0, Math.min(picked ?? nodes.length - 1, nodes.length - 1))
  const point = nodes[index]
  const low = nodes.reduce((value, { amount }) => Math.min(value, amount), 0)
  const high = nodes.reduce((value, { amount }) => Math.max(value, amount), 0)
  const min = high === low ? -100 : low
  const max = high === low ? 100 : high
  const x = (i) => 8 + i * 584 / Math.max(1, nodes.length - 1)
  const y = (value) => 107 - (value - min) * 96 / (max - min)
  const path = nodes.map(({ amount }, i) => (i ? 'L' : 'M') + x(i).toFixed(2) + ',' + y(amount).toFixed(2)).join(' ')
  const selectedLabel = point.n === 0 ? 'Inicio' : view === 'daily' ? (point.day ? dayLabel(point.day) : 'Sin fecha') : 'Torneo ' + number(point.n)
  const axisLabel = (node) => view === 'daily' && node.n > 0 ? (node.day ? node.day.slice(8) + '/' + node.day.slice(5, 7) : 'Sin fecha') : number(node.n)
  const ticks = [...new Set([0, Math.floor((nodes.length - 1) / 2), nodes.length - 1])]
  const center = Math.min(max, -min) > (max - min) * .2 ? 0 : Math.round((min + max) / 2)
  const gridValues = [...new Set([max, center, min])]
  const record = point.record
  const item = record?.payload
  const time = point.day ? dayLabel(point.day) + (point.time ? ' · ' + point.time : '') : 'Fecha sin registrar'

  function select(event) {
    const bounds = event.currentTarget.getBoundingClientRect()
    if (!bounds.width) return
    const fraction = (600 * (event.clientX - bounds.left) / bounds.width - 8) / 584
    setPicked(Math.min(nodes.length - 1, Math.max(0, Math.round(fraction * (nodes.length - 1)))))
  }

  if (source.length < 2) return <Empty>Todavía no hay torneos cerrados para estos filtros.</Empty>
  return <figure className="curve tournament-curve">
    <div className="chart-value" data-testid="tournament-selection">
      <strong className={financialClass(point.amount)}>{signed(point.amount)}</strong>
      <span>{selectedLabel}{item && ' · ' + tournamentHeading(item) + ' · ' + time}</span>
      {point.n > 0 && <span>{item ? item.format + ' · ' + signed(point.net) : point.count + ' torneos · ' + signed(point.net)}</span>}
    </div>
    <div className="finance-plot">
      <div className="tournament-axis" aria-hidden="true">{gridValues.map((value) =>
        <span key={value} style={{ top: (y(value) / 116 * 100) + '%' }}>{money(value)}</span>)}</div>
      <svg viewBox="0 0 600 116" preserveAspectRatio="none" role="img"
        aria-label={view === 'daily' ? 'Beneficio acumulado por día' : 'Beneficio acumulado por torneo'}
        data-points={nodes.length} onPointerDown={select}
        onPointerMove={(event) => { if (event.pointerType === 'mouse') select(event) }}>
        {gridValues.map((value) => <line key={value} x1="0" x2="600" y1={y(value)} y2={y(value)} className="tournament-gridline" vectorEffect="non-scaling-stroke" />)}
        <line x1="0" x2="600" y1={y(0)} y2={y(0)} className="tournament-zero" vectorEffect="non-scaling-stroke" />
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {nodes.length <= 40 && nodes.map(({ amount, n }, i) => <ellipse key={n} cx={x(i)} cy={y(amount)} rx="2.6" ry="2.15" />)}
        <line x1={x(index)} x2={x(index)} y1="4" y2="112" stroke="var(--muted)" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
        <ellipse cx={x(index)} cy={y(point.amount)} rx="4" ry="3.4" />
      </svg>
      <figcaption>{ticks.map((tick) => <span key={tick}>{axisLabel(nodes[tick])}</span>)}</figcaption>
    </div>
    <div className="performance-explore">
      <Field label={view === 'daily' ? 'Explorar días' : 'Explorar torneos'}>
        <input type="range" min="0" max={nodes.length - 1} value={index} aria-valuetext={selectedLabel + ', ' + signed(point.amount)}
          onChange={(event) => setPicked(Number(event.target.value))} />
      </Field>
      {source.length > 101 && <button aria-pressed={zoom} onClick={() => { setZoom(!zoom); setPicked(null) }}>{zoom ? 'Ver serie completa' : 'Acercar a los últimos 100'}</button>}
      {record && <button onClick={() => open('tournament', { existing: record, finishing: true })}>Abrir resultado</button>}
    </div>
  </figure>
}

export function TournamentPerformance({ records, origins, today, open, compact = false, action, renderDetails }) {
  const [period, setPeriod] = useState('all')
  const [view, setView] = useState('tournaments')
  const [filters, setFilters] = useState({})
  const list = useMemo(() => records.filter(({ kind, payload }) => kind === 'tournament' && !payload.voided)
    .map((record) => ({ ...record, day: tournamentDay(record.payload) })), [records])
  const range = financeWindow(today, period, list)
  const comparable = list.filter((record) => (record.day ? record.day >= range.start && record.day < range.end : range.all)
    && categories.every(([key]) => key === 'game' || !filters[key] || record.payload[key] === filters[key])
    && (!filters.from || record.day >= filters.from) && (!filters.through || (record.day && record.day <= filters.through))
    && (!filters.session || record.payload.sessionId === filters.session)
    && (!filters.buyIn || Number(record.payload.buyIn) === Number(filters.buyIn))
    && (!filters.field || (record.payload.fieldSize && record.payload.fieldSize <= Number(filters.field))))
  const filtered = comparable.filter(({ payload }) => !filters.game || payload.game === filters.game)
  const series = tournamentPerformance(filtered, origins)
  const report = tournamentReport(filtered.map(({ payload }) => payload))
  const compare = new Map(GAMES.map(([key]) => [key, []]))
  for (const { payload } of comparable) {
    const key = payload.game
    if (!compare.has(key)) compare.set(key, [])
    compare.get(key).push(payload)
  }
  const change = (key, value) => setFilters((old) => ({ ...old, [key]: value }))
  const graphKey = JSON.stringify([period, view, filters])
  return <Card title="Rendimiento de torneos" icon="chart" className={compact ? "performance-card compact-performance" : "performance-card"} action={action}>
    <div className="performance-controls">
      <div className="period-switch" role="group" aria-label="Vista de rendimiento">
        <button aria-pressed={view === 'tournaments'} onClick={() => setView('tournaments')}>Por torneo</button>
        <button aria-pressed={view === 'daily'} onClick={() => setView('daily')}>Por día</button>
      </div>
      <div className="period-switch" role="group" aria-label="Periodo de rendimiento">{periods.map(([key, label]) =>
        <button key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>)}</div>
    </div>
    <Metrics cells={[
      ['Beneficio neto', signed(report.completed ? report.profit : null), null, financialClass(report.profit)],
      ['Cerrados', number(report.completed)], ['Pendientes', number(report.pending)], ['ROI', percent(report.roi)],
      ['Buy-in medio', money(report.abi)], ['ITM ordinario', percent(report.itm), report.countITM + ' con premio ordinario registrado'],
    ]} />
    <Curve key={graphKey} {...{ series, view, open }} />
    {view === 'tournaments' && series.methods.size > 0 && <p className="muted">
      {series.methods.has('registered') && 'Algunos torneos del mismo día siguen el orden de registro. '}
      {series.methods.has('technical') && 'Donde el orden es desconocido se usa el identificador estable. '}
      {series.methods.has('manual') && 'Se respetan las posiciones de secuencia corregidas. '}
      {series.methods.has('undated') && 'Los torneos sin fecha se ubican al final. '}
      La secuencia puede diferir del orden de finalización.
    </p>}
    <div className="performance-filters">{categories.map(([key, label]) => <Field key={key} label={label}>
      <select value={filters[key] ?? ''} onChange={(event) => change(key, event.target.value)}>
        <option value="">Todas</option>{[...new Set(list.map(({ payload }) => payload[key]).filter(Boolean))].sort().map((value) =>
          <option key={value} value={value}>{key === 'game' ? gameLabel(value) : value}</option>)}
      </select>
    </Field>)}</div>
    {!compact && <details className="disclosure"><summary>Más filtros</summary>
      <div className="performance-filters">
        <Field label="Desde"><input type="date" value={filters.from ?? ''} onChange={(e) => change('from', e.target.value)} /></Field>
        <Field label="Hasta"><input type="date" value={filters.through ?? ''} onChange={(e) => change('through', e.target.value)} /></Field>
        <Field label="Buy-in (USD)"><select value={filters.buyIn ?? ''} onChange={(e) => change('buyIn', e.target.value)}>
          <option value="">Todos</option>{[...new Set(list.map(({ payload }) => Number(payload.buyIn)))].sort((a, b) => a - b).map((value) => <option key={value} value={value}>{money(value)}</option>)}
        </select></Field>
        <Field label="Participantes como máximo"><input type="number" min="1" value={filters.field ?? ''} onChange={(e) => change('field', e.target.value)} /></Field>
        <Field label="Sesión"><select value={filters.session ?? ''} onChange={(e) => change('session', e.target.value)}>
          <option value="">Todas</option>{[...new Map(list.filter(({ payload }) => payload.sessionId).map(({ payload }) => [payload.sessionId, payload.day]))].map(([id, day]) => <option key={id} value={id}>{day} · {id.slice(0, 6)}</option>)}
        </select></Field>
      </div>
    </details>}
    {!compact && <>
      <Metrics cells={[
        ['Entradas totales', number(report.totalEntries)], ['Reentradas', number(report.reentries)], ['Inversión cerrada', money(report.invested)],
        ['Premios brutos', money(report.awards)], ['Bounties', money(report.bounties)], ['Mayor premio bruto', money(report.maxPrize)],
        ['Mejor resultado neto', signed(report.best)], ['Peor resultado neto', signed(report.worst)],
        ['Buy-in máximo', money(report.maximum)], ['Buy-in mínimo', money(report.minimum)],
        ['Con cualquier premio', percent(report.paidShare), report.completed + ' cerrados'],
        ['Torneos rentables', percent(report.profitable), report.completed + ' cerrados'],
        ['Drawdown máximo', money(report.completed ? series.drawdown : null), 'Secuencia por torneo'],
      ]} />
      <PositionReport report={report} />
    </>}
    <section aria-label="Comparación por modalidad" className="game-comparison">
      <h3>Comparación por modalidad</h3>
      {compact ? <div className="game-compact">{[...compare].map(([game, rows]) => {
        const stats = tournamentReport(rows)
        return <button key={game} aria-pressed={filters.game === game} onClick={() => change('game', filters.game === game ? '' : game)}>
          <strong>{gameLabel(game)}</strong><small>{stats.completed} cerrados</small><span className={financialClass(stats.profit)}>{stats.completed ? signed(stats.profit) : '—'}</span>
        </button>
      })}</div> : <GameTable compare={compare} onSelect={(game) => change('game', filters.game === game ? '' : game)} />}
    </section>
    {renderDetails?.(filtered, range, filters)}
  </Card>
}

function PositionReport({ report }) {
  return <section className="position-report" aria-label="Estadísticas de posiciones">
    <h3>Posiciones</h3>
    <Metrics cells={[
      ['Posición promedio', number(report.meanPlace), report.countPlace + ' con posición'],
      ['Posición mediana', number(report.medianPlace), report.countPlace + ' con posición'],
      ['Mejor posición', number(report.bestPlace), report.countPlace + ' con posición'],
      ['Participantes promedio', number(report.meanField), report.countField + ' con field'],
      ['Posición relativa promedio', percent(report.meanRelative), report.countRelative + ' con posición y field'],
      ['Rivales superados promedio', percent(report.meanRivals), report.countRivals + ' con al menos dos participantes'],
      ['Victorias', report.wins + ' · ' + percent(report.winShare), report.countPlace + ' con posición'],
      ['Mesas finales', report.finalTables + ' · ' + percent(report.tableShare), report.knownTable + ' con mesa final confirmada o descartada'],
      ...TOP_LIMITS.map((limit, i) => ['Frecuencia top ' + limit + '%', percent(report.countRelative ? report.top[i] / report.countRelative : null),
        report.top[i] + '/' + report.countRelative + ' con posición y field']),
    ]} />
    <p className="muted">Field registrado · {report.fieldSources.players} de jugadores únicos, {report.fieldSources.entries} de entradas y {report.fieldSources.unknown} sin especificar.
      Las mesas finales se cuentan solo cuando se registraron explícitamente.</p>
    <h3>Distribución de posiciones</h3>
    <div className="distribution" aria-label="Distribución de posiciones">{POSITION_BANDS.map((label, i) => <div key={label}>
      <span>{label}</span><meter min="0" max={report.countRelative || 1} value={report.bands[i]} aria-label={label} />
      <strong>{report.bands[i]} · {percent(report.countRelative ? report.bands[i] / report.countRelative : null)}</strong>
    </div>)}</div>
  </section>
}

function GameTable({ compare, onSelect }) {
  return <div className="game-table-scroll" tabIndex={0} role="region" aria-label="Tabla de modalidades con desplazamiento horizontal">
    <table className="game-table"><thead><tr>{['Modalidad', 'Cerrados', 'Entradas', 'Inversión', 'Premios', 'Beneficio', 'ROI', 'ABI', 'ITM',
      'Posición relativa', 'Rivales superados', 'Mesas finales', 'Victorias'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{[...compare].map(([game, rows]) => {
        const stats = tournamentReport(rows)
        return <tr key={game}><th scope="row"><button className="text-button" onClick={() => onSelect(game)}>{gameLabel(game)}</button></th>
          {[stats.completed, stats.entries, money(stats.invested), money(stats.awards), signed(stats.completed ? stats.profit : null),
            percent(stats.roi), money(stats.abi), percent(stats.itm), percent(stats.meanRelative), percent(stats.meanRivals),
            stats.finalTables + '/' + stats.knownTable, stats.wins].map((entry, i) => <td key={i}>{entry}</td>)}
        </tr>
      })}</tbody>
    </table>
  </div>
}
