import { useState } from 'react'
import { addDays, weekOf } from '../domain/dates.js'
import { dayEntries, withOccurrence } from '../domain/personal.js'
import { upcoming, cash } from '../life/model.js'
import { Icon, Dialog } from '../views/ui.jsx'

function Dial({ clock }) {
  const [hour, minute] = clock.split(':').map(Number)
  const progress = (hour + minute / 60) / 24
  return (
    <div className="dial">
      <svg viewBox="0 0 340 154" aria-hidden="true">
        {Array.from({ length: 97 }, (_, i) => (
          <path
            key={i}
            transform={'rotate(' + ((i / 96) * 150 - 75) + ' 170 174)'}
            d={'M170 9v' + (i % 4 ? 6 : 14)}
            stroke={i / 96 <= progress ? '#dac49a' : '#41423f'}
            strokeWidth="1.4"
          />
        ))}
        <circle
          cx="170"
          cy="17"
          r="5"
          fill="#f7deb1"
          transform={'rotate(' + (progress * 150 - 75) + ' 170 174)'}
        />
      </svg>
      <time>{clock}</time>
      <small>CDMX</small>
    </div>
  )
}
export function Day({ today, clock, records, save, rows, go }) {
  const [date, pick] = useState(null)
  const dateKey = date || today
  const [editor, edit] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const events = dayEntries(records, dateKey)
  const due = upcoming(rows).filter((x) => (dateKey === today ? x.due <= today : x.due === dateKey))
  const week = weekOf(dateKey)[0]
  async function submit(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    if (!data.title.trim()) return
    setBusy(true)
    try {
      const base = editor.record?.payload
      await save(
        'activity',
        base
          ? withOccurrence(base, editor.source, data)
          : { ...data, category: 'personal', planned: 0, completed: {}, repeat: false },
      )
      edit(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <header className="dayhead">
        <div>
          <small>
            {new Date(dateKey + 'T12:00Z').toLocaleDateString('es-MX', {
              month: 'long',
              year: 'numeric',
              timeZone: 'UTC',
            })}
          </small>
          <h1>
            {dateKey === today
              ? 'Hoy'
              : new Date(dateKey + 'T12:00Z').toLocaleDateString('es-MX', {
                  weekday: 'long',
                  timeZone: 'UTC',
                })}
          </h1>
        </div>
        <label className="calendar">
          <Icon name="sessions" />
          <input
            aria-label="Ir a fecha"
            type="date"
            value={dateKey}
            onChange={(e) => pick(e.target.value)}
          />
        </label>
      </header>
      <div className="week">
        {Array.from('LMXJVSD', (letter, i) => {
          const d = addDays(week, i)
          return (
            <button key={d} aria-pressed={d === dateKey} onClick={() => pick(d === today ? null : d)}>
              {letter}
              <b>{Number(d.slice(-2))}</b>
            </button>
          )
        })}
      </div>
      {dateKey === today ? (
        <Dial clock={clock} />
      ) : (
        <button className="back" onClick={() => pick(null)}>
          Volver a hoy
        </button>
      )}
      {due.map((x) => (
        <button
          className="row"
          key={x.id}
          onClick={() => go({ project: 'Proyectos', order: 'Compras', bill: 'Dinero' }[x.type], x.currency)}
        >
          {x.title}
          <span>{x.amount != null ? cash(x.amount, x.currency) : x.due} ↗</span>
        </button>
      ))}
      {events.map((x) => (
        <div className="task" key={x.record.id + x.source}>
          <button
            aria-label={x.state === 'done' ? 'Reabrir' : 'Completar'}
            onClick={() =>
              save(
                'activity',
                withOccurrence(x.record.payload, x.source, {
                  state: x.state === 'done' ? 'pending' : 'done',
                }),
                x.record,
              ).catch((e) => setError(e.message))
            }
          >
            {x.state === 'done' ? '✓' : '○'}
          </button>
          <button className="row" onClick={() => edit(x)}>
            <span style={x.state === 'done' ? { textDecoration: 'line-through' } : {}}>{x.title}</span>
            <time>{x.time}</time>
          </button>
        </div>
      ))}
      <button className="add" onClick={() => edit({})}>
        <Icon name="plus" /> Pendiente
      </button>
      {error && !editor && <p role="alert">{error}</p>}
      {editor && (
        <Dialog title="Pendiente" close={() => edit(null)}>
          <form className="editor" onSubmit={submit}>
            <input
              required
              maxLength={120}
              name="title"
              aria-label="Pendiente"
              placeholder="¿Qué tienes en mente?"
              autoFocus
              defaultValue={editor.title}
            />
            <input aria-label="Fecha" type="date" required name="day" defaultValue={dateKey} />
            <input aria-label="Hora" type="time" name="time" defaultValue={editor.time} />
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="primary">
              Guardar
            </button>
          </form>
        </Dialog>
      )}
    </>
  )
}
