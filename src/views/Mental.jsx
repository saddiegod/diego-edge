import { useState } from 'react'
import { addDays, dayLabel, minutesLabel, weekOf } from '../domain/dates.js'
import { CATEGORIES, isScheduled, readiness, weekTotals } from '../domain/planning.js'
import { TimeRow } from './Dashboard.jsx'
import { Card, Empty, Icon, PageHeading } from './ui.jsx'

export function Mental({ today, records, habits, settings, open }) {
  const [week, setWeek] = useState(0)
  const selectedDay = addDays(today, week * 7)
  const [start] = weekOf(selectedDay)
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index))
  const activities = records.filter(({ kind }) => kind === 'activity')
  const sessions = records.filter(({ kind }) => kind === 'session')
  const latest = records.filter(({ kind }) => kind === 'checkin')
  const notes = records.filter(({ kind }) => kind === 'journal')
  const totals = weekTotals(selectedDay, activities, sessions)
  const legacyJournal = habits?.find(({ id }) => id === 'journal')?.note
  return <>
    <PageHeading title="Mental" subtitle="Organiza tu semana y registra cómo llegas a cada sesión." />
    <div className="dashboard-grid">
      <Card title="Semana" icon="sessions" className="full-width" action={<button className="text-button" onClick={() => open('activity', { day: selectedDay })}>Añadir actividad</button>}>
        <div className="week-toolbar">
          <button aria-label="Semana anterior" onClick={() => setWeek(week - 1)}>←</button>
          <strong>{dayLabel(days[0])} – {dayLabel(days[6])}</strong>
          <button aria-label="Semana siguiente" onClick={() => setWeek(week + 1)}>→</button>
          {week !== 0 && <button onClick={() => setWeek(0)}>Esta semana</button>}
        </div>
        <div className="week-grid">
          {days.map((day) => {
            const items = activities.filter(({ payload }) => isScheduled(payload, day))
            return <section className={day === today ? 'week-day current-day' : 'week-day'} key={day} aria-label={dayLabel(day)}>
              <h3>{dayLabel(day)}</h3>
              {items.length ? <ul className="plain-list">{items.map((record) => <li key={record.id}>
                <button className="text-button schedule-title" onClick={() => open('activity', { existing: record })}>{record.payload.title}</button>
                <span>{CATEGORIES[record.payload.category]} · {minutesLabel(record.payload.planned)}</span>
                {record.payload.category !== 'poker' && <button className="text-button" onClick={() => open('activity', { existing: record, activityDay: day })}>
                  {record.payload.completed?.[day] != null ? 'Realizado · ' + minutesLabel(record.payload.completed[day]) : 'Registrar tiempo'}
                </button>}
              </li>)}</ul> : <p className="muted">Sin plan</p>}
            </section>
          })}
        </div>
      </Card>
      <Card title="Tiempo y límites" icon="time" action={<button className="text-button" onClick={() => open('settings')}>Editar límite</button>}>
        <TimeRow label="Póker" actual={totals.poker.actual} reference={settings.limit} limit />
        {totals.poker.planned > 0 && <p className="muted">Póker planificado · {minutesLabel(totals.poker.planned)}</p>}
        {Object.entries(totals).filter(([kind, total]) => kind !== 'poker' && (total.planned || total.actual)).map(([kind, total]) =>
          <TimeRow key={kind} label={CATEGORIES[kind]} actual={total.actual} reference={total.planned} />)}
      </Card>
      <Card title="Estado antes de jugar" icon="mental" action={<button className="text-button" onClick={() => open('checkin')}>Nuevo registro</button>}>
        {latest.length ? <ul className="plain-list">{latest.slice(0, 7).map((record) =>
          <li key={record.id}><button className="record-button" onClick={() => open('checkin', { existing: record })}>
            <span><strong>{record.payload.day}{record.payload.sleep != null && ' · ' + record.payload.sleep + ' h de sueño'}</strong>
              <span>{readiness(record.payload.flags)}</span></span><Icon name="arrow" size={16} />
          </button></li>)}</ul> : <Empty>Registra sueño, concentración y señales de riesgo.</Empty>}
      </Card>
      <Card title="Diario" icon="note" action={<button className="text-button" onClick={() => open('journal')}>Añadir nota</button>}>
        {notes.length ? <ul className="plain-list">{notes.map((record) =>
          <li key={record.id}><button className="record-button" onClick={() => open('journal', { existing: record })}>
            <span><strong>{record.payload.day}</strong><span className="note-preview">{record.payload.note}</span></span><Icon name="arrow" size={16} />
          </button></li>)}</ul> : <Empty>Tu diario está vacío.</Empty>}
        {legacyJournal && <details className="disclosure"><summary>Leer nota del diario anterior</summary><p className="note-preview">{legacyJournal}</p></details>}
      </Card>
      <Card title="Pausa sin pantalla" icon="time">
        <p>Levántate, aparta la vista de la pantalla y camina brevemente si puedes. Elige un momento que te permita hacer la pausa con calma.</p>
        <p className="subtle-line">Un metaanálisis encontró mejoras pequeñas en fatiga y vigor, con resultados variables en rendimiento.</p>
        <p className="subtle-line"><a href="https://doi.org/10.1371/journal.pone.0272460" target="_blank" rel="noreferrer">Albulescu y colaboradores (2022)</a></p>
      </Card>
    </div>
  </>
}
