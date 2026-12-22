import { Capture } from './Capture.jsx'
import { timeline } from './context.js'
import { useState } from 'react'
import { addDays, weekOf } from '../domain/dates.js'
import { dayEntries, withOccurrence } from '../domain/personal.js'
import { upcoming, cash } from '../life/model.js'
import { Icon, Dialog } from '../views/ui.jsx'

export function Day({ today, clock, records, save, rows, go, memory, update, text, setText }) {
  const [date, pick] = useState(null)
  const dateKey = date || today
  const [editor, edit] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const events = dayEntries(records, dateKey)
  const due = upcoming(rows).filter((x) =>
    dateKey === today ? x.due <= addDays(today, 3) : x.due === dateKey,
  )
  const recent = timeline(records).filter((x) => x.day === dateKey && x.tag !== 'Agenda')
  const project = rows.find((x) => x.type === 'project' && !x.done && x.action && !due.includes(x))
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
        editor.record,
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
        <div className="now">
          <span>{clock}</span>
          <i
            style={{ '--progress': (Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3))) / 14.4 + '%' }}
          />
        </div>
      ) : (
        <button className="back" onClick={() => pick(null)}>
          Volver a hoy
        </button>
      )}
      <Capture {...{ records, rows, memory, update, go, text, setText, today, dateKey }} />
      {memory.birthday === dateKey.slice(5) && <p>Cumpleaños · {memory.name}</p>}
      {due.map((x) => (
        <button
          className="row"
          key={x.id}
          onClick={() => go({ project: 'Proyectos', order: 'Compras', bill: 'Dinero' }[x.type], x.currency)}
        >
          {x.title}
          <span>
            {x.due} {x.amount != null ? cash(x.amount, x.currency) : ''} ↗
          </span>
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
      {dateKey === today && project && events.length < 3 && (
        <button className="row" onClick={() => go('Proyectos')}>
          {project.title}
          <span>{project.action} ↗</span>
        </button>
      )}
      {recent.length > 0 && (dateKey !== today || clock >= '18:00' || !events.length) && (
        <button className="row" onClick={() => go('Cronología')}>
          <div>
            <small>
              {recent.length} · {recent[0].tag}
            </small>
            {String(recent[0].title).slice(0, 48)}
          </div>
          <span>↗</span>
        </button>
      )}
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
