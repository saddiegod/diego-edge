import { useEffect, useRef, useState } from 'react'
import { dayAt } from '../domain/dates.js'
import { dayEntries, withOccurrence } from '../domain/personal.js'
import { finishCoach } from '../data/cache.js'
import {
  exercises,
  loggedPhase,
  modes,
  newClock,
  plan,
  progression,
  remaining,
  toggleClock,
} from './domain.js'
import { Figure } from './Figure.jsx'
import { Body, Food } from './BodyFood.jsx'
import { useCoach } from './useCoach.js'
import { cancel, pushAvailable, schedule } from './push.js'
import { PushPanel } from './PushPanel.jsx'

const assessmentId = '84933aa7-8a47-44ae-a8a3-a7b976f1bb11'
const tabs = {
  train: 'Entrenar',
  body: 'Evolución',
  food: 'Alimentación',
  timer: 'Focus y Recovery',
  alerts: 'Avisos',
}
const screenTime = (ms) =>
  Math.floor(Math.ceil(ms / 1000) / 60) + ':' + String(Math.ceil(ms / 1000) % 60).padStart(2, '0')
const special = { focus: 'Concentración', recovery: 'Descanso sin pantalla' }
function Assessment({ current, save }) {
  return (
    <form
      className="coach-fields"
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        void save({
          experience: f.get('experience'),
          equipment: f.getAll('equipment'),
          safety: f.get('safety'),
          day: dayAt(),
        })
      }}
    >
      <h3>Preparar mi rutina</h3>
      <p>
        Esta evaluación es voluntaria. Puedes consultar la biblioteca, registrar tus comidas y usar los
        temporizadores sin completarla.
      </p>
      <label>
        Experiencia
        <select name="experience" defaultValue={current?.experience || ''} required>
          <option value="">Elegir</option>
          <option>Estoy empezando</option>
          <option>Retomo después de una pausa</option>
          <option>Entreno regularmente</option>
        </select>
      </label>
      <fieldset>
        <legend>Equipo disponible</legend>
        <small>Deja ambas opciones vacías para entrenar con tu cuerpo y una pared estable.</small>
        {[
          ['chair', 'Silla estable sin ruedas'],
          ['weights', 'Pesas ligeras'],
        ].map(([key, label]) => (
          <label className="check" key={key}>
            <input
              type="checkbox"
              name="equipment"
              value={key}
              defaultChecked={current?.equipment.includes(key)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <label>
        ¿Tienes una lesión, síntomas, una indicación médica o dudas que limiten el ejercicio?
        <select name="safety" required defaultValue={current?.safety || ''}>
          <option value="">Elegir</option>
          <option value="clear">No identifico limitaciones relevantes</option>
          <option value="review">Sí, o tengo dudas</option>
        </select>
      </label>
      <button>Guardar evaluación privada</button>
    </form>
  )
}
function speak(text, report) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance)
    throw new Error('Voz no disponible en este navegador.')
  window.speechSynthesis.cancel()
  const voice = new SpeechSynthesisUtterance(text)
  voice.lang = 'es-MX'
  voice.onerror = (event) => {
    if (!['interrupted', 'canceled'].includes(event.error))
      report('El dispositivo no pudo reproducir la voz. Las instrucciones siguen visibles.')
  }
  window.speechSynthesis.speak(voice)
}
export default function Coach({
  owner,
  today,
  rawRecords,
  pending,
  conflicts,
  save,
  refresh,
  initial,
  profile,
  editProfile,
}) {
  const [tab, setTab] = useState(tabs[initial] ? initial : 'train')
  const [mode, setMode] = useState('strength'),
    [minutes, setMinutes] = useState(10)
  const [recovery, setRecovery] = useState(''),
    [extra, setExtra] = useState(false),
    [voice, setVoice] = useState(false)
  const [link, setLink] = useState(initial?.startsWith('activity:') ? initial.slice(9) : 'auto'),
    [showEval, setShowEval] = useState(false)
  const [timerMode, setTimerMode] = useState('recovery'),
    [timerMinutes, setTimerMinutes] = useState(5)
  const [reps, setReps] = useState(''),
    [swap, setSwap] = useState(false),
    [now, setNow] = useState(Date.now)
  const [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const { session: s, put, clear, error, setError } = useCoach(owner)
  const records = new Map((rawRecords ?? []).map((r) => [r.id, r]))
  for (const p of pending)
    if (!conflicts[p.p_mutation])
      records.set(p.p_id, { id: p.p_id, kind: p.p_kind, payload: p.p_payload, revision: p.p_revision })
  const all = [...records.values()].filter((r) => !r.payload.voided)
  const assessment = records.get(assessmentId)?.payload
  const health = all
    .filter((r) => r.kind === 'journal' && r.payload.healthType)
    .map((r) => ({ ...r.payload, type: r.payload.healthType, id: r.id }))
  const history = all
    .filter((r) => r.kind === 'activity')
    .flatMap((r) => r.payload.coachSessions ?? [])
    .filter((w) => modes[w.mode])
    .sort((a, b) => a.startedAt - b.startedAt)
  const targets = dayEntries(all, today).filter(
    (e) => e.record.payload.category === 'exercise' && ['pending', 'started'].includes(e.state),
  )
  const targetChoice =
    link === 'auto' ? (targets.length === 1 ? targets[0].record.id + '/' + targets[0].source : '') : link
  const eligible = progression(history, recovery)
  const phase = s?.steps[s.index]
  useEffect(() => {
    if (!s || s.finishing) return
    const tick = () => setNow(Date.now())
    const id = setInterval(tick, 500)
    window.addEventListener('pageshow', tick)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      window.removeEventListener('pageshow', tick)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [s])
  useEffect(() => () => window.speechSynthesis?.cancel(), [])
  async function action(fn) {
    if (lock.current) return false
    lock.current = true
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await fn()
      return true
    } catch (e) {
      setError(e.message || 'No se pudo guardar. Vuelve a intentarlo.')
      return false
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  async function store(type, data) {
    return action(async () => {
      if (!rawRecords) throw new Error('Conecta la cuenta para cargar sus registros.')
      const existing =
        type === 'assessment' ? (records.get(assessmentId) ?? { id: assessmentId, revision: 0 }) : undefined
      if (existing && pending.some((p) => p.p_id === existing.id))
        throw new Error('Espera a que se confirme la evaluación anterior.')
      await save('journal', { note: 'Registro privado de bienestar', ...data, healthType: type }, existing)
      setShowEval(false)
      setMessage('Guardado en este dispositivo.')
    })
  }
  function start(isTimer) {
    void action(async () => {
      if (!rawRecords || s !== null) throw new Error('Espera a que se carguen tus datos.')
      if (!isTimer && (assessment?.safety !== 'clear' || recovery !== 'bien'))
        throw new Error('Revisa la evaluación y cómo te sientes hoy.')
      if (!isTimer && assessment?.safety === 'clear' && !assessment.equipment)
        throw new Error('Vuelve a confirmar tu equipo disponible.')
      const duration = isTimer ? Number(timerMinutes) : minutes,
        selected = isTimer ? timerMode : mode
      const steps = isTimer
        ? [{ key: selected, seconds: duration * 60, phase: special[selected] }]
        : plan(mode, minutes, assessment.equipment, eligible && extra)
      if (!isTimer && targets.length > 1 && link === 'auto')
        throw new Error('Selecciona una actividad de la agenda o Nueva actividad.')
      const t = Date.now(),
        target = targets.find((e) => e.record.id + '/' + e.source === targetChoice)
      await put({
        id: crypto.randomUUID(),
        startedAt: t,
        day: dayAt(t),
        mode: selected,
        title: modes[selected] ?? special[selected],
        planned: duration,
        steps,
        index: 0,
        log: [],
        equipment: assessment?.equipment ?? [],
        clock: newClock(steps[0].seconds, t),
        target: !isTimer && target ? { id: target.record.id, source: target.source } : null,
      })
      setNow(t)
      setReps('')
      setSwap(false)
      if (voice && !isTimer) speak(exercises[steps[0].key][1], setError)
    })
  }
  async function disarm() {
    if (!s.alertId) return
    try {
      await cancel(owner, s.alertId)
    } catch {
      setMessage('No se confirmó la cancelación remota. El aviso anterior podría llegar.')
    }
  }
  function advance(endEarly = false) {
    void action(async () => {
      const t = Date.now(),
        entry = loggedPhase(s, t, reps)
      await disarm()
      const log = [...s.log, { ...entry, label: exercises[phase.key]?.[0] ?? s.title }]
      if (endEarly || s.index + 1 === s.steps.length) {
        await put({ ...s, alertId: null, log, endedAt: t, finishing: true, complete: !endEarly })
        window.speechSynthesis?.cancel()
      } else {
        const index = s.index + 1,
          next = s.steps[index]
        await put({ ...s, alertId: null, index, log, clock: newClock(next.seconds, t) })
        setNow(t)
        if (voice) speak(next.cue ?? exercises[next.key][1], setError)
      }
      setSwap(false)
      setReps('')
    })
  }
  function finish(event) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    void action(async () => {
      const mins = Number(f.get('minutes')),
        source = s.target?.source ?? s.day
      const record = s.target ? records.get(s.target.id) : records.get(s.id)
      if (s.target && (!record || record.payload.voided))
        throw new Error('La actividad vinculada cambió. Puedes guardarla como actividad independiente.')
      if (record && pending.some((p) => p.p_id === record.id))
        throw new Error('Espera la sincronización de la actividad vinculada antes de finalizar.')
      const base = record?.payload ?? {
        title: s.title,
        category: modes[s.mode] ? 'exercise' : s.mode === 'focus' ? 'work' : 'rest',
        planned: s.planned,
        day: s.day,
        repeat: false,
      }
      const workout = {
        id: s.id,
        day: s.day,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        title: s.title,
        mode: s.mode,
        complete: s.complete,
        minutes: mins,
        effort: f.get('effort') ? Number(f.get('effort')) : null,
        comfort: f.get('comfort'),
        log: s.log,
      }
      const payload = withOccurrence(
        {
          ...base,
          completed: { ...base.completed, [source]: (base.completed?.[source] ?? 0) + mins },
          coachSessions: [...(base.coachSessions ?? []), workout],
        },
        source,
        { state: s.target && !s.complete ? (base.occurrences?.[source]?.state ?? 'pending') : 'done' },
      )
      const saved = base.coachSessions?.some((w) => w.id === s.id)
      await finishCoach(
        owner,
        s,
        saved
          ? null
          : { kind: 'activity', id: record?.id ?? s.id, revision: record?.revision ?? 0, payload },
      )
      clear()
      await refresh()
      setTab(modes[s.mode] ? 'body' : 'timer')
      setMessage('Sesión registrada en la agenda.')
    })
  }
  const alert = error ? (
    <p className="notice" role="alert">
      {error}
    </p>
  ) : message ? (
    <p role="status">{message}</p>
  ) : null
  if (s?.finishing) {
    const measured = s.log.filter((e) => e.key !== 'rest').reduce((n, e) => n + e.ms, 0)
    return (
      <section className="coach-section">
        <h1>Revisar sesión</h1>
        {alert}
        <p>
          {s.title} · {s.complete ? 'Rutina terminada' : 'Finalización anticipada'}
        </p>
        <p>El temporizador contó {screenTime(measured)} en fases activas. Confirma cuánto realizaste.</p>
        <form className="coach-fields" onSubmit={finish}>
          <label>
            Minutos realizados
            <input
              required
              type="number"
              name="minutes"
              min="0"
              max="1440"
              defaultValue={Math.floor(measured / 60000)}
            />
          </label>
          {modes[s.mode] && (
            <>
              <label>
                Esfuerzo percibido (0–10, opcional)
                <input name="effort" type="number" min="0" max="10" />
              </label>
              <label>
                ¿Cómo terminaste?
                <select name="comfort" defaultValue="">
                  <option value="">Sin registrar</option>
                  <option value="bien">Cómodo</option>
                  <option value="fatiga">Fatiga alta</option>
                  <option value="dolor">Con molestias</option>
                </select>
              </label>
            </>
          )}
          <button className="primary" disabled={busy}>
            Guardar en la agenda
          </button>
        </form>
        {s.target && error && (
          <button onClick={() => action(() => put({ ...s, target: null }))}>
            Guardar como actividad independiente
          </button>
        )}
        <button
          onClick={() =>
            action(async () => {
              if (window.confirm('¿Descartar esta sesión sin registrarla?')) {
                await finishCoach(owner, s, null)
                clear()
              }
            })
          }
        >
          Descartar sesión
        </button>
      </section>
    )
  }
  if (s) {
    const time = remaining(s.clock, now),
      demo = exercises[phase.key]
    const alternatives = (
      phase.reps
        ? [
            'bend',
            'wall',
            ...(s.equipment.includes('chair') ? ['chair'] : []),
            ...(s.equipment.includes('weights') ? ['curl'] : []),
          ]
        : ['march', 'walk', 'shoulders']
    ).filter((k) => k !== phase.key)
    return (
      <section className="coach-player">
        <small>
          {s.title} · {s.index + 1} de {s.steps.length}
        </small>
        <h1>{demo?.[0] ?? s.title}</h1>
        <p>
          {phase.phase}
          {phase.set && ' · Serie ' + phase.set + ' de ' + phase.sets}
          {phase.reps && ' · Hasta ' + phase.reps + ' repeticiones'}
        </p>
        {demo && <Figure kind={phase.key} />}
        <strong className="coach-clock">{screenTime(time)}</strong>
        <p>{phase.cue ?? demo?.[1] ?? 'Puedes bloquear el dispositivo y volver al terminar.'}</p>
        {demo?.[2] && (
          <a href={demo[2]} target="_blank" rel="noreferrer">
            Ver técnica del NHS ↗
          </a>
        )}
        {phase.reps && (
          <label>
            Repeticiones realizadas (opcional)
            <input type="number" min="0" max="99" value={reps} onChange={(e) => setReps(e.target.value)} />
          </label>
        )}
        {!demo && pushAvailable() && s.clock.endAt && time > 0 && !s.alertId && (
          <button
            disabled={busy}
            onClick={() =>
              action(async () => {
                const id = crypto.randomUUID()
                await schedule(owner, id, s.clock.endAt, s.mode === 'focus' ? 'Concentración' : 'Descanso')
                try {
                  await put({ ...s, alertId: id })
                } catch (e) {
                  await cancel(owner, id)
                  throw e
                }
                setMessage('Aviso programado para este dispositivo.')
              })
            }
          >
            Avisarme al terminar
          </button>
        )}
        {alert}
        <div className="choices">
          <button
            disabled={busy || !time}
            onClick={() =>
              action(async () => {
                const t = Date.now()
                await disarm()
                await put({ ...s, alertId: null, clock: toggleClock(s.clock, t) })
                setNow(t)
              })
            }
          >
            {s.clock.endAt == null ? 'Reanudar' : 'Pausar'}
          </button>
          <button
            className="primary"
            disabled={busy || (reps !== '' && (!Number.isInteger(+reps) || +reps < 0 || +reps > 99))}
            onClick={() => advance()}
          >
            {s.index + 1 === s.steps.length ? 'Finalizar sesión' : 'Siguiente fase'}
          </button>
        </div>
        {s.steps[s.index + 1] && <small>Siguiente · {exercises[s.steps[s.index + 1].key]?.[0]}</small>}
        <div className="choices">
          {demo && phase.key !== 'rest' && (
            <button onClick={() => setSwap(!swap)}>Sustituir ejercicio</button>
          )}
          <button onClick={() => advance(true)} disabled={busy}>
            Terminar antes
          </button>
        </div>
        {swap && (
          <div className="choices">
            {alternatives.map((key) => (
              <button
                key={key}
                onClick={() =>
                  action(async () => {
                    const t = Date.now(),
                      steps = [...s.steps]
                    steps[s.index] = { ...phase, key, cue: null }
                    const left = remaining(s.clock, t),
                      clock = newClock(left / 1000, t)
                    if (s.clock.endAt == null) clock.endAt = null
                    await put({
                      ...s,
                      steps,
                      log: [...s.log, { ...loggedPhase(s, t, reps), label: demo[0] }],
                      clock,
                    })
                    setSwap(false)
                    setReps('')
                  })
                }
              >
                {exercises[key][0]}
              </button>
            ))}
          </div>
        )}
      </section>
    )
  }
  return (
    <div className="coach-home">
      <header>
        <small>Bienestar</small>
        <h1>Diego Coach</h1>
      </header>
      {alert}
      <nav className="section-nav" aria-label="Secciones de Coach">
        {Object.entries(tabs).map(([k, v]) => (
          <button
            key={k}
            aria-current={tab === k ? 'page' : undefined}
            onClick={() => {
              setTab(k)
              setMessage('')
            }}
          >
            {v}
          </button>
        ))}
      </nav>
      {tab === 'train' && (
        <>
          <section className="coach-section">
            <h2>Tu entrenamiento en casa</h2>
            <p>Elige cuánto tiempo quieres dedicar hoy. Puedes detenerte en cualquier momento.</p>
            <div className="choices">
              {Object.entries(modes).map(([k, v]) => (
                <button key={k} aria-pressed={mode === k} onClick={() => setMode(k)}>
                  {v}
                </button>
              ))}
            </div>
            <div className="choices">
              {[10, 20, 30, 45].map((m) => (
                <button key={m} aria-pressed={minutes === m} onClick={() => setMinutes(m)}>
                  {m} min
                </button>
              ))}
            </div>
            {!assessment || showEval ? (
              <Assessment current={assessment} save={(d) => store('assessment', d)} />
            ) : (
              <>
                <button onClick={() => setShowEval(true)}>Revisar evaluación y equipo</button>
                {assessment.safety !== 'clear' ? (
                  <p>
                    Consulta con un profesional que conozca tus limitaciones antes de iniciar esta rutina.
                  </p>
                ) : (
                  <>
                    <label>
                      ¿Cómo te sientes hoy?
                      <select
                        value={recovery}
                        onChange={(e) => {
                          setRecovery(e.target.value)
                          setExtra(false)
                        }}
                      >
                        <option value="">Elegir</option>
                        <option value="bien">Recuperado y sin molestias</option>
                        <option value="rest">Necesito descansar o tengo molestias</option>
                      </select>
                    </label>
                    {eligible && mode === 'strength' && (
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={extra}
                          onChange={(e) => setExtra(e.target.checked)}
                        />
                        Probar una repetición más. Tus dos últimas sesiones de fuerza fueron cómodas y de
                        esfuerzo moderado o menor.
                      </label>
                    )}
                    {targets.length > 0 && (
                      <label>
                        Vincular con mi agenda
                        <select
                          value={targetChoice || (link === 'auto' && targets.length > 1 ? 'auto' : 'new')}
                          onChange={(e) => setLink(e.target.value)}
                        >
                          {targets.length > 1 && <option value="auto">Elige una actividad</option>}
                          <option value="new">Nueva actividad</option>
                          {targets.map((e) => (
                            <option key={e.record.id + e.source} value={e.record.id + '/' + e.source}>
                              {e.title}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {'speechSynthesis' in window && (
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={voice}
                          onChange={(e) => setVoice(e.target.checked)}
                        />
                        Leer instrucciones en español
                      </label>
                    )}
                    <button
                      className="primary"
                      disabled={busy || s === undefined || recovery !== 'bien'}
                      onClick={() => start(false)}
                    >
                      Iniciar entrenamiento
                    </button>
                  </>
                )}
              </>
            )}
            <details>
              <summary>Ver ejercicios y distribución</summary>
              <ol>
                {plan(mode, minutes, assessment?.equipment, eligible && extra).map((p, i) => (
                  <li key={i}>
                    {p.phase} · {exercises[p.key][0]} · {screenTime(p.seconds * 1000)}
                  </li>
                ))}
              </ol>
            </details>
            <p className="muted">
              Detente si aparece dolor agudo, mareo o malestar. Ajusta el recorrido y la duración a tu
              comodidad.
            </p>
          </section>
          <button onClick={editProfile}>
            {profile ? 'Confirmar mis datos de perfil' : 'Abrir mi perfil privado'}
          </button>
        </>
      )}
      {tab === 'body' && <Body {...{ rows: health, workouts: history, today, store }} />}
      {tab === 'food' && <Food {...{ rows: health, today, store }} />}
      {tab === 'timer' && (
        <section className="coach-section">
          <h2>Tiempo para ti</h2>
          <div className="choices">
            {Object.entries(special).map(([k, v]) => (
              <button
                key={k}
                aria-pressed={timerMode === k}
                onClick={() => {
                  setTimerMode(k)
                  setTimerMinutes(k === 'focus' ? 25 : 5)
                }}
              >
                {v}
              </button>
            ))}
          </div>
          <label>
            Minutos
            <input
              type="number"
              min="1"
              max="180"
              value={timerMinutes}
              onChange={(e) => setTimerMinutes(e.target.value)}
            />
          </label>
          <button
            className="primary"
            disabled={
              busy ||
              s === undefined ||
              !Number.isInteger(+timerMinutes) ||
              timerMinutes < 1 ||
              timerMinutes > 180
            }
            onClick={() => start(true)}
          >
            Iniciar temporizador
          </button>
          <p>
            Al volver, Diego recupera el tiempo restante. Para recibir un aviso con la pantalla bloqueada
            debes activar y programar Web Push.
          </p>
        </section>
      )}
      {tab === 'alerts' && <PushPanel owner={owner} />}
    </div>
  )
}
