import { dayLabel } from '../domain/dates.js'
import { readiness } from '../domain/planning.js'
import { Protocols, ProgressReport } from './Wellbeing.jsx'
import { Card, Empty, Icon, PageHeading } from './ui.jsx'

export function Mental({ today, records, habits, settings, model, open }) {
  const sessions = records.filter(({ kind }) => kind === 'session')
  const latest = records.filter(({ kind }) => kind === 'checkin')
  const notes = records.filter(({ kind }) => kind === 'journal')
  const reviewed = sessions.filter(({ payload }) => payload.review && payload.endedAt)
  const rest = [...latest].sort((a, b) => a.payload.day.localeCompare(b.payload.day)).slice(-7)
  const legacyJournal = habits?.find(({ id }) => id === 'journal')?.note
  return <>
    <PageHeading title="Bienestar" subtitle="Tu diario, tus registros y un espacio para hacer una pausa." />
    <div className="dashboard-grid">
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
