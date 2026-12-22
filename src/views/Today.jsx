import {upcoming,cash} from '../life/model.js'
import { useEffect, useState } from 'react'
import { pokerBreak } from '../domain/pokerBreak.js'
import { cardNames, dayEntries, layoutOf } from '../domain/personal.js'
import { dateTimeAt } from '../domain/dates.js'
import { usd } from '../domain/finance.js'
import { Card, Empty, Icon } from './ui.jsx'
import { DayList } from './PersonalAgenda.jsx'

export function Today({ lifeRows, session, today, records, documents, model, open, navigate, show, detail, update, pending }) {
  const profile = documents.profile?.payload.data
  const layout = layoutOf(documents.layout?.payload.data)
  const entries = dayEntries(records, today)
  const [instant, setInstant] = useState(Date.now)
  useEffect(() => {
    const tick = () => setInstant(Date.now())
    const timer = setInterval(tick, session ? 1000 : 10000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick) }
  }, [session])
  const now = dateTimeAt(instant).slice(11)
  const rest = pokerBreak(instant, session)
  const next = entries.find(e => e.state === 'started') ?? entries.find(e => e.state === 'pending' && e.time >= now)
    ?? entries.find(e => e.state === 'pending' && e.priority) ?? entries.find(e => e.state === 'pending')
  const due = upcoming(lifeRows)[0]
  const state = records.find(r => r.kind === 'checkin' && r.payload.day === today)?.payload
  const journal = records.find(r => r.kind === 'journal' && r.payload.day === today)
  const format = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  function list(items, empty) {
    return items.length ? <DayList entries={items} {...{ detail, update, pending }} /> : <Empty>{empty}</Empty>
  }
  const content = {
    schedule: list(entries, 'Tu agenda está libre. Puedes añadir una actividad o elegir una rutina.'),
    priorities: list(entries.filter(e => e.priority), 'Puedes destacar una actividad al editar su prioridad.'),
    habits: list(entries.filter(e => e.record.payload.habit), 'Aquí aparecerán los hábitos que programes para hoy.'),
    wellbeing: <><p className="personal-reading">{state?.sleep != null ? state.sleep + ' h de sueño registradas' : 'Sueño sin registrar'}</p>
      {state?.emotion && <p>{state.emotion}</p>}
      <button className="text-button" onClick={() => journal ? open('journal', { existing: journal }) : open('journal')}>{journal ? 'Abrir mi nota de hoy' : 'Escribir cómo me siento'} →</button></>,
    bankroll: <><p className="personal-reading">{model.balance == null ? 'Saldo sin confirmar' : usd(model.balance) + ' USD'}</p>
      <button className="text-button" onClick={() => navigate('bankroll')}>Abrir bankroll →</button></>,
  }
  return <div className="today-page">
    <header className="today-heading"><div><time dateTime={today}>{format.format(new Date(today + 'T12:00Z'))} · {now}</time>
      <h1>{profile?.name ? 'Hola, ' + profile.name : 'Hoy'}</h1></div>
      <button className="icon-button" aria-label="Personalizar Hoy" onClick={() => show('layout')}><Icon name="settings" /></button></header>
    {rest && <section className="today-next"><div><span>{rest.active ? 'DESCANSA' : 'Sesión de póker en curso'}</span>
      <h2>{rest.active ? Math.floor(rest.seconds / 60) + ':' + String(rest.seconds % 60).padStart(2, '0') : 'Descanso a las ' + dateTimeAt(rest.target).slice(11)}</h2>
      <p>{rest.active ? 'Descansa la vista.' : 'Faltan ' + Math.ceil(rest.seconds / 60) + ' min'}</p></div></section>}
    <section className="today-next"><div><span>{next ? (next.state === 'started' ? 'En curso' : next.time && next.time < now ? 'Actividad pendiente' : 'Siguiente actividad') : 'Mi rutina'}</span>
      <h2>{next?.title ?? '¿Cómo quieres organizar tu día?'}</h2>
      {next && <p>{next.time || 'Sin horario'} · {next.planned} min previstos</p>}</div>
      <button className="primary" disabled={next && pending.has(next.record.id)} onClick={() => !next ? show('routine') :
        next.record.payload.category === 'exercise' ? navigate('coach','activity:'+next.record.id+'/'+next.source) : next.state === 'started' ? detail(next) : update(next, { state: 'started' })}>{!next ? 'Elegir rutina' : next.record.payload.category === 'exercise' ? 'Abrir entrenamiento' : next.state === 'started' ? 'Ver actividad' : 'Comenzar actividad'} <Icon name="arrow" size={16} /></button>
    </section>
    {due && <button className="due-next" onClick={()=>navigate('life',({project:'Proyectos',order:'Compras',bill:due.currency==='USD'?'USD':'Dinero'})[due.type])}>
      <span>{due.due<=today?'Por revisar':'Próximamente'} · {due.due}</span>
      <strong>{due.title} {due.amount!=null && cash(due.amount,due.currency)} ↗</strong></button>}
    <div className="personal-links">{['Universidad','Proyectos','Compras'].map(label=><button key={label} onClick={()=>navigate('life',label)}>{label} ↗</button>)}</div>
    <div className="today-actions"><button onClick={() => navigate('coach')}><Icon name="time" />Entrenar</button><button onClick={() => open('activity')}><Icon name="plus" />Actividad</button><button onClick={() => show('routine')}><Icon name="sessions" />Mis rutinas</button>
      <button onClick={() => open('journal')}><Icon name="note" />Diario</button><button onClick={() => show('profile')}><Icon name="lock" />{profile ? 'Mi perfil' : 'Configurar mi perfil'}</button></div>
    <div className="today-cards">{layout.order.filter(key => !layout.hidden.includes(key)).map(key =>
      <Card key={key} title={cardNames[key]} className={key === 'schedule' ? 'wide' : ''} action={key === 'schedule' ?
        <button className="text-button" onClick={() => navigate('agenda')}>Ver agenda →</button> : key === 'habits' ?
          <button className="text-button" onClick={() => open('activity', { habit: true })}>Crear hábito</button> : null}>{content[key]}</Card>)}</div>
  </div>
}
