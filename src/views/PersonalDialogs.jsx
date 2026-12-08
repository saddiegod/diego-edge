import { useState } from 'react'
import { CATEGORIES } from '../domain/planning.js'
import { cardNames, dayDraft, dayStyles, defaultRoutine, layoutOf, routineNames } from '../domain/personal.js'
import { Dialog, Field, Options, TextField } from './ui.jsx'

function useSubmit(action) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try { await action(new FormData(event.currentTarget), event.nativeEvent.submitter?.value) }
    catch (err) { setError(err.message || 'No se pudo guardar.'); }
    finally { setBusy(false) }
  }
  return { busy, error, submit }
}

export function ProfileDialog({ data = {}, commit, close }) {
  const { busy, error, submit } = useSubmit(async form => {
    const values = Object.fromEntries([...form].map(([k, v]) => [k, v.trim()]))
    for (const key of ['age', 'height', 'weight', 'goalWeight']) {
      if (values[key]) values[key] = String(Number(values[key]))
    }
    await commit('profile', values)
    close()
  })
  return <Dialog title="Mi perfil privado" close={close}><form className="editor" onSubmit={submit}>
    <p className="muted">Elige qué guardar en tu cuenta. Puedes dejar cualquier campo vacío o borrarlo después.</p>
    <TextField label="¿Cómo te llamamos?" name="name" autoComplete="given-name" maxLength="60" defaultValue={data.name} />
    <details className="disclosure"><summary>Mis datos y objetivo opcionales</summary>
      <div className="form-grid">{[['age', 'Edad (años)', 1, 125, 1], ['height', 'Estatura (cm)', 30, 280, 0.1],
        ['weight', 'Peso (kg)', 1, 600, 0.1], ['goalWeight', 'Objetivo modificable (kg)', 1, 600, 0.1]].map(([key, label, min, max, step]) =>
        <TextField key={key} label={label} name={key} type="number" min={min} max={max} step={step} defaultValue={data[key]} />)}</div>
      <TextField label="¿Qué te gustaría cuidar?" maxLength="240" name="goal" defaultValue={data.goal} />
    </details>
    {error && <p role="alert">{error}</p>}<button disabled={busy} className="primary">Guardar perfil</button>
  </form></Dialog>
}

export function LayoutDialog({ data, commit, close }) {
  const [layout, setLayout] = useState(() => layoutOf(data))
  const { busy, error, submit } = useSubmit(async () => { await commit('layout', layout); close() })
  function move(i, n) {
    const order = [...layout.order]
    ;[order[i], order[n]] = [order[n], order[i]]
    setLayout({ ...layout, order })
  }
  return <Dialog title="Personalizar Hoy" close={close}><form className="editor" onSubmit={submit}>
    {layout.order.map((key, i) => <div className="layout-option" key={key}>
      <label className="check"><input type="checkbox" checked={!layout.hidden.includes(key)} onChange={e =>
        setLayout({ ...layout, hidden: e.target.checked ? layout.hidden.filter(k => k !== key) : [...layout.hidden, key] })} />{cardNames[key]}</label>
      <button type="button" aria-label={'Subir ' + cardNames[key]} disabled={!i} onClick={() => move(i, i - 1)}>↑</button>
      <button type="button" aria-label={'Bajar ' + cardNames[key]} disabled={i === layout.order.length - 1} onClick={() => move(i, i + 1)}>↓</button>
    </div>)}{error && <p role="alert">{error}</p>}<button className="primary" disabled={busy}>Guardar distribución</button>
  </form></Dialog>
}

function RoutineForm({ id, stored, day, commit, apply, close }) {
  const [routine, setRoutine] = useState(() => stored ?? defaultRoutine(id))
  const [date, setDate] = useState(day)
  const { busy, error, submit } = useSubmit(async (_, mode) => {
    const value = { name: routine.name.trim(), steps: routine.steps.map(s => ({ ...s, title: s.title.trim() })) }
    if (!value.name || value.steps.some(s => !s.title)) throw new Error('Escribe un nombre para cada actividad y para la plantilla.')
    if (mode === 'apply') await apply(id, value, date, stored)
    else await commit(id, value)
    close()
  })
  function edit(slot, change) {
    setRoutine({ ...routine, steps: routine.steps.map(step => step.slot === slot ? { ...step, ...change } : step) })
  }
  return <form className="editor" onSubmit={submit}>
    <Field label="Preparar un borrador"><select value="" onChange={event => setRoutine(dayDraft(event.target.value))}>
      <option value="" disabled>Elegir una base editable</option>
      {dayStyles.map(style => <option key={style}>{style}</option>)}
    </select></Field>
    <p className="muted">Elige una base para reemplazar los pasos del borrador. Revisa antes de guardar. Para gimnasio a las 7:00, considera acostarte la víspera a las 22:15.</p>
    <TextField label="Nombre de la rutina" maxLength="60" required value={routine.name} onChange={e => setRoutine({ ...routine, name: e.target.value })} />
    {routine.steps.map((s, index) => <fieldset className="routine-step" key={s.slot}><legend>Actividad {index + 1}</legend>
      <TextField label="Actividad" maxLength="120" required value={s.title} onChange={e => edit(s.slot, { title: e.target.value })} />
      <div className="form-grid">
        <TextField label="Minutos" type="number" min="1" max="1440" required value={s.planned} onChange={e => edit(s.slot, { planned: e.target.value === '' ? '' : Number(e.target.value) })} />
        <TextField label="Hora opcional" type="time" value={s.time} onChange={e => edit(s.slot, { time: e.target.value })} />
        <Field label="Categoría"><select value={s.category} onChange={e => edit(s.slot, { category: e.target.value })}><Options values={CATEGORIES} /></select></Field>
      </div>
      <div className="layout-option"><label className="check"><input type="checkbox" checked={s.priority} onChange={e => edit(s.slot, { priority: e.target.checked })} />Prioridad</label>
        <button type="button" onClick={() => setRoutine({ ...routine, steps: routine.steps.filter(x => x.slot !== s.slot) })}>Quitar</button></div>
    </fieldset>)}
    <button type="button" disabled={routine.steps.length >= 30} onClick={() => setRoutine({ ...routine, steps: [...routine.steps,
      { slot: crypto.randomUUID(), title: '', category: 'personal', planned: 10, time: '', priority: false }] })}>Añadir paso</button>
    <TextField label="Fecha de aplicación" required type="date" value={date} onChange={e => setDate(e.target.value)} />
    <p className="muted">Aplicar guarda esta plantilla y añade sus actividades a la fecha elegida. Puedes ajustar cada actividad desde Agenda.</p>
    {error && <p role="alert">{error}</p>}<footer className="dialog-actions">
      <button value="save" disabled={busy}>Solo guardar plantilla</button><button value="apply" className="primary" disabled={busy || !routine.steps.length}>Aplicar rutina</button>
    </footer>
  </form>
}
export function RoutineDialog({ documents, ...props }) {
  const [id, setId] = useState('minimal')
  return <Dialog title="Mis rutinas" close={props.close}>
    <div className="period-switch">{Object.keys(routineNames).map(key => <button key={key} aria-pressed={key === id} onClick={() => setId(key)}>{routineNames[key]}</button>)}</div>
    <RoutineForm key={id} id={id} stored={documents[id]?.payload.data} {...props} />
  </Dialog>
}
