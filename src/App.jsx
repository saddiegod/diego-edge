import { tournamentState } from './domain/tournaments.js'
import { LESSON_TITLES } from './domain/lessonTitles.js'
import { lazy, Suspense, useEffect, useState } from 'react'
import { setupProblem, supabase } from './supabase.js'
import { deleteSnapshot, readTimer } from './data/cache.js'
import { exportJson, exportLegacyCsv } from './data/export.js'
import { fetchHistory } from './data/repository.js'
import { useExchangeRate } from './data/useExchangeRate.js'
import { useWorkspace } from './data/useWorkspace.js'
import { dateTimeAt, dayAt } from './domain/dates.js'
import { ledger } from './domain/finance.js'
import { activeRecords, weekTotals } from './domain/planning.js'
import { Bankroll, Dashboard } from './views/Dashboard.jsx'
import { Editor } from './views/Editors.jsx'
import { PersonalSpace } from './views/PersonalSpace.jsx'
import { isPersonalDocument } from './domain/personal.js'
import { Mental } from './views/Mental.jsx'
import { useTimer } from './data/useTimer.js'
import { Brand, Card, Dialog, Empty, Icon, PageHeading, TextField } from './views/ui.jsx'

const Coach = lazy(() => import('./coach/Coach.jsx'))
const ImportTournaments = lazy(() => import('./views/ImportTournaments.jsx').then(({ ImportTournaments }) => ({ default: ImportTournaments })))
const Sessions = lazy(() => import('./views/Sessions.jsx').then(({ Sessions }) => ({ default: Sessions })))
const Lab = lazy(() => import('./views/Lab.jsx').then(({ Lab }) => ({ default: Lab })))

const Life = lazy(() => import('./life/Life.jsx').then(({ Life }) => ({ default: Life })))
const NAVIGATION = [
  ['home', 'Hoy', 'home'], ['life','Dinero','wallet'], ['agenda', 'Agenda', 'sessions'], ['mental', 'Bienestar', 'mental'], ['poker', 'Póker', 'chart'],
]
const ACTIONS = [
  ['tournament', 'Registrar torneo', 'chart'], ['session', 'Registrar sesión', 'sessions'],
  ['hand', 'Registrar mano', 'lab'], ['deposit', 'Registrar depósito', 'wallet'],
  ['withdrawal', 'Registrar retiro', 'wallet'], ['journal', 'Añadir nota', 'note'],
  ['checkin', 'Registrar estado', 'mental'], ['activity', 'Añadir actividad', 'time'],
]
const settingsId = '00000000-0000-4000-8000-000000000001'

function Login({ loading, authError }) {
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setWorking(true)
    setError('')
    try {
      const { error: failure } = await supabase.auth.signInWithPassword({
        email: data.get('email').trim(), password: data.get('password'),
      })
      if (failure) setError(failure.status >= 500 || !failure.status
        ? 'No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.'
        : 'Revisa el correo y la contraseña de tu cuenta.')
    } catch {
      setError('No se pudo iniciar sesión. Vuelve a intentarlo.')
    } finally {
      setWorking(false)
    }
  }
  return <main className="login">
    <div className="login-card">
      <Brand />
      <h1>Acceso privado</h1>
      <p className="muted">Entra con tu cuenta de Diego.</p>
      {loading ? <p role="status">Comprobando sesión…</p> : <form onSubmit={submit} className="editor">
        <TextField label="Correo electrónico" name="email" type="email" autoComplete="username" required />
        <TextField label="Contraseña" name="password" type="password" autoComplete="current-password" required />
        {(error || authError) && <p role="alert" className="error">{error || authError}</p>}
        <button className="primary" disabled={working}>{working ? 'Iniciando…' : 'Iniciar sesión'}</button>
      </form>}
    </div>
  </main>
}

function Settings({ user, snapshot, pending, conflicts, refresh, discard, open, today, logout }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function backup() {
    setMessage('')
    setBusy(true)
    try {
      const revisions = await fetchHistory(user.id)
      exportJson({
        version: 1, exportedAt: new Date().toISOString(), userId: user.id,
        legacySettings: user.user_metadata, records: snapshot?.records ?? null,
        legacySessions: snapshot?.sessions ?? null, legacyDailyHabits: snapshot?.habits ?? null,
        pending, financialHistory: revisions,
      }, today)
    } catch {
      setMessage('No se pudo exportar el historial de revisiones. Conserva la sesión e inténtalo con conexión.')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <PageHeading title="Configuración" />
    <div className="dashboard-grid">
      <Card title="Preferencias" icon="settings">
        <p className="muted">Capital inicial, reserva, límite semanal, color y orden de las tarjetas.</p>
        <div className="button-row"><button onClick={() => open('settings')}>Editar preferencias</button></div>
      </Card>
      <Card title="Datos" icon="lock">
        <p className="muted">El respaldo JSON incluye revisiones financieras y datos históricos, con los registros archivados.</p>
        <div className="button-row">
          <button disabled={busy || !snapshot?.records || !snapshot?.sessions || !snapshot?.habits || Object.keys(snapshot.errors).length > 0} onClick={backup}>
            {busy ? 'Preparando…' : 'Exportar respaldo JSON'}
          </button>
          <button disabled={!snapshot?.sessions || Boolean(snapshot.errors.sessions)} onClick={() => exportLegacyCsv(snapshot.sessions, today)}>Exportar historial CSV</button>
          <button disabled={!pending.length} onClick={() => exportJson({ version: 1, pending }, today)}>Exportar cambios pendientes</button>
        </div>
        {message && <p role="alert" className="error">{message}</p>}
      </Card>
      <Card title="Sincronización" icon="chart">
        {pending.length ? <ul className="plain-list">{pending.map((item) => <li key={item.p_mutation}>
          <strong>{item.p_payload.title || item.p_payload.day || 'Cambio guardado en este dispositivo'}</strong>
          <span>{conflicts[item.p_mutation]?.message ?? 'Pendiente de confirmar'}</span>
          {conflicts[item.p_mutation] && <button className="text-button" onClick={() => {
            if (window.confirm('¿Quitar este cambio del dispositivo? Puedes exportar los cambios pendientes primero.')) {
              void discard(item.p_mutation).catch(() => setMessage('No se pudo quitar el cambio pendiente.'))
            }
          }}>{conflicts[item.p_mutation].conflict ? 'Usar versión de la nube' : 'Quitar cambio local'}</button>}
        </li>)}</ul> : <Empty>Sin cambios pendientes.</Empty>}
        <div className="button-row"><button onClick={() => void refresh()}>Sincronizar ahora</button></div>
        {message && pending.length > 0 && <p role="status">{message}</p>}
      </Card>
      <Card title="Sesión e instalación" icon="lock">
        <p>En iPhone, abre Diego en Safari y usa Compartir → Agregar a pantalla de inicio. En Windows, busca la opción Instalar en Edge o Chrome.</p>
        <p className="subtle-line">La copia local permite consultar datos sincronizados y guardar cambios con tu sesión disponible.</p>
        <div className="button-row"><button onClick={logout}>Cerrar sesión</button></div>
      </Card>
    </div>
  </>
}

function legacyPreferences(user) {
  const old = user.user_metadata ?? {}
  const amount = old.base_capital?.poker
  const opening = amount != null && amount !== '' && Number.isFinite(Number(amount)) ? Math.round(Number(amount) * 100) : null
  const accent = /^#[a-f\d]{6}$/i.test(old.accent ?? '') ? old.accent : '#a7dfbf'
  return { opening, reserve: 0, limit: null, accent }
}

function SearchDialog({ records, close, open, navigate }) {
  const [query, setQuery] = useState('')
  const kinds = { tournament: 'Torneo', session: 'Sesión', hand: 'Mano', journal: 'Nota', activity: 'Actividad' }
  const normalize = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const word = normalize(query.trim())
  const matches = !word ? [] : records.filter((row) => kinds[row.kind]).map((row) => {
    const item = row.payload
    const title = item.title || (row.kind === 'session' ? dateTimeAt(item.startedAt).replace('T', ' · ') :
      row.kind === 'hand' ? (item.cards ?? []).filter(Boolean).join(' ') || item.street || 'Mano' : item.note?.slice(0, 94) || kinds[row.kind])
    return { id: row.id, title, type: kinds[row.kind], text: [title, item.day, item.note, item.format, item.decision, ...(item.tags ?? [])].filter(Boolean).join(' '),
      select: () => open(row.kind, { existing: row }) }
  }).concat(LESSON_TITLES.map((title, index) => ({
    id: 'lesson-' + index, title, text: title, type: 'Lección', select: () => { close(); navigate('lab', 'lesson:' + index) },
  }))).filter((item) => normalize(item.type + ' ' + item.text).includes(word)).slice(0, 20)
  return <Dialog close={close} title="Buscar en Diego">
    <TextField autoFocus label="Buscar registros o lecciones" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
    {word && !matches.length && <Empty>No encontramos coincidencias.</Empty>}
    <ul className="plain-list">{matches.map((item) => <li key={item.id}><button className="record-button" onClick={item.select}>
      <span>{item.title}</span><small>{item.type}</small>
    </button></li>)}</ul>
  </Dialog>
}

function Workspace({ user, onError }) {
  const [page, setPage] = useState('home')
  const [dialog, setDialog] = useState(null)
  const [subview, setSubview] = useState(null)
  const [minimized, setMinimized] = useState(false)
  const [notice, setNotice] = useState('')
  const [today, setToday] = useState(dayAt)
  useEffect(() => {
    let active = true
    readTimer('coach:' + user.id).then(draft => {
      if (active && draft) setPage(current => current === 'home' ? 'coach' : current)
    }).catch(() => {})
    return () => { active = false }
  }, [user.id])
  const workspace = useWorkspace(user.id)
  const timer = useTimer(user.id)
  const rate = useExchangeRate(page === 'bankroll' || page === 'poker')
  const { snapshot, pending, loaded, status, save } = workspace

  useEffect(() => {
    const interval = setInterval(() => setToday(dayAt()), 30000)
    return () => clearInterval(interval)
  }, [])

  const currentSettings = snapshot?.records?.find(({ kind }) => kind === 'settings')
  const settings = { ...legacyPreferences(user), ...currentSettings?.payload }
  const rawRecords = snapshot?.records
  const privateRows = (rawRecords ?? []).filter(isPersonalDocument)
  const documents = Object.fromEntries(privateRows.map(row => [row.payload.personalDocument, row]))
  const records = activeRecords(rawRecords ?? []).filter(row => !isPersonalDocument(row) && !(row.kind === 'journal' && (row.payload.healthType || row.payload.lifeV1))).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  const lifePending = pending.filter(p => p.p_payload.lifeV1)
  const lifeRows = (rawRecords ?? []).filter(r => r.kind === 'journal' && r.payload.lifeV1)
    .map(r => ({ ...r.payload.lifeV1, id:r.id, revision:r.revision, pending:lifePending.some(p=>p.p_id===r.id) }))
    .sort((a,b)=> (b.due || '').localeCompare(a.due || ''))
  const saveLife = (item,data) => save('journal', {
    day:data.day || today, note:'Mi espacio', lifeV1:{type:item.type,...data},
  },item.id ? {id:item.id,revision:item.revision}:undefined)
  const model = ledger(settings, records, snapshot?.sessions ?? [], snapshot?.origins ?? [])
  model.available = Boolean(snapshot?.records && snapshot?.sessions)
  if (!model.available) model.balance = null
  const totals = weekTotals(today, activeRecords(records, 'activity'), activeRecords(records, 'session'))

  function navigate(next, section = null) {
    setPage(next)
    setSubview(section)
    setNotice('')
    window.scrollTo(0, 0)
  }

  function open(kind, context = {}) {
    setNotice('')
    if (minimized && dialog) {
      const same = kind === dialog.kind && context.existing?.id === dialog.context.existing?.id &&
        context.type === dialog.context.type
      if (same || kind === 'quick') { setMinimized(false); return }
      if (!window.confirm('¿Descartar el borrador actual para abrir otro registro?')) return
      setMinimized(false)
    }
    if (kind === 'quick' || kind === 'search') {
      setDialog({ kind })
      return
    }
    if (kind === 'settings') {
      context = { ...context, existing: currentSettings ?? { id: settingsId, revision: 0, payload: settings } }
    }
    if (!snapshot?.records) {
      setDialog(null)
      setNotice('Conecta con el almacenamiento de Diego para habilitar los registros nuevos.')
      return
    }
    if (context.existing && pending.some((item) => item.p_id === context.existing.id)) {
      setDialog(null)
      setNotice('Este registro tiene un cambio pendiente. Revísalo en Configuración.')
      return
    }
    setDialog({ kind, context })
  }

  function closeEditor(saved, next) {
    if (saved) dialog.context.afterSave?.()
    if (saved && next) {
      const completedIds = [...(dialog.context.completedIds ?? []), dialog.context.existing.id]
      const queuedIds = new Set(pending.map((item) => item.p_id))
      const candidate = records.find(({ id, kind, payload }) => kind === 'tournament' && tournamentState(payload) === 'pending' &&
        !completedIds.includes(id) && !queuedIds.has(id))
      if (candidate) { setDialog({ kind: 'tournament', context: { existing: candidate, finishing: true, completedIds } }); return }
      setNotice('No quedan resultados pendientes por completar en esta cola.')
    }
    setDialog(null)
    setMinimized(false)
  }

  useEffect(() => {
    function shortcut(event) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k' || dialog) return
      event.preventDefault()
      setDialog({ kind: 'search' })
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [dialog])

  async function startNow() {
    if (settings.pauseUntil >= today || timer.state || !timer.ready) {
      navigate('sessions')
      return
    }
    const now = Date.now()
    const started = await timer.update({ startedAt: now, intervals: [], runningSince: now, endedAt: null, sessionId: crypto.randomUUID() })
    if (started) navigate('sessions')
  }

  async function saveEditor(kind, payload, existing) {
    if (dialog.context.timer && timer.state) {
      const id = timer.state.sessionId ?? crypto.randomUUID()
      const persisted = await timer.update({ ...timer.state, sessionId: id })
      if (!persisted) throw new Error('El cronómetro no se pudo preparar para el guardado.')
      const known = records.find((item) => item.id === id)
      const queued = pending.find((item) => item.p_id === id)
      if (!known && !queued) await save(kind, payload, { id, revision: 0 })
      await timer.update(null)
    } else {
      await save(kind, payload, existing)
    }
    setNotice(['home', 'agenda'].includes(page) ? '' : 'Guardado en este dispositivo. Consulta el estado de sincronización en Configuración.')
  }

  async function logout() {
    if (pending.length && !window.confirm('Hay cambios pendientes en este dispositivo. ¿Cerrar sesión?')) return
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) {
      setNotice('No se pudo cerrar la sesión. Inténtalo de nuevo.')
      return
    }
    try { await deleteSnapshot(user.id) } catch { onError('No se pudo limpiar la copia local de este dispositivo.') }
  }

  const pokerPages = [['poker', 'Resumen'], ['sessions', 'Sesiones'], ['bankroll', 'Bankroll'], ['lab', 'Laboratorio']]
  const selected = [...pokerPages.map(([key]) => key), 'import'].includes(page) ? 'poker' : page === 'coach' ? 'mental' : page
  return <div className="app-shell" data-text={settings.textSize} style={{ '--accent': settings.accent }}>
    <aside className="rail">
      <Brand />
      <nav aria-label="Secciones principales">
        {NAVIGATION.map(([key, label, icon]) => <button key={key} aria-current={selected === key ? 'page' : undefined} onClick={() => navigate(key)}>
          <Icon name={icon} /><span>{label}</span>
        </button>)}
      </nav>
      <button className="rail-settings" aria-current={page === 'settings' ? 'page' : undefined} onClick={() => navigate('settings')}>
        <Icon name="settings" /><span>Configuración</span>
      </button>
    </aside>
    <div className="app-main">
      <header className="topbar">
        <span className="top-brand"><Brand /></span>
        <button className="sync-button" aria-label={pending.length ? pending.length + ' pendiente(s)' : status} onClick={() => navigate('settings')}>
          <span className={status === 'Sincronizado' ? 'status-dot ready' : 'status-dot'} />
          <span className="sync-compact" aria-hidden="true">{pending.length ? 'Cola · ' + pending.length : status === 'Sincronizado' ? 'Al día' : status === 'Sin conexión' ? 'Sin red' : status === 'Sincronizando…' ? 'En curso' : 'Estado'}</span>
          <span className="sync-detail">{pending.length ? pending.length + ' pendiente(s)' : status}</span>
        </button>
        <button className="icon-button mobile-settings" onClick={() => navigate('settings')} aria-label="Configuración"><Icon name="settings" /></button>
        <button className="icon-button search-trigger" aria-label="Buscar" title="Buscar (Ctrl+K)" onClick={() => open('search')}><Icon name="search" /></button>
        <button className="primary quick-button" onClick={() => open('quick')}><Icon name="plus" size={19} /><span>Registrar</span></button>
      </header>
      <main className="content">
        {minimized && <div className="notice draft-banner"><span>Tienes un borrador abierto.</span><button onClick={() => setMinimized(false)}>Retomar borrador</button></div>}
        {notice && <p className="notice" role="status">{notice}</p>}
        {!loaded && <p role="status" className="notice">Cargando tus datos…</p>}
        {loaded && !snapshot?.records && <p className="notice" role="status">El almacenamiento de Diego aún no está disponible. Tu historial anterior se muestra cuando está accesible.</p>}
        {snapshot && Object.keys(snapshot.errors).length > 0 && <details className="notice"><summary>Algunos datos pueden estar desactualizados</summary>
          {Object.keys(snapshot.errors).map((key) => <p key={key}>{({ sessions: 'Sesiones históricas', habits: 'Diario y hábitos anteriores', records: 'Registros de Diego', origins: 'Fechas de registro financiero' })[key]}</p>)}
          <button onClick={() => void workspace.refresh()}>Reintentar</button>
        </details>}
        {['home', 'agenda'].includes(page) && <PersonalSpace lifeRows={lifeRows} session={timer.state} key={page} {...{ page, today, records, rawRecords, documents, pending, model, open, navigate }}
          conflicts={workspace.conflicts} settings={settings} saveBatch={workspace.saveBatch} initialDialog={subview === 'profile' ? 'profile' : null} initialView={settings.calendarView} />}
        {page === 'life' && <Suspense fallback={<p>Abriendo…</p>}>
          {lifePending.length>0 && <p className="notice" role="status">Cambios pendientes · {lifePending.length}. Los totales incluyen solo operaciones confirmadas.</p>}
          <Life rows={lifeRows} today={today} save={saveLife} initial={subview} available={Boolean(rawRecords)} />
        </Suspense>}
        {selected === 'poker' && <nav className="section-nav poker-navigation" aria-label="Área de póker">{pokerPages.map(([key, label]) =>
          <button key={key} aria-current={page === key ? 'page' : undefined} onClick={() => navigate(key)}>{label}</button>)}</nav>}
        {page === 'poker' && <Dashboard origins={snapshot?.origins} {...{ today, model, settings, rate, records, totals, navigate, open, startNow }} />}
        {page === 'import' && <Suspense fallback={<p className="notice" role="status">Abriendo importador…</p>}>
          <ImportTournaments owner={user.id} today={today} back={() => navigate(subview === 'sessions' ? 'sessions' : 'poker')} />
        </Suspense>}
        {page === 'bankroll' && <Bankroll {...{ model, settings, open, rate, today }} />}
        {page === 'sessions' && <Suspense fallback={<p className="notice" role="status">Abriendo Sesiones…</p>}><Sessions key={subview ?? 'summary'} initialView={subview} records={records} origins={snapshot?.origins} onImport={() => navigate('import', 'sessions')} legacy={snapshot?.sessions} timer={timer} today={today} open={open} settings={settings} /></Suspense>}
        {page === 'lab' && <Suspense fallback={<p className="notice" role="status">Abriendo Laboratorio…</p>}><Lab key={subview ?? 'replay'} initialView={subview} saveSettings={(changes) => save('settings', { ...settings, ...changes }, currentSettings ?? { id: settingsId, revision: 0 })} settingsPending={pending.some((item) => item.p_id === settingsId)} {...{ settings }} scope={user.id} records={records} legacy={snapshot?.sessions} open={open} /></Suspense>}
        {page === 'coach' && <Suspense fallback={<p>Abriendo Coach…</p>}><Coach owner={user.id} {...{ today, rawRecords, pending, save }} conflicts={workspace.conflicts} refresh={workspace.refresh} initial={subview} profile={documents.profile} editProfile={() => navigate('home','profile')} /></Suspense>}
        {page === 'mental' && <div className="choices"><button className="primary" onClick={() => navigate('coach')}>Diego Coach</button><button onClick={() => navigate('coach','body')}>Evolución física</button><button onClick={() => navigate('coach','food')}>Comidas y bebidas</button><button onClick={() => navigate('coach','timer')}>Focus y Recovery</button></div>}
        {page === 'mental' && <Mental records={records} habits={snapshot?.habits} {...{ today, settings, model, open }} />}
        {page === 'settings' && <Settings {...workspace} {...{ user, open, today, logout }} />}
      </main>
    </div>
    {dialog?.kind === 'quick' && <Dialog title="Registro rápido" close={() => setDialog(null)}>
      <div className="quick-grid">{ACTIONS.map(([kind, label, icon]) =>
        <button key={kind} onClick={() => open(['deposit', 'withdrawal'].includes(kind) ? 'transaction' : kind, { type: kind })}>
          <Icon name={icon} /><span>{label}</span>
        </button>)}</div>
    </Dialog>}
    {dialog?.kind === 'search' && <SearchDialog records={records} close={() => setDialog(null)} open={open} navigate={navigate} />}
    {dialog && !['quick', 'search'].includes(dialog.kind) && <Editor key={dialog.kind + (dialog.context.existing?.id ?? '')}
      kind={dialog.kind} context={dialog.context} today={today} records={records} close={closeEditor} active={!minimized} minimize={() => setMinimized(true)} settings={settings} save={saveEditor} />}
  </div>
}

function AuthenticatedApp() {
  const [session, setSession] = useState(undefined)
  const [authError, setAuthError] = useState('')
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_OUT') setAuthError('')
      setSession(next)
    })
    return () => subscription.unsubscribe()
  }, [])
  return session?.user ? <Workspace key={session.user.id} user={session.user} onError={setAuthError} />
    : <Login loading={session === undefined} authError={authError} />
}

export default function App() {
  if (!setupProblem) return <AuthenticatedApp />
  return <main className="login">
    <div className="login-card">
      <Brand />
      <h1>Conexión pendiente</h1>
      <p role="status">{setupProblem}</p>
    </div>
  </main>
}
