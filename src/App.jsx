import { useEffect, useState } from 'react'
import { setupProblem, supabase } from './supabase.js'
import { deleteSnapshot } from './data/cache.js'
import { exportJson, exportLegacyCsv } from './data/export.js'
import { fetchHistory } from './data/repository.js'
import { useExchangeRate } from './data/useExchangeRate.js'
import { useWorkspace } from './data/useWorkspace.js'
import { dayAt } from './domain/dates.js'
import { ledger } from './domain/finance.js'
import { activeRecords, weekTotals } from './domain/planning.js'
import { Bankroll, Dashboard } from './views/Dashboard.jsx'
import { Editor } from './views/Editors.jsx'
import { Lab } from './views/Lab.jsx'
import { Mental } from './views/Mental.jsx'
import { Sessions } from './views/Sessions.jsx'
import { useTimer } from './data/useTimer.js'
import { Brand, Card, Dialog, Empty, Icon, PageHeading, TextField } from './views/ui.jsx'

const NAVIGATION = [
  ['home', 'Inicio'], ['sessions', 'Sesiones'], ['lab', 'Laboratorio'], ['mental', 'Mental'],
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
  const accent = /^#[a-f\d]{6}$/i.test(old.accent ?? '') ? old.accent : '#b3adff'
  return { opening, reserve: 0, limit: null, accent }
}

function Workspace({ user, onError }) {
  const [page, setPage] = useState('home')
  const [dialog, setDialog] = useState(null)
  const [notice, setNotice] = useState('')
  const [today, setToday] = useState(dayAt)
  const workspace = useWorkspace(user.id)
  const timer = useTimer(user.id)
  const rate = useExchangeRate()
  const { snapshot, pending, loaded, status, save } = workspace

  useEffect(() => {
    const interval = setInterval(() => setToday(dayAt()), 30000)
    return () => clearInterval(interval)
  }, [])

  const currentSettings = snapshot?.records?.find(({ kind }) => kind === 'settings')
  const settings = { ...legacyPreferences(user), ...currentSettings?.payload }
  const records = activeRecords(snapshot?.records ?? []).slice().sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  const model = ledger(settings, records, snapshot?.sessions ?? [])
  model.available = Boolean(snapshot?.records && snapshot?.sessions)
  if (!model.available) model.balance = null
  const totals = weekTotals(today, activeRecords(records, 'activity'), activeRecords(records, 'session'))

  function navigate(next) {
    setPage(next)
    setNotice('')
    window.scrollTo(0, 0)
  }

  function open(kind, context = {}) {
    setNotice('')
    if (kind === 'quick') {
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
    setNotice('Guardado en este dispositivo. Consulta el estado de sincronización en Configuración.')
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

  const selected = page === 'bankroll' ? 'home' : page
  return <div className="app-shell" style={{ '--accent': settings.accent }}>
    <aside className="rail">
      <Brand />
      <nav aria-label="Secciones principales">
        {NAVIGATION.map(([key, label]) => <button key={key} aria-current={selected === key ? 'page' : undefined} onClick={() => navigate(key)}>
          <Icon name={key} /><span>{label}</span>
        </button>)}
      </nav>
      <button className="rail-settings" aria-current={page === 'settings' ? 'page' : undefined} onClick={() => navigate('settings')}>
        <Icon name="settings" /><span>Configuración</span>
      </button>
    </aside>
    <div className="app-main">
      <header className="topbar">
        <span className="top-brand"><Brand /></span>
        <button className="sync-button" onClick={() => navigate('settings')}>
          <span className={status === 'Sincronizado' ? 'status-dot ready' : 'status-dot'} />
          <span className="sync-detail">{pending.length ? pending.length + ' pendiente(s)' : status}</span>
        </button>
        <button className="icon-button mobile-settings" onClick={() => navigate('settings')} aria-label="Configuración"><Icon name="settings" /></button>
        <button className="primary quick-button" onClick={() => open('quick')}><Icon name="plus" size={19} /><span>Registrar</span></button>
      </header>
      <main className="content">
        {notice && <p className="notice" role="status">{notice}</p>}
        {!loaded && <p role="status" className="notice">Cargando tus datos…</p>}
        {loaded && !snapshot?.records && <p className="notice" role="status">El almacenamiento de Diego aún no está disponible. Tu historial anterior se muestra cuando está accesible.</p>}
        {snapshot && Object.keys(snapshot.errors).length > 0 && <details className="notice"><summary>Algunos datos pueden estar desactualizados</summary>
          {Object.keys(snapshot.errors).map((key) => <p key={key}>{({ sessions: 'Sesiones históricas', habits: 'Diario y hábitos anteriores', records: 'Registros de Diego' })[key]}</p>)}
          <button onClick={() => void workspace.refresh()}>Reintentar</button>
        </details>}
        {page === 'home' && <Dashboard {...{ today, model, settings, rate, records, totals, navigate, open }} />}
        {page === 'bankroll' && <Bankroll {...{ model, settings, records, open }} />}
        {page === 'sessions' && <Sessions records={records} legacy={snapshot?.sessions} timer={timer} today={today} open={open} settings={settings} />}
        {page === 'lab' && <Lab scope={user.id} records={records} legacy={snapshot?.sessions} open={open} />}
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
    {dialog && dialog.kind !== 'quick' && <Editor key={dialog.kind + (dialog.context.existing?.id ?? '')}
      kind={dialog.kind} context={dialog.context} today={today} records={records} close={() => setDialog(null)} save={saveEditor} />}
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
