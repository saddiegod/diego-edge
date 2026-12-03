import { useState } from 'react'
import { addDays, dayLabel, minutesLabel, weekOf } from '../domain/dates.js'
import { profitBetween, usd } from '../domain/finance.js'
import { periodActivityTotals } from '../domain/planning.js'
import { Card, Empty } from './ui.jsx'

const routines = [
  ['Antes de jugar', 'Revisa si comiste y descansaste. Decide por escrito tu hora de salida y cuánto estás dispuesto a exponer. Si quieres recuperar pérdidas, pospón la sesión.'],
  ['Descanso sin pantallas', 'Levántate, suelta los hombros y mira a lo lejos. Camina si puedes y toma agua si tienes sed. Elige el momento antes de sentarte.'],
  ['Después de jugar', 'Cierra el cliente, anota cómo decidiste y guarda una mano para revisarla otro día. Registra si respetaste los límites.'],
  ['Sueño', 'Mantén una hora de levantarte que puedas sostener. Si llegas somnoliento, deja la sesión para otro momento.'],
  ['Movimiento', 'Reserva un espacio para caminar o hacer una actividad que puedas sostener. Ajusta la intensidad a tus condiciones.'],
  ['Frustración', 'Nombra lo que sientes, aleja las manos del teclado y detén la sesión si aparece urgencia por seguir. Revisa la decisión cuando estés más tranquilo.'],
]

export function Protocols({ settings, today, open }) {
  const active = settings.pauseUntil && settings.pauseUntil >= today
  return <Card title="Rutinas y pausa voluntaria" icon="time" action={<button className="text-button" onClick={() => open('settings')}>Configurar pausa</button>}>
    <p className={active ? 'attention' : 'muted'}>{active ? 'Pausa activa hasta ' + settings.pauseUntil + ' inclusive. Puedes seguir usando la agenda y el estudio.' : 'Puedes elegir una fecha de pausa en tus preferencias.'}</p>
    {routines.map(([title, copy]) => <details key={title} className="disclosure"><summary>{title}</summary><p>{copy}</p></details>)}
    <p className="subtle-line">Las acciones concretas son sugerencias. La evidencia sobre microdescansos es más consistente para fatiga y vigor que para rendimiento.</p>
    <div className="button-row">
      <a href="https://doi.org/10.1371/journal.pone.0272460" target="_blank" rel="noreferrer">Evidencia sobre microdescansos</a>
      <a href="https://juegosysorteos.gob.mx/es/Juegos_y_Sorteos/Preguntas_de_Ludopatia_" target="_blank" rel="noreferrer">Ayuda para juego compulsivo en México</a>
    </div>
  </Card>
}

export function ProgressReport({ today, records, model }) {
  const [period, setPeriod] = useState('week')
  const start = period === 'week' ? weekOf(today)[0] : today.slice(0, 7) + '-01'
  const end = addDays(today, 1)
  const inPeriod = (day) => day && day >= start && day < end
  const sessions = records.filter(({ kind, payload }) => kind === 'session' && payload.endedAt && inPeriod(payload.day))
  const reviews = sessions.filter(({ payload }) => payload.review != null)
  const compliance = reviews.filter(({ payload }) => payload.review.limits)
  const checkins = records.filter(({ kind, payload }) => kind === 'checkin' && inPeriod(payload.day))
  const sleep = checkins.map(({ payload }) => payload.sleep).filter(Number.isFinite)
  const hands = records.filter(({ kind, payload }) => kind === 'hand' && payload.reviewed && inPeriod(payload.reviewedDay))
  const activity = periodActivityTotals(start, end, records)
  const financial = model.events.filter((item) => inPeriod(item.day))
  return <Card title="Informe personal" icon="chart" className="full-width">
    <div className="period-switch">
      <button aria-pressed={period === 'week'} onClick={() => setPeriod('week')}>Semana</button>
      <button aria-pressed={period === 'month'} onClick={() => setPeriod('month')}>Mes</button>
    </div>
    <p className="muted">{dayLabel(start)} a {dayLabel(today)}</p>
    <dl className="report-list">
      <div><dt>Rendimiento financiero</dt><dd>{model.available && financial.length ? usd(profitBetween(model.events, start, end), 'exceptZero') + ' USD netos · ' + financial.length + ' eventos con fecha' : 'Sin movimientos suficientes'}</dd></div>
      <div><dt>Aprendizaje</dt><dd>{minutesLabel(activity.study)} de estudio registrado · {hands.length} manos revisadas con fecha</dd></div>
      <div><dt>Disciplina</dt><dd>{reviews.length} de {sessions.length} sesiones evaluadas{compliance.length ? ' · límites respetados en ' + compliance.filter(({ payload }) => payload.review.limits === 'yes').length + ' de ' + compliance.length : ''}</dd></div>
      <div><dt>Bienestar</dt><dd>{sleep.length >= 3 ? (sleep.reduce((a, b) => a + b) / sleep.length).toFixed(1) + ' h de sueño promedio · ' + sleep.length + ' registros' : sleep.length + ' registros de sueño. Muestra insuficiente.'}</dd></div>
      <div><dt>Organización personal</dt><dd>{minutesLabel(activity.planned)} planificadas · {minutesLabel(activity.logged)} de actividades completadas con tiempo {activity.habitPlanned ? '· hábitos ' + activity.habitDone + '/' + activity.habitPlanned : ''}</dd></div>
    </dl>
    {sessions.length < 3 && <Empty>Muestra pequeña de sesiones. Estas cifras describen registros, sin atribuir causas ni evaluar decisiones por el resultado económico.</Empty>}
  </Card>
}
