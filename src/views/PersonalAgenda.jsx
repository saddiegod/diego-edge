import { useState } from 'react'
import { dayLabel, minutesLabel } from '../domain/dates.js'
import { categoryKey, categoryLabel, weekTotals } from '../domain/planning.js'
import { calendarDays, dayEntries, overlaps, shiftCalendar, withOccurrence } from '../domain/personal.js'
import { TimeRow } from './Dashboard.jsx'
import { Card, Dialog, Empty, Icon, PageHeading, TextField } from './ui.jsx'

const states = { pending: 'Pendiente', started: 'En curso', done: 'Hecha', skipped: 'Omitida' }
export function DayList({ entries, detail, update, pending }) {
  return <ul className="day-list">{entries.map(e => <li key={e.record.id + e.source}>
    <button className={'day-check ' + e.state} aria-label={(e.state === 'done' ? 'Reabrir ' : 'Completar ') + e.title}
      disabled={pending.has(e.record.id)} onClick={() => update(e, { state: e.state === 'done' ? 'pending' : 'done' })}>
      <span aria-hidden="true">{e.state === 'done' ? '✓' : e.state === 'skipped' ? '−' : ''}</span>
    </button>
    <button className="day-item" disabled={pending.has(e.record.id)} onClick={() => detail(e)}><strong>{e.title}</strong>
      <small>{[e.allDay ? 'Todo el día' : e.time || 'Sin horario', categoryLabel(categoryKey(e.record.payload)), minutesLabel(e.planned), e.state !== 'pending' && states[e.state]].filter(Boolean).join(' · ')}</small>
    </button>{e.priority && <span className="priority-mark" aria-label="Prioridad">◆</span>}
  </li>)}</ul>
}

export function OccurrenceDialog({ entry, close, open, persist, pending }) {
  const { record, source } = entry
  const [mode, setMode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    const data = new FormData(event.currentTarget)
    const action = event.nativeEvent.submitter.value
    try {
      const patch = action === 'move' ? { day: data.get('day'), time: data.get('time') } :
        action === 'replace' ? { title: data.get('name').trim() } : { state: action }
      if (action === 'replace' && !patch.title) throw new Error('Escribe el nombre de la actividad.')
      await persist(record, withOccurrence(record.payload, source, patch))
      close()
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <Dialog title={entry.title} close={close}><form className="editor" onSubmit={submit}>
    <p>{dayLabel(entry.day)} · {entry.time || 'Sin horario'} · {states[entry.state]}</p>
    <p className="muted">{minutesLabel(entry.planned)} planificados{entry.actual != null && ' · Realizado · ' + minutesLabel(entry.actual)}</p>
    {record.payload.note && <p>{record.payload.note}</p>}
    <fieldset disabled={busy || pending.has(record.id)} className="occurrence-controls">
      <div className="choices">
        <button className="primary" value={entry.state === 'done' ? 'pending' : 'done'}>{entry.state === 'done' ? 'Reabrir' : 'Completar'}</button>
        <button value={entry.state === 'skipped' ? 'pending' : 'skipped'}>{entry.state === 'skipped' ? 'Recuperar' : 'Omitir hoy'}</button>
        {record.payload.category !== 'poker' && <button type="button" onClick={() => { close(); open('activity', { existing: record, activityDay: source }) }}>Registrar tiempo</button>}
        <button type="button" onClick={() => setMode('move')}>Reprogramar</button><button type="button" onClick={() => setMode('replace')}>Sustituir</button>
      </div>
      {mode === 'move' && <div className="reschedule"><TextField label="Nueva fecha" name="day" required type="date" defaultValue={entry.day} />
        <TextField label="Nueva hora" name="time" type="time" defaultValue={entry.time} /><button value="move">Guardar reprogramación</button></div>}
      {mode === 'replace' && <div className="reschedule"><TextField label="Actividad sustituta" name="name" required maxLength="120" /><button value="replace">Guardar sustitución</button></div>}
      <div className="button-row"><button type="button" onClick={() => { close(); open('activity', { existing: record }) }}>{record.payload.repeat ? 'Editar serie' : 'Editar actividad'}</button>
        <button type="button" onClick={() => {
          close()
          open('activity', { prefill: { title: entry.title, day: entry.day, time: entry.time, category: record.payload.category,
            planned: entry.planned, customCategory: record.payload.customCategory, note: record.payload.note, priority: entry.priority, allDay: entry.allDay } })
        }}>Duplicar</button></div>
    </fieldset>{error && <p role="alert">{error}</p>}
  </form></Dialog>
}

export function PersonalAgenda({ today, records, open, routine, detail, update, pending, initialView, settings }) {
  const [view, setView] = useState(initialView === 'day' ? 'day' : 'week')
  const [anchor, setAnchor] = useState(today)
  const days = calendarDays(anchor, view)
  const totals = weekTotals(anchor, records.filter(r => r.kind === 'activity'), records.filter(r => r.kind === 'session'))
  const labels = { day: 'Vista diaria', week: 'Vista semanal', month: 'Vista mensual' }
  return <><PageHeading title="Agenda" subtitle="Tus actividades, hábitos y rutinas." />
    <div className="personal-toolbar"><div className="period-switch">{Object.entries(labels).map(([key, label]) =>
      <button key={key} aria-pressed={key === view} onClick={() => setView(key)}>{label}</button>)}</div>
      <div className="choices"><button onClick={() => routine(anchor)}>Mis rutinas</button><button onClick={() => open('activity', { day: anchor, habit: true })}>Crear hábito</button>
        <button className="primary" onClick={() => open('activity', { day: anchor })}>Añadir actividad</button></div>
    </div>
    <div className="week-toolbar"><button aria-label="Periodo anterior" onClick={() => setAnchor(shiftCalendar(anchor, view, -1))}>←</button>
      <strong>{view === 'month' ? new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(anchor + 'T12:00Z')) :
        dayLabel(days[0]) + (view === 'week' ? ' – ' + dayLabel(days.at(-1)) : '')}</strong>
      <button aria-label="Periodo siguiente" onClick={() => setAnchor(shiftCalendar(anchor, view, 1))}>→</button>
      {anchor !== today && <button onClick={() => setAnchor(today)}>Volver a hoy</button>}
    </div>
    {view === 'month' ? <div className="month-grid">{['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map(d => <small key={d}>{d}</small>)}
      {days.map((day, i) => { const n = dayEntries(records, day).length
        return <button key={day} aria-label={dayLabel(day) + ' · ' + n + ' actividades'} aria-current={day === today ? 'date' : undefined}
          style={!i ? { gridColumnStart: (new Date(day + 'T12:00Z').getUTCDay() + 6) % 7 + 1 } : undefined}
          onClick={() => { setAnchor(day); setView('day') }}>{Number(day.slice(-2))}{n > 0 && <small>{n}</small>}</button> })}
    </div> : <div className={'personal-days ' + view}>{days.map(day => {
      const entries = dayEntries(records, day)
      const planned = entries.reduce((n, e) => n + e.planned, 0)
      const actual = entries.filter(e => e.actual != null)
      return <section key={day} className={'agenda-date' + (day === today ? ' current' : '')}>
        <header><h2>{dayLabel(day)}</h2><button className="icon-button" aria-label={'Añadir actividad ' + dayLabel(day)} onClick={() => open('activity', { day })}><Icon name="plus" size={16} /></button></header>
        {entries.length ? <><DayList {...{ entries, detail, update, pending }} />
          <small>{minutesLabel(planned)} planificados{actual.length > 0 && ' · ' + minutesLabel(actual.reduce((n, e) => n + e.actual, 0)) + ' registrados'}</small></> : <Empty>Sin actividades.</Empty>}
        {overlaps(entries) && <p className="attention">Hay horarios que coinciden.</p>}
        {view === 'day' && <div className="choices">{[['Mañana', '08:00'], ['Tarde', '14:00'], ['Noche', '19:00']].map(([label, time]) =>
          <button key={label} onClick={() => open('activity', { day, time })}>+ {label}</button>)}</div>}
      </section>
    })}</div>}
    <Card title="Tiempo de la semana" icon="time" className="weekly-time" action={<button className="text-button" onClick={() => open('settings')}>Editar límite</button>}>
      <TimeRow label="Póker" actual={totals.poker.actual} reference={settings.limit} limit />
      {totals.poker.planned > 0 && <p className="muted">Póker planificado · {minutesLabel(totals.poker.planned)}</p>}
      {Object.entries(totals).filter(([key, total]) => key !== 'poker' && (total.planned || total.actual)).map(([key, total]) =>
        <TimeRow key={key} label={categoryLabel(key)} actual={total.actual} reference={total.planned} />)}
    </Card>
  </>
}
