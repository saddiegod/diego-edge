import { VisualCard } from './VisualCards.jsx'
import { TournamentFields } from './TournamentFields.jsx'
import { GAMES, FORMATS, SPEEDS, parseQuickPrices, quickPrices, tournamentTitle } from '../domain/tournaments.js'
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
      <MoneyField label="Resultado de cash (USD, con signo)" name="cashResult" min={undefined} defaultValue={dollarsInput(item.cashResult)} />
    </div>
    <details className="disclosure"><summary>Detalles adicionales</summary>
      <div className="form-grid">
      <TextField label="Minutos de pausa" name="breaks" type="number" min="0" max="10080" defaultValue={item.breakMinutes ?? ''} />
      <TextField label="Concentración inicial (1–5)" name="initialFocus" type="number" min="1" max="5" defaultValue={item.initialFocus ?? ''} />
      <TextField label="Concentración final (1–5)" name="finalFocus" type="number" min="1" max="5" defaultValue={item.finalFocus ?? ''} />
      <TextField label="Disciplina (1–5)" name="discipline" type="number" min="1" max="5" defaultValue={item.discipline ?? ''} />
      <TextField label="Motivo de cierre" name="endReason" maxLength="200" defaultValue={item.endReason} />
    </div>
    <p className="muted">{item.fromTimer ? 'El cronómetro registró intervalos exactos. Se conservan si mantienes las horas y pausas.' :
      'Los resultados de torneos se registran por separado. Usa el campo de efectivo únicamente para cash.'}</p>
    <Field label="Notas"><textarea name="note" maxLength="4000" defaultValue={item.note} /></Field>
    </details>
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

function effectiveTime(form, name, day) {
  const time = valueOf(form, name)
  if (time && (!day || !Number.isFinite(instantAt(day + 'T' + time)))) {
    throw new Error('Elige una fecha y hora efectiva válidas en Ciudad de México.')
  }
  return time || null
}

function collectTournament(form, item, templateOnly, finishing, partial) {
  const has = (name) => form.has(name)
  if (has('buyIn') && !valueOf(form, 'buyIn')) throw new Error('Elige un buy-in o escribe otro importe.')
  const buyIn = has('buyIn') ? centsFrom(valueOf(form, 'buyIn')) : item.buyIn
  const rake = has('rake') ? centsFrom(valueOf(form, 'rake'), { optional: true }) : item.rake
  if (rake != null && rake > buyIn) throw new Error('La comisión incluida no puede superar el buy-in.')
  const template = Object.fromEntries(['title', 'platform', 'game', 'format', 'speed'].map((key) => [key, has(key) ? valueOf(form, key) : item[key]]))
  if (!template.platform || !template.game || !template.format) throw new Error('Completa plataforma, modalidad y formato.')
  template.title ||= tournamentTitle(template.format, template.game, buyIn)
  if (templateOnly) return { ...item, ...template, buyIn, rake, favorite: has('favorite'), order: optionalWhole(form, 'order', 1, 9999) }
  const completed = has('completed') && !partial
  const optionalAmount = (name) => has(name) ? centsFrom(valueOf(form, name), { optional: true }) : item[name] ?? null
  const prize = optionalAmount('prize')
  if (completed && prize == null) throw new Error('Registra el premio ordinario o elige «Sin cobro». Si aún lo desconoces, guarda como pendiente.')
  const day = has('day') ? requireDay(valueOf(form, 'day')) : item.day
  const resultInput = valueOf(form, 'resultDay')
  const resultDay = has('resultDay') ? resultInput ? requireDay(resultInput) : null : item.resultDay ?? null
  const fieldSize = optionalWhole(form, 'fieldSize', 1, 1000000)
  const templateId = has('templateId') ? valueOf(form, 'templateId') || null : item.templateId ?? null
  return {
    ...item, ...template, buyIn, rake, completed, fieldSize, templateId,
    templateUsedAt: templateId !== item.templateId && templateId ? new Date().toISOString() : item.templateUsedAt ?? null,
    archived: finishing ? Boolean(item.archived) : has('archived'),
    finalTable: has('finalTable') ? valueOf(form, 'finalTable') ? valueOf(form, 'finalTable') === 'true' : null : item.finalTable ?? null,
    day, resultDay,
    resultOrder: has('resultOrder') ? optionalWhole(form, 'resultOrder', 1, 1000000) : item.resultOrder ?? null,
    fieldKind: has('fieldKind') ? valueOf(form, 'fieldKind') || null : item.fieldKind ?? null,
    effectiveTime: has('effectiveTime') ? effectiveTime(form, 'effectiveTime', day) : item.effectiveTime ?? null,
    resultTime: has('resultTime') ? effectiveTime(form, 'resultTime', resultDay ?? day) : item.resultTime ?? null,
    reentries: optionalWhole(form, 'reentries', 0, 200) ?? 0, addOns: has('addOns') ? amountOf(form, 'addOns') : item.addOns,
    place: has('place') ? optionalWhole(form, 'place', 1, fieldSize ?? 1000000) : item.place ?? null,
    prize, bounty: optionalAmount('bounty') ?? (completed ? 0 : null),
    otherPrizes: optionalAmount('otherPrizes') ?? (completed ? 0 : null),
    duration: has('duration') ? optionalWhole(form, 'duration', 1, 10080) : item.duration,
    sessionId: has('sessionId') ? valueOf(form, 'sessionId') || null : item.sessionId,
    note: valueOf(form, 'note'),
  }
}

function PreferenceFields({ item }) {
  const [widgets, setWidgets] = useState(() => [...new Set([...(item.widgets ?? Object.keys(widgetLabels)), 'performance'])])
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
    <details className="disclosure"><summary>Registro y calendario</summary>
      <div className="form-grid">
        <TextField name="buyIns" label="Buy-ins frecuentes (USD, separados por comas)" defaultValue={quickPrices(item).map(dollarsInput).join(', ')} />
        <TextField name="defaultPlatform" label="Plataforma predeterminada" maxLength="100" defaultValue={item.defaultPlatform ?? ''} placeholder="Usar la última" />
        <Field label="Modalidad predeterminada"><select name="defaultGame" defaultValue={item.defaultGame ?? ''}>
          <option value="">Usar la última</option>{GAMES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></Field>
        <Field label="Velocidad predeterminada"><select name="defaultSpeed" defaultValue={item.defaultSpeed ?? ''}>
          <option value="">Usar la última</option>{SPEEDS.map((speed) => <option key={speed}>{speed}</option>)}
        </select></Field>
        <Field label="Vista inicial de agenda"><select name="calendarView" defaultValue={item.calendarView ?? 'week'}>
          <option value="week">Semana</option><option value="day">Día</option>
        </select></Field>
        <Field label="Tamaño de texto"><select name="textSize" defaultValue={item.textSize ?? 'normal'}>
          <option value="normal">Normal</option><option value="large">Grande</option>
        </select></Field>
      </div>
      <details className="disclosure"><summary>Preferencias por modalidad</summary>
        {GAMES.map(([key, label], i) => <fieldset key={key}><legend>{label}</legend><div className="form-grid">
          <Field label={'Formato de ' + label}><select name={'gameFormat' + i} defaultValue={item.gameDefaults?.[key]?.format ?? ''}>
            <option value="">Usar el último</option>{FORMATS.map((format) => <option key={format}>{format}</option>)}
          </select></Field>
          <Field label={'Velocidad de ' + label}><select name={'gameSpeed' + i} defaultValue={item.gameDefaults?.[key]?.speed ?? ''}>
            <option value="">Usar la última</option>{SPEEDS.map((speed) => <option key={speed}>{speed}</option>)}
          </select></Field>
          <TextField label={'Plataforma de ' + label} name={'gamePlatform' + i} maxLength="100" defaultValue={item.gameDefaults?.[key]?.platform ?? ''} placeholder="Usar la última" />
        </div></fieldset>)}
      </details>
    </details>
    <p className="muted">El capital inicial es el saldo antes de los movimientos y resultados activos del historial.</p>
    <fieldset><legend>Tarjetas de Inicio</legend>
      {order.map((key, index) => <div className="widget-order" key={key}>
        <label className="check"><input type="checkbox" disabled={key === 'performance'} checked={widgets.includes(key)} onChange={(event) => setWidgets(event.target.checked ? [...widgets, key] : widgets.filter((value) => value !== key))} />{widgetLabels[key]}</label>
        <button type="button" aria-label={'Subir ' + widgetLabels[key]} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
        <button type="button" aria-label={'Bajar ' + widgetLabels[key]} disabled={index === order.length - 1} onClick={() => move(index, 1)}>↓</button>
      </div>)}
      <input type="hidden" name="widgets" value={order.filter((key) => widgets.includes(key)).join(',')} />
    </fieldset>
  </>
}

function Scale({ label, name, value, update }) {
  return <fieldset className="selection-field"><legend>{label}</legend>
    <div className="choices scale-options">
      {[1, 2, 3, 4, 5].map((step) => <button type="button" key={step} aria-pressed={value === step}
        aria-label={label + ' ' + step + ' de 5'} onClick={() => update(value === step ? null : step)}>{step}</button>)}
    </div>
    <input type="hidden" name={name} value={value ?? ''} />
  </fieldset>
}

function CheckinFields({ item }) {
  const [flags, setFlags] = useState(item.flags ?? {})
  const [fatigue, setFatigue] = useState(item.fatigue)
  const [focus, setFocus] = useState(item.focus)
  const [stress, setStress] = useState(item.stress)
  const [impulsivity, setImpulsivity] = useState(item.impulsivity)
  const [sleep, setSleep] = useState(item.sleep ?? '')
  const [emotion, setEmotion] = useState(item.emotion ?? '')
  const [available, setAvailable] = useState(item.available ?? '')
  const emotions = ['En calma', 'Con energía', 'Distraído', 'Frustrado', 'Ansioso']
  return <>
    <Scale label="Cansancio" name="fatigue" value={fatigue} update={setFatigue} />
    <Scale label="Concentración" name="focus" value={focus} update={setFocus} />
    <fieldset className="selection-field"><legend>Estado emocional</legend>
      <div className="choices">{emotions.map((name) => <button type="button" key={name} aria-pressed={emotion === name}
        onClick={() => setEmotion(emotion === name ? '' : name)}>{name}</button>)}</div>
      <TextField label="Describir en tus palabras (opcional)" name="emotion" maxLength="100" value={emotion} onChange={(event) => setEmotion(event.target.value)} />
    </fieldset>
    <fieldset className="selection-field"><legend>Sueño</legend>
      <div className="choices">{[5, 6, 7, 8, 9].map((hours) => <button type="button" key={hours} aria-pressed={Number(sleep) === hours}
        onClick={() => setSleep(String(hours))}>{hours} h</button>)}</div>
      <TextField label="Horas de sueño" name="sleep" type="number" min="0" max="24" step=".25" value={sleep} onChange={(event) => setSleep(event.target.value)} />
    </fieldset>
    <fieldset><legend>Señales a tener en cuenta</legend>
      {Object.entries(checkinSignals).map(([key, label]) => <label className="check" key={key}>
        <input name={key} type="checkbox" checked={Boolean(flags[key])} onChange={(event) => setFlags({ ...flags, [key]: event.target.checked })} />{label}
      </label>)}
    </fieldset>
    <details className="disclosure"><summary>Más detalles y notas</summary>
      <Scale label="Estrés" name="stress" value={stress} update={setStress} />
      <Scale label="Impulsividad" name="impulsivity" value={impulsivity} update={setImpulsivity} />
      <div className="form-grid">
        <TextField label="Calidad del sueño (1–5)" name="quality" type="number" min="1" max="5" defaultValue={item.quality ?? ''} />
        <TextField label="Motivación (1–5)" name="motivation" type="number" min="1" max="5" defaultValue={item.motivation ?? ''} />
        <TextField label="Tiempo disponible (min)" name="available" type="number" min="0" max="1440" value={available} onChange={(event) => setAvailable(event.target.value)} />
      </div>
      <Field label="Notas"><textarea name="note" maxLength="4000" defaultValue={item.note} /></Field>
    </details>
    {(fatigue != null || impulsivity != null || Object.values(flags).some(Boolean) || available !== '') &&
      <p className="attention" role="status">{readiness(flags, { fatigue, impulsivity, available: available === '' ? null : Number(available) })}</p>}
  </>
}

function HandFields({ item, today, sessionRows, tournamentRows }) {
  const [known, setKnown] = useState(item.cards ?? ['', ''])
  return <>
    <div className="form-grid hand-quick-cards">
      {[0, 1].map((index) => <VisualCard key={index} label={'Carta ' + (index + 1)} name={'card' + index}
        card={known[index] ?? ''} update={(next) => setKnown(index === 0 ? [next, known[1] ?? ''] : [known[0] ?? '', next])} />)}
    </div>
    <Field label="Motivo de revisión"><textarea name="note" maxLength="4000" defaultValue={item.note} /></Field>
    <details className="disclosure"><summary>Contexto y seguimiento</summary>
    <div className="form-grid">
      <TextField label="Fecha de la mano" name="handDay" type="date" defaultValue={item.day ?? today} />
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
    <Field label="Estado de revisión"><select name="reviewState" defaultValue={item.reviewState ?? (item.reviewed ? 'reviewed' : 'pending')}>
      <option value="pending">Pendiente</option><option value="reviewing">En revisión</option><option value="reviewed">Revisada</option>
    </select></Field>
    <label className="check"><input name="favorite" type="checkbox" defaultChecked={item.favorite} />Favorita</label>
    <label className="check"><input name="revisit" type="checkbox" defaultChecked={item.revisit} />Volver a estudiar</label>
    <TextField label="Conceptos (separados por coma)" name="concepts" maxLength="250" defaultValue={item.concepts?.join(', ')} />
    <Field label="Qué aprendí"><textarea name="learned" maxLength="3000" defaultValue={item.learned} /></Field>
    </details>
  </>
}

const collectors = {
  settings(form, item) {
    const hours = valueOf(form, 'hours')
    const gameDefaults = Object.fromEntries(GAMES.map(([key], i) => [key, {
      format: valueOf(form, 'gameFormat' + i), speed: valueOf(form, 'gameSpeed' + i), platform: valueOf(form, 'gamePlatform' + i),
    }]))
    return { ...item, gameDefaults, buyIns: parseQuickPrices(valueOf(form, 'buyIns')), defaultPlatform: valueOf(form, 'defaultPlatform') || null,
      defaultGame: valueOf(form, 'defaultGame') || null, defaultSpeed: valueOf(form, 'defaultSpeed') || null, calendarView: valueOf(form, 'calendarView'), textSize: valueOf(form, 'textSize'),
      opening: centsFrom(valueOf(form, 'opening'), { optional: true }),
      reserve: amountOf(form, 'reserve'), pauseUntil: valueOf(form, 'pauseUntil') ? requireDay(valueOf(form, 'pauseUntil')) : null, moneyLimit: centsFrom(valueOf(form, 'moneyLimit'), { optional: true }), limit: hours ? Number(hours) * 60 : null,
      accent: valueOf(form, 'accent'), widgets: csvText(form, 'widgets') }
  },
  transaction(form) {
    const type = valueOf(form, 'type')
    const amount = amountOf(form, 'amount')
    if (!Object.hasOwn(TRANSACTIONS, type) || amount <= 0) throw new Error('El monto debe ser mayor que cero.')
    const day = requireDay(valueOf(form, 'day'))
    return { type, amount, day, effectiveTime: effectiveTime(form, 'effectiveTime', day),
      platform: valueOf(form, 'platform'), note: valueOf(form, 'note') }
  },
  session: collectSession,
  journal(form) {
    const note = valueOf(form, 'note')
    if (!note) throw new Error('Escribe una nota antes de guardar.')
    return { day: requireDay(valueOf(form, 'day')), note }
  },
  activity(form, item) {
    if (!valueOf(form, 'title')) throw new Error('Escribe el nombre de la actividad.')
    if (form.has('actual')) {
      const day = requireDay(valueOf(form, 'occurrence'))
      return { ...item, occurrences: { ...item.occurrences, [day]: { ...item.occurrences?.[day], state: 'done' } },
        completed: { ...item.completed, [day]: optionalWhole(form, 'actual', 0, 10080) ?? 0 } }
    }
    const category = valueOf(form, 'category')
    return { ...item, priority: form.has('priority'), allDay: form.has('allDay'), note: valueOf(form, 'activityNote'), title: valueOf(form, 'title'), category, customCategory: category === 'other' ? valueOf(form, 'customCategory') : '',
      time: form.has('allDay') ? '' : valueOf(form, 'activityTime'), habit: form.has('habit'), repeat: valueOf(form, 'repeat') || false,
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
    const reviewState = valueOf(form, 'reviewState')
    return { ...item, cards: chosen, day: requireDay(valueOf(form, 'handDay')), position: valueOf(form, 'position'), street: valueOf(form, 'street'),
      stack: valueOf(form, 'stack') ? Number(valueOf(form, 'stack')) : null,
      decision: valueOf(form, 'decision'), result: valueOf(form, 'result'), tags: csvText(form, 'tags'),
      sessionId: valueOf(form, 'sessionId') || null, tournamentId: valueOf(form, 'tournamentId') || null,
      note: valueOf(form, 'note'), assessment: valueOf(form, 'assessment'), reviewState, reviewed: reviewState === 'reviewed',
      favorite: form.has('favorite'), revisit: form.has('revisit'), concepts: csvText(form, 'concepts'), learned: valueOf(form, 'learned') }
  },
}

export function Editor({ kind, context, today, records, close, save, settings, active, minimize }) {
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
      const payload = kind === 'tournament' || kind === 'template'
        ? collectTournament(form, item, kind === 'template', context.finishing, event.nativeEvent.submitter?.value === 'partial')
        : kind === 'settings' && context.capitalOnly
          ? { ...item, opening: centsFrom(valueOf(form, 'opening')) }
          : collectors[kind](form, kind === 'hand' && detail ? { ...item, detail } : item)
      if (kind === 'hand') {
        if (payload.reviewed && !item.reviewed) payload.reviewedDay = today
        if (!payload.reviewed) payload.reviewedDay = null
      }
      if (kind === 'hand' && detail) {
        validateDraft(detail)
        payload.detail = detail
        payload.cards = detail.players[detail.hero].cards
      }
      if (['transaction', 'tournament', 'session'].includes(kind)) {
        payload.registeredAt = item.registeredAt ?? (existing?.revision === 1 ? existing.updated_at : null)
          ?? (existing ? null : new Date().toISOString())
      }
      await save(kind, payload, existing)
      close(true, event.nativeEvent.submitter?.value === 'next')
    } catch (failure) {
      setError(failure.message || 'No se pudo guardar.')
      setWorking(false)
      locked.current = false
    }
  }

  return <Dialog active={active} title={context.capitalOnly ? 'Establecer capital inicial' : context.finishing ? 'Completar resultado' : context.activityDay ? 'Registrar tiempo realizado' : labels[kind]} close={() => { if (!locked.current) minimize() }}>
    <form onSubmit={submit} className="editor">
      {['tournament', 'template'].includes(kind) && <TournamentFields {...fieldProps} sessionRows={sessionRows} templateRows={templateRows} templateOnly={kind === 'template'} finishing={context.finishing} previous={!existing && kind === 'tournament' ? tournamentRows[0]?.payload : null} {...{ settings, tournamentRows }} editing={Boolean(existing)} />}
      {kind === 'session' && <SessionFields {...fieldProps} reviewing={context.reviewing} />}
      {kind === 'settings' && (context.capitalOnly ? <>
        <p className="muted">Indica cuánto tenías antes de los movimientos y resultados que ya registraste.</p>
        <MoneyField autoFocus required label="Capital inicial (USD)" name="opening" defaultValue={dollarsInput(item.opening)} />
      </> : <PreferenceFields item={item} />)}
      {kind === 'transaction' && <>
        <div className="form-grid">
          <Field label="Tipo"><select name="type" defaultValue={item.type ?? context.type}><Options values={TRANSACTIONS} /></select></Field>
          <MoneyField label="Monto (USD)" name="amount" defaultValue={dollarsInput(item.amount)} required />
          <TextField label="Fecha efectiva" name="day" type="date" defaultValue={item.day ?? today} required />
          <TextField label="Hora efectiva (CDMX, opcional)" name="effectiveTime" type="time" defaultValue={item.effectiveTime ?? ''} />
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
          <TextField label="Hora de inicio (opcional)" name="activityTime" type="time" defaultValue={item.time ?? context.time ?? ''} />
          <TextField label="Categoría propia (elige Otra actividad)" name="customCategory" maxLength="45" defaultValue={item.customCategory ?? ''} />
          <Field label="Repetición"><select name="repeat" defaultValue={item.repeat === true ? 'weekly' : item.repeat || (context.habit ? 'daily' : '')}>
            <option value="">Una vez</option><option value="daily">Diaria</option><option value="weekly">Semanal</option>
          </select></Field>
        </div>
        <details className="disclosure"><summary>Prioridad y detalles</summary>
          <label className="check"><input type="checkbox" name="priority" defaultChecked={item.priority} />Prioridad del día</label>
          <label className="check"><input type="checkbox" name="allDay" defaultChecked={item.allDay} />Todo el día</label>
          <Field label="Notas"><textarea name="activityNote" maxLength="2000" defaultValue={item.note} /></Field>
        </details>
        <label className="check"><input type="checkbox" name="habit" defaultChecked={item.habit ?? Boolean(context.habit)} />Seguir como hábito</label>
      </>)}
      {kind === 'hand' && <>
        <HandFields item={item} today={today} sessionRows={sessionRows} tournamentRows={tournamentRows} />
        <details className="disclosure"><summary>Reconstrucción de Hold’em</summary>
          <HandBuilder value={detail} initialCards={item.cards} update={setDetail} />
        </details>
      </>}
      {error && <p className="error" role="alert">{error}</p>}
      <footer className="dialog-actions">
        {kind === 'template' && existing && <button type="button" disabled={working} onClick={async () => {
          if (locked.current || !window.confirm('¿Quitar esta plantilla de tus accesos?')) return
          locked.current = true
          setWorking(true)
          try { await save(kind, { ...item, voided: true }, existing); close(true) }
          catch (failure) { setError(failure.message || 'No se pudo quitar la plantilla.'); locked.current = false; setWorking(false) }
        }}>Quitar plantilla</button>}
        <button type="button" onClick={() => close(false)} disabled={working}>Cancelar</button>
        <button className="primary" type="submit" disabled={working}>{working ? 'Guardando…' : 'Guardar'}</button>
        {context.finishing && <>
          {!item.completed && <button type="submit" value="partial" disabled={working}>Guardar como pendiente</button>}
          <button type="submit" value="next" disabled={working}>Guardar y abrir siguiente</button>
        </>}</footer>
    </form>
  </Dialog>
}
