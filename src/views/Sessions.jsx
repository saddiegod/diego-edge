import { orderedTemplates, tournamentState } from '../domain/tournaments.js'
import { useEffect, useState } from 'react'
import { addDays, dateTimeAt, dayLabel, mergedTime, minutesLabel, validDay } from '../domain/dates.js'
import { coveredProfit, dollarsInput, financialClass, legacyDay, placementShare, summarizeTournamentResults, tournamentStats, tournamentTotals, usd } from '../domain/finance.js'
import { Card, Empty, Field, Icon, PageHeading } from './ui.jsx'

const percent = (number) => number == null ? '—' : (number * 100).toFixed(1) + '%'
function clockLabel(value) {
  const seconds = Math.floor(Math.max(0, value) / 1000)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, '0')).join(':')
}

function Timer({ timer, open, paused }) {
  const { state, error, ready, update } = timer
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!state?.runningSince) return
    const interval = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(interval)
  }, [state?.runningSince])

  function pause() {
    const end = Date.now()
    const intervals = [...state.intervals, [state.runningSince, end]]
    void update({ ...state, intervals, runningSince: null })
  }

  function start() {
    const instant = Date.now()
    setNow(instant)
    void update({ startedAt: state?.startedAt ?? instant, intervals: state?.intervals ?? [],
      runningSince: instant, endedAt: null, sessionId: state?.sessionId ?? crypto.randomUUID() })
  }

  async function finish() {
    const end = state.endedAt ?? Date.now()
    const intervals = state.runningSince ? [...state.intervals, [state.runningSince, end]] : state.intervals
    const next = { ...state, intervals, endedAt: end, runningSince: null }
    const savedDraft = await update(next)
    if (!savedDraft) return
    const breakMinutes = Math.floor(Math.max(0, end - state.startedAt - mergedTime(intervals)) / 60000)
    open('session', { prefill: { ...next, breakMinutes, fromTimer: true }, timer: true })
  }

  const elapsed = mergedTime(state?.intervals ?? []) + (state?.runningSince ? Math.max(0, now - state.runningSince) : 0)

  return <Card title="Cronómetro" icon="time">
    <div className="timer-display" aria-label="Tiempo activo">{clockLabel(elapsed)}</div>
    <div className="button-row">
      {!state?.endedAt && (state?.runningSince ? <button onClick={pause}>Pausar</button> :
        <button className="primary" disabled={!ready || paused} onClick={start}>{state ? 'Reanudar' : 'Iniciar'}</button>)}
      {state && <button onClick={finish}>{state.endedAt ? 'Abrir sesión pendiente' : 'Finalizar y registrar'}</button>}
    </div>
    {paused && <p className="attention">Pausa voluntaria activa. Puedes registrar sesiones anteriores.</p>}
    <p className="subtle-line">El cronómetro conserva su estado en este dispositivo.</p>
    {error && <p className="error" role="alert">{error}</p>}
  </Card>
}

function TournamentCalendar({ month, update, data }) {
  const first = month + '-01'
  const days = []
  for (let day = first; day.startsWith(month); day = addDays(day, 1)) days.push(day)
  const summary = days.filter((day) => data.has(day)).reduce((sum, day) => sum + data.get(day).profit, 0)
  return <details className="disclosure">
    <summary>Calendario de resultados</summary>
    <Field label="Mes"><input type="month" value={month} pattern="[0-9]{4}-(0[1-9]|1[0-2])" placeholder="AAAA-MM"
      onChange={(event) => { const next = event.target.value; if (validDay(next + '-01')) update(next) }} /></Field>
    <p className="subtle-line">Resultado del mes filtrado · {usd(summary, 'exceptZero')}</p>
    <div className="result-calendar">
      {days.map((day) => <div key={day}>
        <strong>{dayLabel(day)}</strong>
        <span className={financialClass(data.get(day)?.profit ?? 0)}>{data.has(day) ? usd(data.get(day).profit, 'exceptZero') : '—'}</span>
      </div>)}
    </div>
  </details>
}

function TournamentList({ tournaments, templates, sessions, historicCount, today, selectedSession, open, mode }) {
  const [platform, setPlatform] = useState('')
  const [modus, setModus] = useState('')
  const [format, setFormat] = useState('')
  const [speed, setSpeed] = useState('')
  const [sessionId, setSessionId] = useState(selectedSession ?? '')
  const [from, setFrom] = useState('')
  const [through, setThrough] = useState('')
  const [buyIn, setBuyIn] = useState('')
  const [maxField, setMaxField] = useState('')
  const [status, setStatus] = useState('active')
  const [month, setMonth] = useState(today.slice(0, 7))
  const states = [
    ['Plataforma', 'platform', platform, setPlatform], ['Modalidad', 'game', modus, setModus],
    ['Formato', 'format', format, setFormat], ['Velocidad', 'speed', speed, setSpeed],
  ]
  const matches = tournaments.filter(({ payload }) => (mode === 'stats' ||
    (status === 'all' || (status === 'active' ? tournamentState(payload) !== 'archived' : tournamentState(payload) === status))) && (!platform || payload.platform === platform) &&
    (!modus || payload.game === modus) && (!format || payload.format === format) && (!speed || payload.speed === speed) &&
    (!sessionId || payload.sessionId === sessionId) && (!from || payload.day >= from) && (!through || payload.day <= through) &&
    (!buyIn || payload.buyIn === Number(buyIn)) && (!maxField || (payload.fieldSize != null && payload.fieldSize <= Number(maxField))))
  const selected = matches.map(({ payload }) => payload)
  const stats = tournamentStats(selected)
  const bounties = selected.reduce((sum, row) => sum + (row.completed ? row.bounty ?? 0 : 0), 0)
  const reentries = selected.reduce((sum, row) => sum + (row.reentries ?? 0), 0)
  const relative = selected.map((row) => placementShare(row.place, row.fieldSize)).filter((share) => share != null)
  const sessionIds = new Set(matches.map(({ payload }) => payload.sessionId).filter(Boolean))
  const customFilters = platform || modus || format || speed || buyIn || maxField || sessionId
  const matchingSessions = sessions.filter(({ id, payload }) => (!customFilters || sessionIds.has(id)) &&
    (!from || payload.day >= from) && (!through || payload.day <= through))
  const hours = mergedTime(matchingSessions.filter(({ payload }) => payload.endedAt).flatMap(({ payload }) => payload.intervals ?? [])) / 3600000
  const hourly = customFilters ? null : coveredProfit(matchingSessions, matches).perHour
  const detailed = summarizeTournamentResults(selected)
  const finalTables = selected.filter((row) => row.completed && row.finalTable === true).length
  const knownTables = selected.filter((row) => row.completed && row.finalTable != null).length
  return <Card title="Torneos" icon="chart" action={<button className="text-button" onClick={() => open('tournament')}>Registrar torneo</button>}>
    <details className="disclosure"><summary>Filtros y plantillas</summary>
      {mode !== 'stats' && <Field label="Estado"><select value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="active">Activos</option><option value="pending">Pendientes</option><option value="completed">Completados</option>
        <option value="archived">Archivados</option><option value="all">Todos</option>
      </select></Field>}
      <div className="form-grid">
        {states.map(([label, key, selected, setSelected]) => <Field label={label} key={key}>
          <select value={selected} onChange={(event) => setSelected(event.target.value)}>
            <option value="">Todos</option>
            {[...new Set(tournaments.map(({ payload }) => payload[key]).filter(Boolean))].sort().map((value) => <option key={value}>{value}</option>)}
          </select>
        </Field>)}
        <Field label="Buy-in (USD)"><select value={buyIn} onChange={(event) => setBuyIn(event.target.value)}>
          <option value="">Todos</option>
          {[...new Set(tournaments.map(({ payload }) => payload.buyIn))].sort((a, b) => a - b).map((value) => <option value={value} key={value}>{dollarsInput(value)}</option>)}
        </select></Field>
        <Field label="Participantes como máximo"><input type="number" min="1" value={maxField} onChange={(e) => setMaxField(e.target.value)} /></Field>
        <Field label="Desde"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Hasta"><input type="date" value={through} onChange={(e) => setThrough(e.target.value)} /></Field>
        <Field label="Sesión"><select value={sessionId} onChange={(event) => setSessionId(event.target.value)}>
          <option value="">Todas</option>
          {[...new Map(tournaments.filter(({ payload }) => payload.sessionId).map(({ payload }) => [payload.sessionId, payload.day]))]
            .map(([id, day]) => <option key={id} value={id}>{day} · {id.slice(0, 6)}</option>)}
        </select></Field>
      </div>
      <div className="button-row">
        <button onClick={() => {
          setPlatform(''); setModus(''); setFormat(''); setSpeed(''); setSessionId(''); setFrom(''); setThrough(''); setBuyIn(''); setMaxField(''); setStatus('active')
        }}>Limpiar filtros</button>
        <button onClick={() => open('template')}>Nueva plantilla</button>
      </div>
      {templates.length > 0 && <ul className="plain-list">{orderedTemplates(templates, tournaments).map((record) =>
        <li key={record.id}><button className="text-button" onClick={() => open('template', { existing: record })}>Editar {record.payload.title}{record.payload.favorite && ' · favorita'}</button></li>)}</ul>}
    </details>
    {mode === 'stats' && <><div className="balance-breakdown small-stats">
      <div><span>ROI</span><strong>{percent(stats.roi)}</strong></div>
      <div><span>ABI</span><strong>{stats.abi == null ? '—' : usd(stats.abi)}</strong></div>
      <div><span>ITM ordinario</span><strong>{percent(detailed.itm)}</strong></div>
      <div><span>Resultado</span><strong className={financialClass(stats.profit)}>{stats.completed ? usd(stats.profit, 'exceptZero') : '—'}</strong></div>
      <div><span>Inversión</span><strong>{usd(stats.invested)}</strong></div>
      <div><span>Premios con bounties</span><strong>{usd(stats.awards)}</strong></div>
      <div><span>Bounties</span><strong>{usd(bounties)}</strong></div>
      <div><span>Posición relativa media</span><strong>{relative.length ? percent(relative.reduce((sum, share) => sum + share, 0) / relative.length) : '—'}</strong></div>
      <div><span>Horas de sesiones cerradas</span><strong>{minutesLabel(hours * 60)}</strong></div>
      <div><span>Beneficio por hora</span><strong>{hourly == null ? '—' : usd(hourly, 'exceptZero') + ' USD/h'}</strong></div>
    </div>
    <p className="subtle-line">{selected.length} torneos · {stats.completed} cerrados · {stats.entries} entradas cerradas · {reentries} reentradas registradas · {stats.pending} pendientes
      {stats.completed > 0 && ' · ' + stats.wins + ' victorias · ' + finalTables + ' mesas finales (' + knownTables + ' confirmaciones)'}</p>
    {historicCount > 0 && <p className="muted">{historicCount} registros históricos fuera de estas estadísticas. Consulta el historial en Sesiones.</p>}
    {customFilters && <p className="muted">Las horas corresponden a sesiones vinculadas completas. El beneficio por hora se muestra con filtros de fecha para evitar atribuir horas de una sesión a un solo tipo de torneo.</p>}
    {stats.completed > 0 && <>
      <p className="muted">El ITM ordinario usa el premio principal. Con cualquier premio, incluidos bounties: {percent(stats.paidShare)}.</p>
      <details className="disclosure"><summary>Distribución y drawdown</summary>
        <div className="balance-breakdown small-stats">
          <div><span>Mejor resultado</span><strong>{usd(detailed.best, 'exceptZero')}</strong></div>
          <div><span>Peor resultado</span><strong>{usd(detailed.worst, 'exceptZero')}</strong></div>
          <div><span>Drawdown máximo diario</span><strong>{usd(detailed.drawdown)}</strong></div>
        </div>
        <p className="subtle-line">{detailed.distribution.gains} en ganancia · {detailed.distribution.flat} en tablas · {detailed.distribution.losses} en pérdida</p>
        <div className="distribution" aria-label="Distribución del resultado de los torneos">
          {Object.entries(detailed.distribution).map(([key, value]) => <div key={key}><span>{{ losses: 'Pérdidas', gains: 'Ganancias', flat: 'Tablas' }[key]}</span><meter max={stats.completed} value={value} aria-label={key} /><strong>{value}</strong></div>)}
        </div>
        <p className="muted">Describe la muestra registrada. El drawdown utiliza cierres por día.</p>
      </details>
      <TournamentCalendar month={month} update={setMonth} data={detailed.days} />
      <ResultsBreakdown rows={selected} days={detailed.days} />
    </>}
    </>}

    {mode !== 'stats' && (matches.length ? <ul className="plain-list">{matches.map((record) => {
      const item = record.payload
      const { net, entries, cost } = tournamentTotals(item)
      const placement = placementShare(item.place, item.fieldSize)
      return <li key={record.id}><button className="record-button" onClick={() => open('tournament', { existing: record })}>
        <span><strong>{item.title}</strong><span>{item.day} · {item.platform} · {{ pending: 'Pendiente', completed: 'Completado', archived: 'Archivado' }[tournamentState(item)]} · {entries} {entries === 1 ? 'entrada' : 'entradas'}
          {item.place && item.fieldSize ? ' · ' + item.place + '/' + item.fieldSize : ''}
          {placement != null ? ' · superó al ' + percent(placement) : ''}</span></span>
        <strong className={financialClass(net)}>{net == null ? usd(cost) + ' expuestos' : usd(net, 'exceptZero')}</strong>
      </button>{!item.archived && <button className="text-button" onClick={() => open('tournament', { existing: record, finishing: true })}>{item.completed ? 'Editar resultado' : 'Completar resultado'}</button>}</li>
    })}</ul> : <Empty>Sin torneos para esta selección.</Empty>)}
  </Card>
}

function ResultsBreakdown({ rows, days }) {
  const [group, setGroup] = useState('game')
  const by = new Map()
  const closed = rows.filter(({ completed }) => completed)
  const prizes = { 'Sin premio': 0, 'Solo bounties': 0, 'Con premio ordinario': 0, 'Otros premios': 0 }
  for (const item of closed) {
    const key = item.prize > 0 ? 'Con premio ordinario' : item.bounty > 0 && !item.otherPrizes ? 'Solo bounties' :
      item.otherPrizes > 0 ? 'Otros premios' : 'Sin premio'
    prizes[key] += 1
  }
  for (const item of closed) {
    const key = item[group] || 'Sin clasificar'
    by.set(key, (by.get(key) ?? 0) + tournamentTotals(item).net)
  }
  const cumulative = [...days].sort(([a], [b]) => a.localeCompare(b))
  const values = [0, ...cumulative.map(([, item]) => item.cumulative)]
  const maximum = Math.max(...values)
  const minimum = Math.min(...values)
  const points = values.map((value, index) => index * 600 / (values.length - 1) + ',' + (88 - (value - minimum) * 76 / (maximum - minimum || 1))).join(' ')
  return <div className="results-breakdown">
    <h3>Resultado acumulado</h3>
    <svg viewBox="0 0 600 100" role="img" aria-label="Resultado acumulado por día con torneos cerrados">
      <polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
    <h3>Distribución de premios</h3>
    <div className="distribution">{Object.entries(prizes).map(([label, count]) => <div key={label}><span>{label}</span>
      <meter min="0" max={closed.length} value={count} aria-label={label} /><strong>{count}</strong></div>)}</div>
    <Field label="Desglosar por"><select value={group} onChange={(event) => setGroup(event.target.value)}>
      <option value="game">Modalidad</option><option value="format">Formato</option>
    </select></Field>
    <ul className="plain-list">{[...by].map(([key, amount]) => <li key={key} className="summary-line">
      <span>{key}</span><strong className={financialClass(amount)}>{usd(amount, 'exceptZero')}</strong>
    </li>)}</ul>
  </div>
}

export function Sessions({ records, legacy, timer, today, open, settings, initialView }) {
  const [view, setView] = useState(initialView ?? 'summary')
  const [selectedSession, setSelectedSession] = useState(null)
  const sessions = records.filter(({ kind }) => kind === 'session').sort((a, b) => b.payload.startedAt - a.payload.startedAt)
  const tournaments = records.filter(({ kind }) => kind === 'tournament').sort((a, b) => b.payload.day.localeCompare(a.payload.day))
  const hourly = coveredProfit(sessions, tournaments)
  const pending = tournaments.filter(({ payload }) => tournamentState(payload) === 'pending')
  const show = (next) => { setSelectedSession(null); setView(next) }
  const historic = (legacy ?? []).filter((row) => ['cash', 'tournament'].includes(row.type)).slice().reverse()
  return <>
    <PageHeading title="Sesiones" subtitle="Tiempo de juego, torneos y decisiones." />
    <nav className="section-nav" aria-label="Vistas de Sesiones">
      {Object.entries({ summary: 'Resumen', sessions: 'Sesiones', tournaments: 'Torneos', stats: 'Estadísticas', pending: 'Pendientes' }).map(([key, label]) =>
        <button key={key} aria-current={view === key ? 'page' : undefined} onClick={() => show(key)}>{label}{key === 'pending' && pending.length > 0 && ' · ' + pending.length}</button>)}
    </nav>
    <div className="dashboard-grid">
      {view === 'summary' && <><Timer timer={timer} open={open} paused={settings.pauseUntil >= today} />
      <Card title="Beneficio por hora" icon="chart">
        <strong className="metric">{hourly.perHour == null ? '—' : usd(hourly.perHour, 'exceptZero') + ' USD/h'}</strong>
        <p className="muted">Muestra de {minutesLabel(hourly.hours * 60)} en sesiones cerradas con registro económico. Incluye cash registrado y torneos vinculados con resultado confirmado.</p>
      </Card>
      <Card title="Resultados pendientes" action={<button className="text-button" onClick={() => setView('pending')}>Abrir pendientes</button>}>
        <p className="metric">{pending.length}</p>
        {pending.length > 0 && <button className="text-button" onClick={() => open('tournament', { existing: pending[0], finishing: true })}>Completar resultado</button>}
      </Card></>}
      {(view === 'summary' || view === 'sessions') && <Card title="Sesiones registradas" icon="sessions" action={<button className="text-button" onClick={() => open('session')}>Nueva sesión</button>}>
        {sessions.length ? <ul className="plain-list">{sessions.map((record) => {
          const item = record.payload
          const attachedTournaments = tournaments.filter(({ payload }) => payload.sessionId === record.id)
          const closedTournaments = attachedTournaments.filter(({ payload }) => payload.completed)
          const knownResult = closedTournaments.length > 0 || (item.endedAt && item.cashResult != null)
          const sessionNet = (item.endedAt ? item.cashResult ?? 0 : 0) + closedTournaments.reduce((sum, { payload }) => sum + tournamentTotals(payload).net, 0)
          const attachedHands = records.filter(({ kind, payload }) => kind === 'hand' && payload.sessionId === record.id)
          return <li key={record.id}>
            <button className="record-button" onClick={() => open('session', { existing: record })}>
              <span><strong>{dateTimeAt(item.startedAt).replace('T', ' · ')}</strong>
                <span>{item.endedAt ? minutesLabel(mergedTime(item.intervals) / 60000) : 'Sesión abierta'} · {attachedTournaments.length} torneos · {attachedHands.length} manos</span></span>
              {item.cashResult != null && <strong className={item.endedAt ? financialClass(item.cashResult) : 'muted'}>
                {item.endedAt ? usd(item.cashResult, 'exceptZero') : 'Resultado pendiente de cierre'}
              </strong>}
            </button>
            {item.endedAt && <button className="text-button" onClick={() => open('session', { existing: record, reviewing: true })}>{item.review ? 'Ver evaluación' : 'Evaluar sesión'}</button>}
            <details className="disclosure"><summary>Registros de esta sesión</summary>
              <p className="muted">{knownResult ? 'Resultado conocido · ' + usd(sessionNet, 'exceptZero') : 'Resultado aún sin registrar'} · {attachedTournaments.length - closedTournaments.length} torneos sin cerrar</p>
              <button className="text-button" onClick={() => open('tournament', { prefill: { sessionId: record.id, day: item.day } })}>Añadir torneo a esta sesión</button>
              {attachedTournaments.map((tournament) => <button className="record-button" key={tournament.id}
                onClick={() => open('tournament', { existing: tournament, finishing: !tournament.payload.completed })}>
                <span>{tournament.payload.title}</span><span>{tournament.payload.completed ? usd(tournamentTotals(tournament.payload).net, 'exceptZero') : 'Completar resultado'}</span>
              </button>)}
              {attachedTournaments.length > 0 && <button className="text-button" onClick={() => { setSelectedSession(record.id); setView('tournaments'); window.scrollTo(0, 0) }}>Filtrar torneos</button>}
              {attachedHands.map((hand) => <button className="text-button" key={hand.id} onClick={() => open('hand', { existing: hand })}>
                {hand.payload.cards?.filter(Boolean).join(' ') || 'Mano'} · {hand.payload.street}
              </button>)}
            </details>
          </li>
        })}</ul> : <Empty>Inicia el cronómetro o registra una sesión pasada.</Empty>}
      </Card>}
      {view === 'pending' && <Card title="Completar resultados" className="full-width">
        {pending.length ? <ul className="plain-list">{pending.map((record) => <li key={record.id}>
          <button className="record-button" onClick={() => open('tournament', { existing: record, finishing: true })}>
            <span><strong>{record.payload.title}</strong><span>{record.payload.day} · {record.payload.format} · Pendiente</span></span>
            <span>{usd(record.payload.buyIn)}</span>
          </button>
        </li>)}</ul> : <Empty>No quedan resultados pendientes.</Empty>}
      </Card>}
      {(view === 'tournaments' || view === 'stats') && <div className="full-width" id="tournament-list"><TournamentList mode={view} key={selectedSession ?? 'all'} {...{ tournaments, today, selectedSession, open, sessions }} historicCount={historic.length}
        templates={records.filter(({ kind }) => kind === 'template')} /></div>}
      {view === 'sessions' && <Card className="full-width" title="Historial anterior" icon="note">
        {historic.length ? <details className="disclosure"><summary>Ver {historic.length} registros de póker</summary>
          <ul className="plain-list">{historic.map((row) => <li key={row.id}>
            <strong>{row.type === 'cash' ? 'Cash' : 'Torneo'} · {legacyDay(row) ?? row.date}</strong>
            <span>{row.note || 'Sin nota'}{row.archived ? ' · Archivado' : ''} · {usd(Math.round(Number(row.amount) * 100), 'exceptZero')}</span>
          </li>)}</ul>
        </details> : <Empty>{legacy == null ? 'Historial anterior pendiente de cargar.' : 'Sin registros anteriores de póker.'}</Empty>}
      </Card>}
    </div>
  </>
}
