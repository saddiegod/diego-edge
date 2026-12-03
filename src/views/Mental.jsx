import { useState } from 'react'
import { addDays, dayLabel, minutesLabel, weekOf } from '../domain/dates.js'
import { categoryKey, categoryLabel, isScheduled, readiness, weekTotals } from '../domain/planning.js'
import { Protocols, ProgressReport } from './Wellbeing.jsx'
import { TimeRow } from './Dashboard.jsx'
import { Card, Empty, Icon, PageHeading } from './ui.jsx'

export function Mental({ today, records, habits, settings, model, open }) {
  const [week, setWeek] = useState(0)
  const [view, setView] = useState(settings.calendarView === 'day' ? 'day' : 'week')
  const [day, setDay] = useState(today)
  const selectedDay = addDays(today, week * 7)
  const [start] = weekOf(selectedDay)
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index))
  const activities = records.filter(({ kind }) => kind === 'activity')
  const sessions = records.filter(({ kind }) => kind === 'session')
  const latest = records.filter(({ kind }) => kind === 'checkin')
  const notes = records.filter(({ kind }) => kind === 'journal')
  const currentHabits = activities.filter(({ payload }) => payload.habit && isScheduled(payload, today))
  const reviewed = sessions.filter(({ payload }) => payload.review && payload.endedAt)
  const rest = [...latest].sort((a, b) => a.payload.day.localeCompare(b.payload.day)).slice(-7)
  const totals = weekTotals(selectedDay, activities, sessions)
  const legacyJournal = habits?.find(({ id }) => id === 'journal')?.note
  function activityList(items, day) {
    return <ul className="plain-list agenda-events">{items.map((record) => <li key={record.id}>
      <button className="text-button schedule-title" onClick={() => open('activity', { existing: record })}>{record.payload.title}</button>
      <span>{record.payload.time && record.payload.time + ' · '}{categoryLabel(categoryKey(record.payload))} · {minutesLabel(record.payload.planned)}</span>
      <div className="agenda-actions">
        {record.payload.category !== 'poker' && <button className="text-button" onClick={() => open('activity', { existing: record, activityDay: day })}>
          {record.payload.completed?.[day] != null ? 'Realizado · ' + minutesLabel(record.payload.completed[day]) : 'Registrar tiempo'}
        </button>}
        <button className="text-button" onClick={() => open('activity', { prefill: { ...record.payload, day: addDays(day, 1), completed: {} } })}>Duplicar</button>
      </div>
    </li>)}</ul>
  }
  return <>
    <PageHeading title="Mental" subtitle="Organiza tu semana y registra cómo llegas a cada sesión." />
    <div className="dashboard-grid">
      <Card title="Agenda" icon="sessions" className="full-width" action={<button className="text-button" onClick={() => open('activity', { day: view === 'day' ? day : selectedDay })}>Añadir actividad</button>}>
        <div className="period-switch">
          <button aria-pressed={view === 'week'} onClick={() => setView('week')}>Vista semanal</button>
          <button aria-pressed={view === 'day'} onClick={() => setView('day')}>Vista diaria</button>
        </div>
        <div className="week-toolbar">
          <button aria-label={view === 'week' ? 'Semana anterior' : 'Día anterior'} onClick={() => view === 'week' ? setWeek(week - 1) : setDay(addDays(day, -1))}>←</button>
          <strong>{view === 'week' ? dayLabel(days[0]) + ' – ' + dayLabel(days[6]) : dayLabel(day)}</strong>
          <button aria-label={view === 'week' ? 'Semana siguiente' : 'Día siguiente'} onClick={() => view === 'week' ? setWeek(week + 1) : setDay(addDays(day, 1))}>→</button>
          {(week !== 0 || day !== today) && <button onClick={() => { setWeek(0); setDay(today) }}>Volver a hoy</button>}
        </div>
        <div className={view === 'week' ? 'week-grid' : 'agenda-day'}>
          {(view === 'week' ? days : [day]).map((day) => {
            const items = activities.filter(({ payload }) => isScheduled(payload, day))
              .sort((a, b) => (a.payload.time || '99:99').localeCompare(b.payload.time || '99:99'))
            return <section className={day === today ? 'week-day current-day' : 'week-day'} key={day} aria-label={dayLabel(day)}>
              <header className="day-heading"><h3>{dayLabel(day)}</h3>
                <button className="icon-button" aria-label={'Añadir actividad ' + dayLabel(day)} onClick={() => open('activity', { day })}><Icon name="plus" size={16} /></button>
              </header>
              {[['Mañana', '00:00', '12:00', '08:00'], ['Tarde', '12:00', '18:00', '14:00'], ['Noche', '18:00', '24:00', '19:00']].map(([label, start, end, time]) => {
                const block = items.filter(({ payload }) => payload.time && payload.time >= start && payload.time < end)
                return <div className="agenda-block" key={label}>
                  <button className="text-button" aria-label={'Añadir en ' + label.toLowerCase() + ' · ' + dayLabel(day)}
                    onClick={() => open('activity', { day, time })}>{label}</button>
                  {block.length > 0 && activityList(block, day)}
                </div>
              })}
              {items.some(({ payload }) => !payload.time) && <div className="agenda-block"><small>Sin horario</small>
                {activityList(items.filter(({ payload }) => !payload.time), day)}</div>}
            </section>
          })}
        </div>
      </Card>
      <Card title="Tiempo y límites" icon="time" action={<button className="text-button" onClick={() => open('settings')}>Editar límite</button>}>
        <TimeRow label="Póker" actual={totals.poker.actual} reference={settings.limit} limit />
        {totals.poker.planned > 0 && <p className="muted">Póker planificado · {minutesLabel(totals.poker.planned)}</p>}
        {Object.entries(totals).filter(([kind, total]) => kind !== 'poker' && (total.planned || total.actual)).map(([kind, total]) =>
          <TimeRow key={kind} label={categoryLabel(kind)} actual={total.actual} reference={total.planned} />)}
      </Card>
      <Card title="Estado antes de jugar" icon="mental" action={<button className="text-button" onClick={() => open('checkin')}>Nuevo registro</button>}>
        {latest.length ? <ul className="plain-list">{latest.slice(0, 7).map((record) =>
          <li key={record.id}><button className="record-button" onClick={() => open('checkin', { existing: record })}>
            <span><strong>{record.payload.day}{record.payload.sleep != null && ' · ' + record.payload.sleep + ' h de sueño'}</strong>
              <span>{readiness(record.payload.flags, record.payload)}</span></span><Icon name="arrow" size={16} />
          </button></li>)}</ul> : <Empty>Registra sueño, concentración y señales de riesgo.</Empty>}
      </Card>
      <Card title="Historial de bienestar" icon="chart">
        {rest.length ? <ul className="rest-history">{rest.map(({ id, payload }) => <li key={id}>
          <time dateTime={payload.day}>{dayLabel(payload.day)}</time>
          <span>{payload.sleep != null ? payload.sleep + ' h de sueño' : 'Sueño sin registrar'}</span>
          <span>{payload.fatigue == null ? 'Cansancio sin registrar' : 'Cansancio ' + payload.fatigue + '/5'}</span>
        </li>)}</ul> : <Empty>El historial empieza con tu primer registro.</Empty>}
        {reviewed.length > 0 && <div className="distribution wellbeing-bars"><strong>Disciplina reciente</strong>
          {reviewed.filter(({ payload }) => payload.review.discipline != null).slice(0, 6).map(({ id, payload }) =>
            <div key={id}><small>{dayLabel(payload.day)}</small><meter max={5} value={payload.review.discipline} aria-label={'Disciplina ' + payload.day} /><strong>{payload.review.discipline}</strong></div>)}
        </div>}
      </Card>
      <Card title="Diario" icon="note" action={<button className="text-button" onClick={() => open('journal')}>Añadir nota</button>}>
        {notes.length ? <ul className="plain-list">{notes.map((record) =>
          <li key={record.id}><button className="record-button" onClick={() => open('journal', { existing: record })}>
            <span><strong>{record.payload.day}</strong><span className="note-preview">{record.payload.note}</span></span><Icon name="arrow" size={16} />
          </button></li>)}</ul> : <Empty>Tu diario está vacío.</Empty>}
        {legacyJournal && <details className="disclosure"><summary>Leer nota del diario anterior</summary><p className="note-preview">{legacyJournal}</p></details>}
      </Card>
      <Card title="Hábitos de hoy" icon="sessions" action={<button className="text-button" onClick={() => open('activity', { habit: true })}>Crear hábito</button>}>
        {currentHabits.length ? <ul className="plain-list">{currentHabits.map((record) => <li key={record.id}>
          <button className="record-button" onClick={() => open('activity', { existing: record, activityDay: today })}>
            <span>{record.payload.title}</span>
            <span>{record.payload.completed?.[today] > 0 ? 'Hecho' : 'Registrar'}</span>
          </button>
        </li>)}</ul> : <Empty>Los hábitos programados para hoy aparecerán aquí.</Empty>}
      </Card>
      <Card title="Evaluaciones posteriores" icon="mental">
        {reviewed.length ? <ul className="plain-list">{reviewed.slice(0, 10).map((record) => <li key={record.id}>
          <button className="record-button" onClick={() => open('session', { existing: record, reviewing: true })}>
            <span>{dayLabel(record.payload.day)}</span><span>{record.payload.review.decisions ? 'Decisiones ' + record.payload.review.decisions + '/5' : 'Ver evaluación'}</span>
          </button>
        </li>)}</ul> : <Empty>Desde Sesiones puedes evaluar una sesión cerrada.</Empty>}
      </Card>
      <Protocols settings={settings} today={today} open={open} />
      <ProgressReport today={today} records={records} model={model} />
    </div>
  </>
}
