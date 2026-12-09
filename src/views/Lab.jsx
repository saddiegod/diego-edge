import { useEffect, useRef, useState } from 'react'
import { callMath } from '../domain/poker.js'
import { HandBuilder } from './HandBuilder.jsx'
import { DecisionAnalysis } from './DecisionAnalysis.jsx'
import { Academy, MathLab } from './StudyTools.jsx'
import { Card, Empty, Field, Icon, PageHeading, TextField } from './ui.jsx'

function fileKey(file) {
  return JSON.stringify([file.name, file.size, file.lastModified])
}

function Replay({ hands, open, scope, markDraft }) {
  const [recording, setRecording] = useState(null)
  const [error, setError] = useState('')
  const [speed, setSpeed] = useState('1')
  const video = useRef(null)
  const url = useRef(null)
  const savedSecond = useRef(-1)
  const [library, setLibrary] = useState(() => {
    try { return JSON.parse(localStorage.getItem('diego-replay-' + scope)) ?? {} } catch { return {} }
  })

  function remember(entry, patch) {
    setLibrary((old) => {
      const update = { ...old, [entry.key]: { ...old[entry.key], name: entry.name, ...patch, touched: Date.now() } }
      const next = Object.fromEntries(Object.entries(update).sort((a, b) => b[1].touched - a[1].touched).slice(0, 40))
      try { localStorage.setItem('diego-replay-' + scope, JSON.stringify(next)) } catch { /* The video remains usable. */ }
      return next
    })
  }

  function capture() {
    const player = video.current
    if (!player || player.readyState < 1) return null
    return { videoKey: recording.key, videoName: recording.name, videoTime: player.currentTime }
  }

  function persistTime(force = false) {
    const point = capture()
    if (!point || (!force && Math.abs(point.videoTime - savedSecond.current) < 5)) return
    savedSecond.current = point.videoTime
    remember(recording, { second: point.videoTime })
  }

  useEffect(() => () => { if (url.current) URL.revokeObjectURL(url.current) }, [])

  function load(event) {
    const file = event.target.files?.[0]
    if (!file) return
    persistTime(true)
    if (url.current) URL.revokeObjectURL(url.current)
    url.current = URL.createObjectURL(file)
    setError('')
    const entry = { name: file.name, key: fileKey(file), src: url.current }
    savedSecond.current = library[entry.key]?.second ?? -1
    remember(entry, {})
    setRecording(entry)
  }

  function seek(change) {
    const player = video.current
    if (!player || !Number.isFinite(player.duration)) return
    player.currentTime = Math.max(0, Math.min(player.duration, player.currentTime + change))
  }

  function keyboard(event) {
    if (event.target !== event.currentTarget) return
    if (event.key === 'ArrowLeft') { event.preventDefault(); seek(-5) }
    if (event.key === 'ArrowRight') { event.preventDefault(); seek(5) }
    if (event.key === ' ' && video.current) {
      event.preventDefault()
      if (video.current.paused) void video.current.play().catch(() => setError('No se pudo iniciar el video.'))
      else video.current.pause()
    }
  }

  const marks = recording ? hands.filter(({ payload }) => payload.videoKey === recording.key) : []
  const references = new Map(Object.entries(library))
  for (const { payload } of hands) if (payload.videoKey && !references.has(payload.videoKey)) {
    references.set(payload.videoKey, { name: payload.videoName })
  }
  return <Card title="Diego Replay" icon="sessions" className="replay-card">
    <label className="field"><span>Vincular una grabación local</span><input type="file" accept="video/*,.mkv" onChange={load} /></label>
    {!recording && <p className="muted">Vuelve a elegir la grabación local para recuperar sus marcas.</p>}
    {recording && <>
      <video ref={video} src={recording.src} controls playsInline preload="metadata"
        onLoadedMetadata={() => {
          const player = video.current
          player.playbackRate = Number(speed)
          const position = library[recording.key]?.second
          if (Number.isFinite(position) && position < player.duration) player.currentTime = position
        }}
        onTimeUpdate={() => persistTime()} onPause={() => persistTime(true)}
        onError={() => setError('El navegador no pudo reproducir ese archivo. Prueba con MP4 (H.264/AAC) o WebM compatible.')}
        onKeyDown={keyboard} aria-label="Grabación local" />
      <div className="button-row replay-controls">
        <button onClick={() => seek(-5)}>−5 s</button>
        <button onClick={() => seek(5)}>+5 s</button>
        <label className="speed">Velocidad <select value={speed} onChange={(event) => { setSpeed(event.target.value); video.current.playbackRate = Number(event.target.value) }}>
          {['0.5', '0.75', '1', '1.25', '1.5', '2'].map((value) => <option value={value} key={value}>{value}×</option>)}
        </select></label>
        <button className="primary" onClick={() => {
          if (!capture()) {
            setError('Espera a que cargue la grabación para marcar el tiempo.')
            return
          }
          open('hand', { prefill: capture() })
        }}>Registrar mano en este punto</button>
        <button onClick={() => {
          const point = capture()
          if (point) markDraft(point)
        }}>Vincular al constructor</button>
        <button onClick={() => {
          const point = capture()
          if (!point) return
          const marks = library[recording.key]?.marks ?? []
          const time = Math.round(point.videoTime * 10) / 10
          if (!marks.includes(time)) remember(recording, { marks: [...marks, time].slice(0, 100) })
        }}>Marcar minuto</button>
      </div>
      {(library[recording.key]?.marks ?? []).map((time) => <button key={time} className="text-button mark"
        onClick={() => { if (video.current?.readyState > 0) video.current.currentTime = Math.min(video.current.duration, time) }}>Marca local · {time.toFixed(1)} s</button>)}
      {marks.map(({ id, payload }) => <button className="text-button mark" key={id} onClick={() => {
        if (video.current?.readyState > 0) video.current.currentTime = Math.min(video.current.duration, payload.videoTime)
      }}>Ir a {payload.videoTime.toFixed(1)} s · {payload.position || payload.street}</button>)}
    </>}
    {references.size > 0 && <details className="disclosure"><summary>Grabaciones referenciadas · {references.size}</summary>
      <ul className="plain-list">{[...references].map(([key, item]) => <li key={key}>
        <strong>{item.name}</strong><span>{item.second != null ? 'Último punto local · ' + Math.floor(item.second) + ' s' : 'Vuelve a seleccionar el archivo local'}</span>
      </li>)}</ul>
    </details>}
    {error && <p className="error" role="alert">{error}</p>}
  </Card>
}

function PotOdds({ evMode = false }) {
  const [pot, setPot] = useState('')
  const [call, setCall] = useState('')
  const [equity, setEquity] = useState('')
  const result = pot !== '' && call !== '' ? callMath(Number(pot), Number(call), equity === '' ? null : Number(equity) / 100) : null
  return <Card title={evMode ? 'Valor esperado del call' : 'Pot odds · Hold’em'} icon="chart">
    <p className="muted">Ejercicio posterior a la sesión. Usa la misma unidad para el bote y el coste.</p>
    <div className="form-grid">
      <TextField label="Bote actual, incluida la apuesta rival" type="number" min="0" step="any" value={pot} onChange={(e) => setPot(e.target.value)} />
      <TextField label="Coste adicional de pagar" type="number" min="0.01" step="any" value={call} onChange={(e) => setCall(e.target.value)} />
      <TextField label="Equity supuesta (%, opcional)" type="number" min="0" max="100" step="any" value={equity} onChange={(e) => setEquity(e.target.value)} />
    </div>
    {result && <p role="status"><strong>Equity de equilibrio · {(result.requiredEquity * 100).toFixed(2)}%</strong>
      {result.ev != null && <><br />EV frente a foldear · {result.ev.toFixed(2)} unidades</>}</p>}
    <p className="subtle-line">Umbral = coste ÷ (bote actual + coste). EV = equity × bote final − coste. Supone showdown sin más apuestas, rake adicional ni ICM.</p>
    <details className="disclosure"><summary>Practicar con un ejemplo</summary>
      <p>El bote tiene 120 fichas y debes pagar 40. ¿Qué equity necesitas?</p>
      <details><summary>Ver solución</summary><p>40 ÷ 160 = 25%. Si tu equity fuese 30%, el call tendría EV de +8 fichas con estos supuestos.</p></details>
      <p className="subtle-line">Referencia · Michael Acevedo, <i>Modern Poker Theory</i>, apartado «Pot Odds and Outs».</p>
    </details>
  </Card>
}

const REVIEW_STATES = { pending: 'Pendiente', reviewing: 'En revisión', reviewed: 'Revisada' }
const reviewState = (hand) => hand.reviewState ?? (hand.reviewed ? 'reviewed' : 'pending')
const showAnalysis = (info) => <DecisionAnalysis {...info} />

export function Lab({ records, legacy, open, scope, initialView, settings, saveSettings, settingsPending }) {
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({ review: initialView === 'pending' ? 'open' : '', favorite: false })
  function filter(key, value) { setFilters({ ...filters, [key]: value }) }
  const [view, setView] = useState(initialView?.startsWith('lesson:') ? 'academy' : initialView === 'pending' ? 'library' : initialView ?? 'replay')
  const [calc, setCalc] = useState('odds')
  const [immersive, setImmersive] = useState(false)
  const [panel, setPanel] = useState('both')
  const draftKey = 'diego-reconstruction-' + scope
  const [draft, setDraft] = useState(() => {
    try { return JSON.parse(localStorage.getItem(draftKey)) ?? {} } catch { return {} }
  })
  const [builderKey, setBuilderKey] = useState(0)
  const { detail: builder, point: draftPoint } = draft
  function rememberDraft(changes) {
    const next = { ...draft, ...changes }
    setDraft(next)
    try { localStorage.setItem(draftKey, JSON.stringify(next)) } catch { /* The open draft remains usable. */ }
  }
  function clearDraft() {
    setDraft({})
    setBuilderKey((key) => key + 1)
    try { localStorage.removeItem(draftKey) } catch { /* The open draft has already been cleared. */ }
  }
  const [exercise, setExercise] = useState(null)
  const hands = records.filter(({ kind }) => kind === 'hand')
  const results = hands.filter(({ payload: item }) => {
    const haystack = [...(item.cards ?? []), item.street, item.note, item.learned, item.position, ...(item.tags ?? []), ...(item.concepts ?? [])].join(' ').toLowerCase()
    return (!filters.review || (filters.review === 'open' ? reviewState(item) !== 'reviewed' : reviewState(item) === filters.review)) &&
      (!filters.favorite || item.favorite || item.revisit) && (!filters.from || (item.day && item.day >= filters.from)) &&
      (!filters.sessionId || item.sessionId === filters.sessionId) && (!filters.tournamentId || item.tournamentId === filters.tournamentId) &&
      (!filters.street || item.street === filters.street) && haystack.includes(search.toLowerCase().trim())
  }).sort((first, second) => (second.payload.day ?? '').localeCompare(first.payload.day ?? ''))
  const sessions = new Map(records.filter(({ kind }) => kind === 'session').map(({ id, payload }) => [id, payload.day]))
  const tournaments = new Map(records.filter(({ kind }) => kind === 'tournament').map(({ id, payload }) => [id, payload.title]))
  const leaks = legacy?.filter(({ type }) => type === 'leak') ?? []
  useEffect(() => {
    if (!immersive) return
    function exit(event) { if (event.key === 'Escape' && !event.defaultPrevented) setImmersive(false) }
    window.addEventListener('keydown', exit)
    return () => window.removeEventListener('keydown', exit)
  }, [immersive])
  return <>
    <PageHeading title="Laboratorio" subtitle="Revisa después de jugar." />
    <nav className="section-nav" aria-label="Vistas de Laboratorio">
      {Object.entries({ replay: 'Replay', library: 'Biblioteca', calculators: 'Calculadoras', academy: 'Academia', training: 'Entrenamiento' }).map(([key, title]) =>
        <button key={key} aria-current={view === key ? 'page' : undefined} onClick={() => setView(key)}>{title}</button>)}
    </nav>
    <div className="dashboard-grid">
      <div hidden={view !== 'replay'} className={'full-width replay-stage' + (immersive ? ' immersive' : '')}>
      <div className="replay-top">
        <div className="period-switch" aria-label="Paneles de Replay">
          {[['both', 'Video y mesa'], ['video', 'Video'], ['table', 'Mesa']].map(([key, label]) =>
            <button key={key} aria-pressed={panel === key} onClick={() => setPanel(key)}>{label}</button>)}
        </div>
        <button onClick={() => setImmersive(!immersive)}>{immersive ? 'Salir de pantalla completa' : 'Pantalla completa'}</button>
      </div>
      <div className={'replay-workspace' + (panel === 'both' ? '' : ' replay-single')}>
        <div hidden={panel === 'table'}><Replay hands={hands} open={open} scope={scope} markDraft={(point) => rememberDraft({ point })} /></div>
        <div hidden={panel === 'video'}><Card title="Mesa de reconstrucción" icon="lab">
          {draftPoint && <p className="muted">{draftPoint.videoName} · {draftPoint.videoTime.toFixed(1)} s</p>}
          <HandBuilder key={builderKey} value={builder} update={(detail) => rememberDraft({ detail })} renderAnalysis={showAnalysis} />
          <div className="button-row">
            <button className="primary" disabled={!builder} onClick={() => open('hand', { prefill: { ...draftPoint, detail: builder }, afterSave: clearDraft })}>Guardar reconstrucción</button>
            {builder && <button onClick={() => { if (window.confirm('¿Descartar el borrador actual?')) clearDraft() }}>Descartar borrador</button>}
          </div>
        </Card></div>
      </div></div>
      {view === 'library' && <div className="full-width"><Card title="Biblioteca de manos" icon="note" action={<button className="text-button" onClick={() => open('hand')}>Registrar mano</button>}>
        <TextField label="Buscar por carta, posición, etiqueta o nota" value={search} onChange={(event) => setSearch(event.target.value)} type="search" />
        <details className="disclosure"><summary>Filtrar manos</summary>
          <div className="form-grid">
            <Field label="Estado de revisión"><select value={filters.review} onChange={(e) => filter('review', e.target.value)}>
              <option value="">Todos</option><option value="open">Por revisar</option>
              {Object.entries(REVIEW_STATES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select></Field>
            <TextField label="Desde" type="date" value={filters.from ?? ''} onChange={(e) => filter('from', e.target.value)} />
            <Field label="Sesión"><select value={filters.sessionId ?? ''} onChange={(e) => filter('sessionId', e.target.value)}>
              <option value="">Todas</option>{[...sessions].map(([id, day]) => <option key={id} value={id}>{day}</option>)}
            </select></Field>
            <Field label="Torneo"><select value={filters.tournamentId ?? ''} onChange={(e) => filter('tournamentId', e.target.value)}>
              <option value="">Todos</option>{[...tournaments].map(([id, title]) => <option key={id} value={id}>{title}</option>)}
            </select></Field>
            <Field label="Calle"><select value={filters.street ?? ''} onChange={(e) => filter('street', e.target.value)}>
              <option value="">Todas</option>{['Preflop', 'Flop', 'Turn', 'River'].map((street) => <option key={street}>{street}</option>)}
            </select></Field>
          </div>
          <label className="check"><input type="checkbox" checked={filters.favorite} onChange={(e) => filter('favorite', e.target.checked)} />Favoritas o marcadas para repaso</label>
        </details>
        {results.length ? <ul className="plain-list">{results.map((record) => {
          const item = record.payload
          return <li key={record.id}><button className="record-button" onClick={() => open('hand', { existing: record })}>
            <span><strong>{item.cards?.filter(Boolean).join(' ') || 'Mano'} · {item.street}</strong>
              <span>{[item.day, item.position, tournaments.get(item.tournamentId), item.favorite && 'Favorita', item.revisit && 'Repasar'].filter(Boolean).join(' · ')}</span>
              <span className="note-preview">{[item.decision, item.note, item.learned, ...(item.tags ?? []), ...(item.concepts ?? [])].filter(Boolean).join(' · ')}</span></span>
            <span>{REVIEW_STATES[reviewState(item)]}</span>
          </button>{item.detail && <button className="text-button" onClick={() => { setExercise(record); setView('training') }}>Analizar esta mano</button>}</li>
        })}</ul> : <Empty>Sin manos en esta selección.</Empty>}
      </Card>
      </div>}
      {view === 'training' && (exercise ? <Card title="Ejercicio con tu mano" className="full-width" icon="lab">
        <HandBuilder fromStart key={exercise.id} value={exercise.payload.detail} renderAnalysis={showAnalysis}
          update={(detail) => setExercise({ ...exercise, payload: { ...exercise.payload, detail } })} />
        <div className="button-row">
          <button onClick={() => open('hand', { existing: hands.find(({ id }) => id === exercise.id),
            afterSave: () => { setExercise(null); setView('library') } })}>Editar mano guardada</button>
          <button onClick={() => { setExercise(null); setView('library') }}>Cerrar ejercicio</button>
        </div>
      </Card> : <Academy {...{ scope, settings, saveSettings, settingsPending }} training />)}
      {view === 'calculators' && <div className="full-width">
        <nav className="section-nav" aria-label="Calculadoras de Hold’em">
          {Object.entries({ odds: 'Pot odds', equity: 'Equity', ev: 'EV', combos: 'Combinatoria', outs: 'Outs', spr: 'SPR', icm: 'ICM', rank: 'Evaluador' }).map(([key, title]) =>
            <button key={key} aria-current={calc === key ? 'page' : undefined} onClick={() => setCalc(key)}>{title}</button>)}
        </nav>
        {['odds', 'ev'].includes(calc) ? <PotOdds key={calc} evMode={calc === 'ev'} /> : <MathLab key={calc} tool={calc} />}
      </div>}
      {view === 'academy' && <Academy {...{ scope, settings, saveSettings, settingsPending }} initialLesson={initialView?.startsWith('lesson:') ? Number(initialView.slice(7)) : null} />}
      {view === 'library' && leaks.length > 0 && <Card title="Notas técnicas anteriores" icon="note">
        <details className="disclosure"><summary>Ver {leaks.length} notas</summary>
          <ul className="plain-list">{leaks.map((item) => <li key={item.id}><strong>{item.buyin} · {item.date}</strong><span>{item.note}</span></li>)}</ul>
        </details>
      </Card>}
    </div>
  </>
}
