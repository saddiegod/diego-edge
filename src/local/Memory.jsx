import { useState } from 'react'
import { patterns, timeline, periodOf } from './context.js'
import { cash } from '../life/model.js'
const fields = {
  name: 'Nombre',
  birthday: 'Cumpleaños · MM-DD',
  city: 'Ciudad',
  school: 'Universidad',
  degree: 'Carrera',
  goal: 'Meta académica',
  primary: 'Moneda principal',
  secondary: 'Segunda moneda',
  banks: 'Instituciones',
  web: 'Sitio',
  projects: 'Proyectos',
  interests: 'Intereses',
  style: 'Estilo',
  extra: 'Otros datos',
}
export function Memory({ memory, rows, update }) {
  const [draft, set] = useState(memory)
  const [message, notify] = useState('')
  async function load(e) {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    try {
      const data = JSON.parse(await file.text())
      if (
        data.format !== 'diego-profile-1' ||
        !data.memory ||
        Array.isArray(data.memory) ||
        typeof data.memory !== 'object' ||
        !Object.keys(data.memory).every(
          (k) => Object.hasOwn(fields, k) && typeof data.memory[k] === 'string',
        )
      )
        throw Error()
      set({ ...draft, ...data.memory })
      notify('Revisa y guarda el perfil.')
    } catch {
      notify('Perfil no válido.')
    }
  }
  const recurring = patterns(rows)
  return (
    <>
      <h1>Memoria</h1>
      <label className="row file">
        Importar perfil <span>JSON ↗</span>
        <input type="file" accept=".json,application/json" onChange={load} />
      </label>
      {message && <p role="status">{message}</p>}
      <form
        className="editor life-form"
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            if (draft.birthday && !/^\d{2}-\d{2}$/.test(draft.birthday)) throw Error('Usa MM-DD.')
            if (draft.primary && !['USD', 'MXN'].includes(draft.primary)) throw Error('Elige MXN o USD.')
            if (draft.goal && !(Number(draft.goal) >= 0 && Number(draft.goal) <= 10))
              throw Error('Meta de 0 a 10.')
            await update((s) => ({ ...s, memory: draft }))
            notify('Perfil guardado.')
          } catch (err) {
            notify(err.message)
          }
        }}
      >
        <details open={draft !== memory}>
          <summary>Datos y preferencias</summary>
          {Object.entries(fields).map(([key, label]) => {
            const Field = ['banks', 'projects', 'interests', 'extra'].includes(key) ? 'textarea' : 'input'
            return (
              <label key={key}>
                {label}
                <Field
                  value={draft[key] || ''}
                  onChange={(e) => set({ ...draft, [key]: e.target.value })}
                />
              </label>
            )
          })}
        </details>
        <button className="primary">Guardar perfil</button>
      </form>
      {recurring.length > 0 && (
        <>
          <h3>Posibles gastos recurrentes</h3>
          {recurring.map((x, i) => (
            <p key={i}>
              {x.name} · {cash(x.amount, rows.find((r) => r.id === x.account)?.currency)} · {x.months.size}{' '}
              meses
            </p>
          ))}
        </>
      )}
      <button
        className="back"
        onClick={async () => {
          if (confirm('¿Borrar solo el perfil local?')) {
            try {
              const empty = {}
              await update((s) => ({ ...s, memory: empty }))
              set(empty)
              notify('Perfil eliminado.')
            } catch (err) {
              notify(err.message)
            }
          }
        }}
      >
        Borrar perfil
      </button>
    </>
  )
}
export function Archive({ records, legacy }) {
  const [scale, set] = useState('Día')
  const [query, search] = useState('')
  const groups = new Map()
  for (const item of timeline(records, legacy)) {
    if (!(item.title + ' ' + item.tag).toLowerCase().includes(query.toLowerCase())) continue
    const key = periodOf(item.day, scale)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  }
  return (
    <>
      <h1>Cronología</h1>
      <input
        type="search"
        placeholder="Buscar recuerdos"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="life-controls">
        {['Día', 'Semana', 'Mes', 'Año'].map((s) => (
          <button key={s} aria-pressed={s === scale} onClick={() => set(s)}>
            {s}
          </button>
        ))}
      </div>
      {[...groups].map(([key, items], i) => (
        <details key={scale + key} open={i === 0}>
          <summary>
            {scale === 'Semana' ? 'Semana del ' : ''}
            {key} · {items.length}
          </summary>
          {items.map((x) => (
            <div className="moment" key={x.id}>
              <small>
                {x.tag} · {x.day}
              </small>
              <div>
                {x.title} {x.amount}
              </div>
            </div>
          ))}
        </details>
      ))}
    </>
  )
}
