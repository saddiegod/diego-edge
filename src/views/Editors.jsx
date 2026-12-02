import { HandBuilder } from './HandBuilder.jsx'
import { validateDraft } from '../domain/handReplay.js'
import { useRef, useState } from 'react'
import { dateTimeAt, dayAt, instantAt, validDay } from '../domain/dates.js'
import { centsFrom, dollarsInput, TRANSACTIONS, wholeNumber } from '../domain/finance.js'
import { CATEGORIES, checkinSignals, readiness } from '../domain/planning.js'
import { Dialog, Field, MoneyField, Options, TextField } from './ui.jsx'

const labels = {
  settings: 'Preferencias', transaction: 'Movimiento', tournament: 'Torneo', template: 'Plantilla',
  session: 'Sesión', journal: 'Nota del diario', activity: 'Actividad', checkin: 'Estado antes de jugar', hand: 'Mano',
}
const platformChoices = ['GGPoker', 'WPT Global']
const gameChoices = ["No Limit Hold’em", 'Pot Limit Omaha', 'Omaha de cinco cartas', 'Short Deck']
const formatChoices = ['Classic', 'Bounty Hunters', 'Progressive Knockout', 'Mystery Bounty',
  'Mystery Battle Royale', 'Spin & Gold', 'Satellite', 'Freezeout']
const speedChoices = ['Regular', 'Turbo', 'Hyper Turbo']
const widgetLabels = { bankroll: 'Bankroll', performance: 'Rendimiento de torneos', time: 'Tiempo semanal', today: 'Hoy', readiness: 'Antes de jugar' }
const documentText = (value) => String(value ?? '').trim()
const valueOf = (form, name) => documentText(form.get(name))
const csvText = (form, name) => valueOf(form, name).split(',').map((item) => item.trim()).filter(Boolean)
const amountOf = (form, name) => centsFrom(valueOf(form, name) || '0')
const optionalWhole = (form, name, min, max) => wholeNumber(valueOf(form, name), min, max, { optional: true })

function requireDay(day) {
  if (!validDay(day)) throw new Error('Elige una fecha válida.')
  return day
}

const reviewFields = {
  frustration: 'Frustración', tilt: 'Tilt', fatigue: 'Cansancio', focus: 'Concentración',
  discipline: 'Disciplina', decisions: 'Calidad percibida de las decisiones',
}

function SessionFields({ item, reviewing }) {
  const defaultStart = dateTimeAt()
  return <>
    <div className="form-grid">
      <TextField label="Inicio · hora de CDMX" name="start" type="datetime-local" required defaultValue={item.startedAt ? dateTimeAt(item.startedAt) : defaultStart} />
      <TextField label="Fin · hora de CDMX" name="end" type="datetime-local" defaultValue={item.endedAt ? dateTimeAt(item.endedAt) : ''} />
      <TextField label="Minutos de pausa" name="breaks" type="number" min="0" max="10080" defaultValue={item.breakMinutes ?? ''} />
      <MoneyField label="Resultado de cash (USD, con signo)" name="cashResult" min={undefined} defaultValue={dollarsInput(item.cashResult)} />
      <TextField label="Concentración inicial (1–5)" name="initialFocus" type="number" min="1" max="5" defaultValue={item.initialFocus ?? ''} />
      <TextField label="Concentración final (1–5)" name="finalFocus" type="number" min="1" max="5" defaultValue={item.finalFocus ?? ''} />
      <TextField label="Disciplina (1–5)" name="discipline" type="number" min="1" max="5" defaultValue={item.discipline ?? ''} />
      <TextField label="Motivo de cierre" name="endReason" maxLength="200" defaultValue={item.endReason} />
    </div>
    <p className="muted">{item.fromTimer ? 'El cronómetro registró intervalos exactos. Se conservan si mantienes las horas y pausas.' :
      'Los resultados de torneos se registran por separado. Usa el campo de efectivo únicamente para cash.'}</p>
    <Field label="Notas"><textarea name="note" maxLength="4000" defaultValue={item.note} /></Field>
    <details className="disclosure" open={reviewing || undefined}><summary>Evaluación posterior</summary>
      <p className="muted">Escalas personales de 1 a 5. Evalúa el proceso, con independencia del saldo.</p>
      <div className="form-grid">
        {Object.entries(reviewFields).map(([key, label]) => <TextField key={key} label={label + ' (1–5)'} name={'review_' + key}
          type="number" min="1" max="5" defaultValue={item.review?.[key] ?? ''} />)}
        <TextField label="Descansos realizados" name="review_breaks" type="number" min="0" max="100" defaultValue={item.review?.breaks ?? ''} />
        <Field label="Respeto de límites"><select name="review_limits" defaultValue={item.review?.limits ?? ''}>
          <option value="">Sin evaluar</option><option value="yes">Respetados</option><option value="no">Superé un límite</option>
        </select></Field>
      </div>
    </details>
  </>
}

function collectSession(form, item) {
  const startInput = valueOf(form, 'start')
  const endInput = valueOf(form, 'end')
  const startedAt = instantAt(startInput)
  const endedAt = endInput ? instantAt(endInput) : null
  if (!Number.isFinite(startedAt) || (endedAt != null && (!Number.isFinite(endedAt) || endedAt <= startedAt)
    && !(item.fromTimer && startedAt === endedAt))) {
    throw new Error('El fin debe ser posterior al inicio.')
  }

  const breakMinutes = optionalWhole(form, 'breaks', 0, 10080) ?? 0
  const preserveIntervals = item.fromTimer && item.endedAt != null &&
    startInput === dateTimeAt(item.startedAt) && endInput === dateTimeAt(item.endedAt) && breakMinutes === item.breakMinutes
  if (!preserveIntervals && endedAt != null && breakMinutes * 60000 >= endedAt - startedAt && breakMinutes > 0) {
    throw new Error('Las pausas deben ser menores que la duración de la sesión.')
  }
  const intervals = preserveIntervals ? item.intervals : endedAt == null ? [] : [[startedAt, endedAt - breakMinutes * 60000]]
  const review = Object.fromEntries(Object.keys(reviewFields).map((key) => [key, optionalWhole(form, 'review_' + key, 1, 5)]))
  review.breaks = optionalWhole(form, 'review_breaks', 0, 100)
  review.limits = valueOf(form, 'review_limits') || null
  const hasReview = Object.values(review).some((value) => value != null)
  if (hasReview && endedAt == null) throw new Error('Indica la hora de fin para guardar la evaluación posterior.')
  return {
    review: hasReview ? review : null,
    day: dayAt(startedAt), startedAt: preserveIntervals ? item.startedAt : startedAt,
    endedAt: preserveIntervals ? item.endedAt : endedAt, intervals, breakMinutes,
    fromTimer: Boolean(preserveIntervals),
    cashResult: centsFrom(valueOf(form, 'cashResult'), { signed: true, optional: true }),
    initialFocus: optionalWhole(form, 'initialFocus', 1, 5), finalFocus: optionalWhole(form, 'finalFocus', 1, 5),
    discipline: optionalWhole(form, 'discipline', 1, 5),
    endReason: valueOf(form, 'endReason'), note: valueOf(form, 'note'),
  }
}

function ListField({ label, name, choices, defaultValue, required }) {
  return <><TextField label={label} name={name} list={'field-' + name} defaultValue={defaultValue} maxLength="100" required={required} />
    <datalist id={'field-' + name}>{choices.map((choice) => <option key={choice} value={choice} />)}</datalist></>
}

function TournamentFields({ item, today, sessionRows, templateRows, templateOnly, finishing, previous }) {
  const [selected, setSelected] = useState('')
  const selectedTemplate = templateRows.find(({ id }) => id === selected)?.payload
  const defaults = selectedTemplate ? { ...item, ...selectedTemplate } : {
    platform: previous?.platform, game: previous?.game, format: previous?.format, speed: previous?.speed, ...item,
  }
  const [completed, setCompleted] = useState(Boolean(item.completed || finishing))
  return <>
    {!templateOnly && !item.title && templateRows.length > 0 && <Field label="Plantilla">
      <select value={selected} onChange={(event) => setSelected(event.target.value)}>
        <option value="">Registro nuevo</option>
        {templateRows.map(({ id, payload }) => <option value={id} key={id}>{payload.title}</option>)}
      </select>
    </Field>}
    <div className="form-grid" key={selected}>
      <TextField label="Nombre" name="title" defaultValue={defaults.title} placeholder="Mini Heater" maxLength="120" required />
      {!templateOnly && <TextField label="Fecha" name="day" type="date" defaultValue={item.day ?? today} required />}
      <ListField label="Plataforma" name="platform" choices={platformChoices} defaultValue={defaults.platform ?? 'GGPoker'} required />
      <ListField label="Modalidad" name="game" choices={gameChoices} defaultValue={defaults.game ?? gameChoices[0]} required />
      <ListField label="Formato" name="format" choices={formatChoices} defaultValue={defaults.format ?? 'Classic'} required />
      <ListField label="Velocidad" name="speed" choices={speedChoices} defaultValue={defaults.speed ?? 'Regular'} />
      <MoneyField label="Buy-in por entrada con comisión (USD)" name="buyIn" defaultValue={dollarsInput(defaults.buyIn)} required />
      <MoneyField label="Comisión incluida por entrada (USD)" name="rake" defaultValue={dollarsInput(defaults.rake)} />
    </div>
    {!templateOnly && <>
      <div className="form-grid">
        <TextField label="Reentradas" name="reentries" type="number" min="0" max="200" defaultValue={item.reentries ?? 0} />
        <MoneyField label="Add-ons en total (USD)" name="addOns" defaultValue={dollarsInput(item.addOns)} />
        <TextField label="Participantes" name="fieldSize" type="number" min="1" max="1000000" defaultValue={item.fieldSize ?? ''} />
        <TextField label="Duración (min)" name="duration" type="number" min="1" max="10080" defaultValue={item.duration ?? ''} />
        <Field label="Sesión"><select name="sessionId" defaultValue={item.sessionId ?? ''}>
          <option value="">Sin asociar</option>
          {sessionRows.map(({ id, payload }) => <option value={id} key={id}>{dateTimeAt(payload.startedAt).replace('T', ' · ')}{payload.note ? ' · ' + payload.note.slice(0, 32) : ''}</option>)}
        </select></Field>
      </div>
      <label className="check"><input name="completed" type="checkbox" checked={completed} onChange={(event) => setCompleted(event.target.checked)} />Resultado registrado</label>
      {completed && <div className="form-grid">
        <Field label="Mesa final"><select name="finalTable" defaultValue={item.finalTable == null ? '' : String(item.finalTable)}>
          <option value="">Sin confirmar</option><option value="true">Sí</option><option value="false">No</option>
        </select></Field>
        <TextField label="Posición final" name="place" type="number" min="1" max="1000000" defaultValue={item.place ?? ''} />
        <MoneyField label="Premio ordinario (USD)" name="prize" defaultValue={dollarsInput(item.prize)} />
        <MoneyField label="Bounties (USD)" name="bounty" defaultValue={dollarsInput(item.bounty)} />
        <MoneyField label="Otros premios (USD)" name="otherPrizes" defaultValue={dollarsInput(item.otherPrizes)} />
      </div>}
      <Field label="Notas"><textarea name="note" maxLength="4000" defaultValue={item.note} /></Field>
    </>}
  </>
}

function collectTournament(form, templateOnly) {
  const buyIn = centsFrom(valueOf(form, 'buyIn'))
  const rake = centsFrom(valueOf(form, 'rake'), { optional: true })
  if (rake != null && rake > buyIn) throw new Error('La comisión incluida no puede superar el buy-in.')
  const template = Object.fromEntries(['title', 'platform', 'game', 'format', 'speed'].map((key) => [key, valueOf(form, key)]))
  if (!template.title || !template.platform || !template.game || !template.format) throw new Error('Completa nombre, plataforma, modalidad y formato.')
  if (templateOnly) return { ...template, buyIn, rake }
  const completed = form.has('completed')
  const fieldSize = optionalWhole(form, 'fieldSize', 1, 1000000)
  return {
    ...template, buyIn, rake, completed, fieldSize, finalTable: completed && valueOf(form, 'finalTable') ? valueOf(form, 'finalTable') === 'true' : null, day: requireDay(valueOf(form, 'day')),
    reentries: optionalWhole(form, 'reentries', 0, 200) ?? 0, addOns: amountOf(form, 'addOns'),
    place: completed ? optionalWhole(form, 'place', 1, fieldSize ?? 1000000) : null,
    prize: completed ? amountOf(form, 'prize') : null, bounty: completed ? amountOf(form, 'bounty') : null,
    otherPrizes: completed ? amountOf(form, 'otherPrizes') : null,
    duration: optionalWhole(form, 'duration', 1, 10080), sessionId: valueOf(form, 'sessionId') || null, note: valueOf(form, 'note'),
  }
}

function PreferenceFields({ item }) {
  const [widgets, setWidgets] = useState(item.widgets ?? Object.keys(widgetLabels))
  const [order, setOrder] = useState([...widgets, ...Object.keys(widgetLabels).filter((key) => !widgets.includes(key))])
  function move(index, direction) {
    const next = [...order]
    const position = index + direction
    if (position < 0 || position >= next.length) return
    const displaced = next[position]
    next[position] = next[index]
    next[index] = displaced
    setOrder(next)
  }
  return <>
    <div className="form-grid">
      <MoneyField name="opening" label="Capital inicial (USD)" defaultValue={dollarsInput(item.opening)} />
      <MoneyField name="reserve" label="Reserva personal (USD)" defaultValue={dollarsInput(item.reserve)} />
      <MoneyField name="moneyLimit" label="Límite personal por combinación (USD)" defaultValue={dollarsInput(item.moneyLimit)} />
      <TextField name="hours" label="Límite semanal de póker (horas)" type="number" min="0.25" max="168" step=".25" defaultValue={item.limit ? item.limit / 60 : ''} />
      <TextField name="pauseUntil" label="Pausa voluntaria hasta (día inclusive)" type="date" defaultValue={item.pauseUntil ?? ''} />
      <TextField name="accent" label="Color de acento" type="color" defaultValue={item.accent ?? '#b3adff'} />
    </div>
    <p className="muted">El capital inicial es el saldo antes de los movimientos y resultados activos del historial.</p>
    <fieldset><legend>Tarjetas de Inicio</legend>
      {order.map((key, index) => <div className="widget-order" key={key}>
        <label className="check"><input type="checkbox" checked={widgets.includes(key)} onChange={(event) => setWidgets(event.target.checked ? [...widgets, key] : widgets.filter((value) => value !== key))} />{widgetLabels[key]}</label>
        <button type="button" aria-label={'Subir ' + widgetLabels[key]} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
        <button type="button" aria-label={'Bajar ' + widgetLabels[key]} disabled={index === order.length - 1} onClick={() => move(index, 1)}>↓</button>
      </div>)}
      <input type="hidden" name="widgets" value={order.filter((key) => widgets.includes(key)).join(',')} />
    </fieldset>
  </>
}

function CheckinFields({ item }) {
  const [flags, setFlags] = useState(item.flags ?? {})
  return <>
    <div className="form-grid">
      <TextField label="Horas de sueño" name="sleep" type="number" min="0" max="24" step=".25" defaultValue={item.sleep ?? ''} />
      <TextField label="Calidad del sueño (1–5)" name="quality" type="number" min="1" max="5" defaultValue={item.quality ?? ''} />
      <TextField label="Concentración (1–5)" name="focus" type="number" min="1" max="5" defaultValue={item.focus ?? ''} />
      <TextField label="Estrés (1–5)" name="stress" type="number" min="1" max="5" defaultValue={item.stress ?? ''} />
      <TextField label="Cansancio (1–5)" name="fatigue" type="number" min="1" max="5" defaultValue={item.fatigue ?? ''} />
      <TextField label="Impulsividad (1–5)" name="impulsivity" type="number" min="1" max="5" defaultValue={item.impulsivity ?? ''} />
      <TextField label="Estado emocional" name="emotion" maxLength="100" defaultValue={item.emotion} />
      <TextField label="Motivación (1–5)" name="motivation" type="number" min="1" max="5" defaultValue={item.motivation ?? ''} />
      <TextField label="Tiempo disponible (min)" name="available" type="number" min="0" max="1440" defaultValue={item.available ?? ''} />
    </div>
    <fieldset><legend>¿Qué notas ahora?</legend>
      {Object.entries(checkinSignals).map(([key, label]) => <label className="check" key={key}>
        <input name={key} type="checkbox" checked={Boolean(flags[key])} onChange={(e) => setFlags({ ...flags, [key]: e.target.checked })} />{label}
      </label>)}
    </fieldset>
    <Field label="Cómo te sientes"><textarea name="note" maxLength="4000" defaultValue={item.note} /></Field>
    {Object.values(flags).some(Boolean) && <p className="attention" role="status">{readiness(flags)}</p>}
  </>
}

const ranks = '23456789TJQKA'.split('')
const suits = { c: '♣', d: '♦', h: '♥', s: '♠' }
const cards = ranks.flatMap((rank) => Object.entries(suits).map(([suit, symbol]) => [rank + suit, rank + symbol]))

function HandFields({ item, sessionRows, tournamentRows }) {
  return <>
    <div className="form-grid">
      {[0, 1].map((index) => <Field label={'Carta ' + (index + 1)} key={index}>
        <select name={'card' + index} defaultValue={item.cards?.[index] ?? ''}>
          <option value="">Desconocida</option>
          {cards.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </Field>)}
      <ListField label="Posición" name="position" choices={['UTG', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB']} defaultValue={item.position} />
      <TextField label="Stack efectivo (BB)" name="stack" type="number" min="0" max="10000" step=".01" defaultValue={item.stack ?? ''} />
      <Field label="Calle"><select name="street" defaultValue={item.street ?? 'Preflop'}>{['Preflop', 'Flop', 'Turn', 'River'].map((street) => <option key={street}>{street}</option>)}</select></Field>
      <TextField label="Decisión" name="decision" maxLength="200" defaultValue={item.decision} />
      <details className="disclosure"><summary>Mostrar resultado</summary><TextField label="Resultado" name="result" maxLength="200" defaultValue={item.result} /></details>
      <TextField label="Etiquetas (separadas por coma)" name="tags" maxLength="250" defaultValue={item.tags?.join(', ')} />
      <Field label="Sesión"><select name="sessionId" defaultValue={item.sessionId ?? ''}>
        <option value="">Sin asociar</option>
        {sessionRows.map(({ id, payload }) => <option key={id} value={id}>{dateTimeAt(payload.startedAt).replace('T', ' · ')}</option>)}
      </select></Field>
      <Field label="Torneo"><select name="tournamentId" defaultValue={item.tournamentId ?? ''}>
        <option value="">Sin asociar</option>
        {tournamentRows.map(({ id, payload }) => <option key={id} value={id}>{payload.title} · {payload.day}</option>)}
      </select></Field>
    </div>
    {item.videoName && <p className="muted">Grabación · {item.videoName} · {item.videoTime.toFixed(1)} s</p>}
    <Field label="Evaluación"><select name="assessment" defaultValue={item.assessment ?? ''}>
      <option value="">Sin clasificar</option><option value="error">Error confirmado</option><option value="discuss">Decisión discutible</option><option value="unknown">Información insuficiente</option>
    </select></Field>
    <Field label="Motivo de revisión"><textarea name="note" maxLength="4000" defaultValue={item.note} /></Field>
    <label className="check"><input name="reviewed" type="checkbox" defaultChecked={item.reviewed} />Marcar como revisada</label>
  </>
}

const collectors = {
  settings(form) {
    const hours = valueOf(form, 'hours')
    return { opening: centsFrom(valueOf(form, 'opening'), { optional: true }),
      reserve: amountOf(form, 'reserve'), pauseUntil: valueOf(form, 'pauseUntil') ? requireDay(valueOf(form, 'pauseUntil')) : null, moneyLimit: centsFrom(valueOf(form, 'moneyLimit'), { optional: true }), limit: hours ? Number(hours) * 60 : null,
      accent: valueOf(form, 'accent'), widgets: csvText(form, 'widgets') }
  },
  transaction(form) {
    const type = valueOf(form, 'type')
    const amount = amountOf(form, 'amount')
    if (!Object.hasOwn(TRANSACTIONS, type) || amount <= 0) throw new Error('El monto debe ser mayor que cero.')
    return { type, amount, day: requireDay(valueOf(form, 'day')), platform: valueOf(form, 'platform'), note: valueOf(form, 'note') }
  },
  tournament: (form) => collectTournament(form, false),
  template: (form) => collectTournament(form, true),
  session: collectSession,
  journal(form) {
    const note = valueOf(form, 'note')
    if (!note) throw new Error('Escribe una nota antes de guardar.')
    return { day: requireDay(valueOf(form, 'day')), note }
  },
  activity(form, item) {
    if (!valueOf(form, 'title')) throw new Error('Escribe el nombre de la actividad.')
    if (form.has('actual')) {
      return { ...item, completed: { ...item.completed, [valueOf(form, 'occurrence')]: optionalWhole(form, 'actual', 0, 10080) ?? 0 } }
    }
    const category = valueOf(form, 'category')
    return { title: valueOf(form, 'title'), category, customCategory: category === 'other' ? valueOf(form, 'customCategory') : '',
      time: valueOf(form, 'activityTime'), habit: form.has('habit'), repeat: valueOf(form, 'repeat') || false,
      day: requireDay(valueOf(form, 'day')), planned: wholeNumber(valueOf(form, 'planned'), 1, 1440), completed: item.completed ?? {} }
  },
  checkin(form) {
    return { day: requireDay(valueOf(form, 'day')), note: valueOf(form, 'note'),
      sleep: valueOf(form, 'sleep') ? Number(valueOf(form, 'sleep')) : null,
      quality: optionalWhole(form, 'quality', 1, 5), focus: optionalWhole(form, 'focus', 1, 5),
      fatigue: optionalWhole(form, 'fatigue', 1, 5), impulsivity: optionalWhole(form, 'impulsivity', 1, 5),
      emotion: valueOf(form, 'emotion'), stress: optionalWhole(form, 'stress', 1, 5), motivation: optionalWhole(form, 'motivation', 1, 5),
      available: optionalWhole(form, 'available', 0, 1440),
      flags: Object.fromEntries(Object.keys(checkinSignals).map((key) => [key, form.has(key)])) }
  },
  hand(form, item) {
    const chosen = [valueOf(form, 'card0'), valueOf(form, 'card1')]
    if (chosen[0] && chosen[0] === chosen[1]) throw new Error('Una carta solo puede aparecer una vez.')
    if (!item.detail && !chosen.some(Boolean) && !valueOf(form, 'decision') && !valueOf(form, 'note')) throw new Error('Añade una carta, una decisión o un motivo de revisión.')
    return { ...item, cards: chosen, position: valueOf(form, 'position'), street: valueOf(form, 'street'),
      stack: valueOf(form, 'stack') ? Number(valueOf(form, 'stack')) : null,
      decision: valueOf(form, 'decision'), result: valueOf(form, 'result'), tags: csvText(form, 'tags'),
      sessionId: valueOf(form, 'sessionId') || null, tournamentId: valueOf(form, 'tournamentId') || null,
      note: valueOf(form, 'note'), assessment: valueOf(form, 'assessment'), reviewed: form.has('reviewed') }
  },
}

export function Editor({ kind, context, today, records, close, save }) {
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)
  const [detail, setDetail] = useState(context.existing?.payload.detail ?? context.prefill?.detail)
  const locked = useRef(false)
  const existing = context.existing
  const item = existing?.payload ?? context.prefill ?? {}
  const fieldProps = { item, today }
  const sessionRows = records.filter((row) => row.kind === 'session')
  const templateRows = records.filter((row) => row.kind === 'template')
  const tournamentRows = records.filter((row) => row.kind === 'tournament')

  async function submit(event) {
    event.preventDefault()
    if (locked.current) return
    locked.current = true
    setWorking(true)
    setError('')
    try {
      const form = new FormData(event.currentTarget)
      const payload = collectors[kind](form, kind === 'hand' && detail ? { ...item, detail } : item)
      if (kind === 'hand') {
        if (!existing) payload.day = today
        if (payload.reviewed && !item.reviewed) payload.reviewedDay = today
        if (!payload.reviewed) payload.reviewedDay = null
      }
      if (kind === 'hand' && detail) {
        validateDraft(detail)
        payload.detail = detail
        payload.cards = detail.players[detail.hero].cards
      }
      await save(kind, payload, existing)
      close()
    } catch (failure) {
      setError(failure.message || 'No se pudo guardar.')
      setWorking(false)
      locked.current = false
    }
  }

  return <Dialog title={context.activityDay ? 'Registrar tiempo realizado' : labels[kind]} close={() => { if (!locked.current) close() }}>
    <form onSubmit={submit} className="editor">
      {['tournament', 'template'].includes(kind) && <TournamentFields {...fieldProps} sessionRows={sessionRows} templateRows={templateRows} templateOnly={kind === 'template'} finishing={context.finishing} previous={!existing && kind === 'tournament' ? tournamentRows[0]?.payload : null} />}
      {kind === 'session' && <SessionFields {...fieldProps} reviewing={context.reviewing} />}
      {kind === 'settings' && <PreferenceFields item={item} />}
      {kind === 'transaction' && <>
        <div className="form-grid">
          <Field label="Tipo"><select name="type" defaultValue={item.type ?? context.type}><Options values={TRANSACTIONS} /></select></Field>
          <MoneyField label="Monto (USD)" name="amount" defaultValue={dollarsInput(item.amount)} required />
          <TextField label="Fecha" name="day" type="date" defaultValue={item.day ?? today} required />
          <ListField label="Plataforma" name="platform" choices={platformChoices} defaultValue={item.platform} />
        </div>
        <Field label="Nota"><textarea name="note" maxLength="4000" defaultValue={item.note} /></Field>
      </>}
      {kind === 'journal' && <>
        <TextField label="Fecha" name="day" type="date" defaultValue={item.day ?? today} required />
        <Field label="Nota privada"><textarea name="note" required maxLength="12000" rows="5" defaultValue={item.note} /></Field>
      </>}
      {kind === 'checkin' && <>
        <TextField label="Fecha" name="day" type="date" defaultValue={item.day ?? today} required />
        <CheckinFields item={item} />
      </>}
      {kind === 'activity' && (context.activityDay ? <>
        <p>{item.title} · {context.activityDay}</p>
        <input type="hidden" name="title" value={item.title} />
        <input type="hidden" name="occurrence" value={context.activityDay} />
        <TextField label="Minutos realizados" name="actual" type="number" required min="0" max="10080" defaultValue={item.completed?.[context.activityDay] ?? (item.habit ? item.planned : '')} />
      </> : <>
        <TextField label="Nombre" name="title" maxLength="120" required defaultValue={item.title} />
        <div className="form-grid">
          <Field label="Categoría"><select name="category" defaultValue={item.category ?? 'personal'}><Options values={CATEGORIES} /></select></Field>
          <TextField label="Fecha" name="day" type="date" defaultValue={item.day ?? context.day ?? today} required />
          <TextField label="Minutos planificados" name="planned" type="number" required min="1" max="1440" defaultValue={item.planned} />
        </div>
        <div className="form-grid">
          <TextField label="Hora de inicio (opcional)" name="activityTime" type="time" defaultValue={item.time ?? ''} />
          <TextField label="Categoría propia (elige Otra actividad)" name="customCategory" maxLength="45" defaultValue={item.customCategory ?? ''} />
          <Field label="Repetición"><select name="repeat" defaultValue={item.repeat === true ? 'weekly' : item.repeat || ''}>
            <option value="">Una vez</option><option value="daily">Diaria</option><option value="weekly">Semanal</option>
          </select></Field>
        </div>
        <label className="check"><input type="checkbox" name="habit" defaultChecked={item.habit ?? Boolean(context.habit)} />Seguir como hábito</label>
      </>)}
      {kind === 'hand' && <>
        <HandFields item={item} sessionRows={sessionRows} tournamentRows={tournamentRows} />
        <details className="disclosure"><summary>Reconstrucción de Hold’em</summary>
          <HandBuilder value={detail} update={setDetail} />
        </details>
      </>}
      {error && <p className="error" role="alert">{error}</p>}
      <footer className="dialog-actions"><button type="button" onClick={close} disabled={working}>Cancelar</button>
        <button className="primary" type="submit" disabled={working}>{working ? 'Guardando…' : 'Guardar'}</button></footer>
    </form>
  </Dialog>
}
