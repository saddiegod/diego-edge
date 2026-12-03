import { useState } from 'react'
import { dateTimeAt } from '../domain/dates.js'
import { dollarsInput, usd } from '../domain/finance.js'
import { FORMATS, GAMES, SPEEDS, orderedTemplates, quickPrices, tournamentState } from '../domain/tournaments.js'
import { Field, MoneyField, TextField } from './ui.jsx'

function Choice({ label, name, options, value, onChange, custom = false }) {
  const known = options.some(([key]) => key === value)
  const [other, setOther] = useState(custom && Boolean(value) && !known)
  return <fieldset className="selection-field"><legend>{label}</legend>
    <div className="choices">
      {options.map(([key, title]) => <button type="button" aria-pressed={!other && key === value} key={key} onClick={() => {
        setOther(false)
        onChange(key)
      }}>{title}</button>)}
      {custom && <button type="button" aria-pressed={other} onClick={() => { if (!other) onChange(''); setOther(true) }}>Otra opción</button>}
    </div>
    {other ? <TextField label={label + ' personalizada'} name={name} value={value} maxLength="100" onChange={(event) => onChange(event.target.value)} required /> :
      <input type="hidden" name={name} value={value} />}
  </fieldset>
}

export function EntryCounter({ initial = 0, label = 'Reentradas', name = 'reentries' }) {
  const [amount, setAmount] = useState(initial)
  function adjust(step) { setAmount(Math.min(200, Math.max(0, (Number(amount) || 0) + step))) }
  return <div className="entry-counter">
    <button type="button" aria-label={'Quitar ' + label.toLowerCase()} disabled={!Number(amount)} onClick={() => adjust(-1)}>−</button>
    <TextField label={label} name={name} type="number" min="0" max="200" inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value)} />
    <button type="button" aria-label={'Añadir ' + label.toLowerCase()} disabled={Number(amount) >= 200} onClick={() => adjust(1)}>+</button>
  </div>
}

function ResultFields({ item }) {
  const [prize, setPrize] = useState(dollarsInput(item.prize))
  return <>
    <div className="form-grid">
      <MoneyField label="Premio ordinario (USD)" name="prize" value={prize} onChange={(event) => setPrize(event.target.value)} />
      <MoneyField label="Bounties (USD)" name="bounty" defaultValue={dollarsInput(item.bounty)} />
    </div>
    <div><button type="button" className="text-button" onClick={() => setPrize('0')}>Sin cobro</button></div>
    <div className="form-grid">
      <TextField label="Posición final" name="place" type="number" min="1" max="1000000" defaultValue={item.place ?? ''} />
      <TextField label="Participantes" name="fieldSize" type="number" min="1" max="1000000" defaultValue={item.fieldSize ?? ''} />
      <Field label="Mesa final"><select name="finalTable" defaultValue={item.finalTable == null ? '' : String(item.finalTable)}>
        <option value="">Sin confirmar</option><option value="true">Sí</option><option value="false">No</option>
      </select></Field>

    </div>
    <details className="disclosure"><summary>Fecha y hora del resultado</summary>
      <div className="form-grid">
        <TextField label="Fecha efectiva del resultado" name="resultDay" type="date" defaultValue={item.resultDay ?? ''} />
        <TextField label="Hora efectiva del resultado (CDMX)" name="resultTime" type="time" defaultValue={item.resultTime ?? ''} />
      </div>
      <p className="muted">Si dejas la fecha vacía, se conserva el día del torneo. La hora es opcional.</p>
    </details>
    <details className="disclosure"><summary>Otros premios</summary>
      <MoneyField label="Otros premios (USD)" name="otherPrizes" defaultValue={dollarsInput(item.otherPrizes)} />
    </details>
  </>
}

export function TournamentFields({ item, today, sessionRows, templateRows, templateOnly, finishing, previous, settings, tournamentRows, editing }) {
  const prices = quickPrices(settings)
  const [buyIn, setBuyIn] = useState(dollarsInput(item.buyIn))
  const [custom, setCustom] = useState(item.buyIn != null && !prices.includes(item.buyIn))
  const [selected, setSelected] = useState(item.templateId ?? '')
  const [title, setTitle] = useState(item.title ?? '')
  const [game, setGame] = useState(item.game ?? settings.defaultGame ?? previous?.game ?? GAMES[0][0])
  const [format, setFormat] = useState(item.format ?? previous?.format ?? 'Classic')
  const [speed, setSpeed] = useState(item.speed ?? settings.defaultSpeed ?? previous?.speed ?? 'Regular')
  const [platform, setPlatform] = useState(item.platform ?? settings.defaultPlatform ?? previous?.platform ?? 'GGPoker')
  const [rake, setRake] = useState(dollarsInput(item.rake))
  const [completed, setCompleted] = useState(Boolean(item.completed))
  const [allFormats, setAllFormats] = useState(false)
  const formatShortlist = [...new Set(['Classic', 'Bounty Hunters', previous?.format || 'Mystery Battle Royale'])]
  const formats = (allFormats || editing || templateOnly ? FORMATS : [...new Set([...formatShortlist, format].filter(Boolean))]).map((value) => [value, value])
  const available = orderedTemplates(templateRows, tournamentRows)
  const usedIds = [...new Set(tournamentRows.map(({ payload }) => payload.templateId))].filter(Boolean).slice(0, 4)
  const recent = usedIds.map((id) => templateRows.find((row) => row.id === id)).filter(Boolean)
  const otherTemplates = available.filter((record) => !recent.some(({ id }) => id === record.id))

  function applyTemplate(record) {
    const t = record.payload
    setSelected(record.id); setTitle(t.title); setBuyIn(dollarsInput(t.buyIn)); setCustom(!prices.includes(t.buyIn))
    setGame(t.game); setFormat(t.format); setSpeed(t.speed); setPlatform(t.platform); setRake(dollarsInput(t.rake))
  }

  function templateButtons(rows) {
    return <div className="choices">{rows.map((record) => <button type="button" key={record.id} aria-pressed={selected === record.id}
      onClick={() => applyTemplate(record)}>{record.payload.title} · {usd(record.payload.buyIn)}</button>)}</div>
  }

  if (finishing) return <>
    <div className="result-identity"><strong>{item.title}</strong><span>{usd(item.buyIn)} · {item.day} · {item.format} · {tournamentState(item) === 'completed' ? 'Completado' : 'Pendiente'}</span></div>
    <input type="hidden" name="completed" value="true" />
    <ResultFields item={item} />
    <EntryCounter initial={item.reentries} />
    <details className="disclosure"><summary>Notas</summary><Field label="Notas (opcional)"><textarea name="note" maxLength="4000" defaultValue={item.note} /></Field></details>
  </>

  return <>
    {!templateOnly && !editing && available.length > 0 && <div>
      {recent.length > 0 && <fieldset className="selection-field"><legend>Recientes</legend>{templateButtons(recent)}</fieldset>}
      {otherTemplates.length > 0 && <details className="disclosure" open={recent.length === 0 && otherTemplates.some(({ payload }) => payload.favorite) || undefined}>
        <summary>Plantillas y favoritas</summary>{templateButtons(otherTemplates)}
      </details>}
    </div>}
    <input type="hidden" name="templateId" value={selected} />
    <fieldset className="selection-field"><legend>Buy-in por entrada (USD)</legend>
      <div className="choices buyin-choices">
        {prices.map((price) => <button type="button" key={price} aria-pressed={!custom && buyIn === dollarsInput(price)} onClick={() => {
          setBuyIn(dollarsInput(price)); setCustom(false)
        }}>{usd(price)}</button>)}
        <button type="button" aria-pressed={custom} onClick={() => setCustom(true)}>Otro importe</button>
      </div>
      {custom ? <MoneyField label="Buy-in por entrada con comisión (USD)" name="buyIn" value={buyIn}
        onChange={(event) => setBuyIn(event.target.value)} required /> : <input type="hidden" name="buyIn" value={buyIn} />}
    </fieldset>
    <Choice label="Formato" name="format" options={formats} value={format} onChange={setFormat} custom={allFormats || editing || templateOnly} />
    {!editing && !templateOnly && <button type="button" className="text-button" aria-expanded={allFormats} onClick={() => setAllFormats(!allFormats)}>
      {allFormats ? 'Menos formatos' : 'Más formatos'}
    </button>}
    <details className="disclosure" open={editing || templateOnly || undefined}>
      <summary>{templateOnly ? 'Preferencias de la plantilla' : 'Detalles adicionales'}</summary>
      <Choice label="Modalidad" name="game" options={GAMES} value={game} onChange={setGame} custom />
      <div className="form-grid">
        <TextField label="Nombre" name="title" value={title} placeholder="Automático: formato, modalidad y buy-in" maxLength="120" onChange={(event) => setTitle(event.target.value)} />
        <TextField label="Plataforma" name="platform" value={platform} maxLength="100" onChange={(event) => setPlatform(event.target.value)} />
        <MoneyField label="Comisión incluida por entrada (USD)" name="rake" value={rake} onChange={(event) => setRake(event.target.value)} />
        {!templateOnly && <>
          <TextField label="Fecha" name="day" type="date" defaultValue={item.day ?? today} />
          <TextField label="Hora de entrada (CDMX, opcional)" name="effectiveTime" type="time" defaultValue={item.effectiveTime ?? ''} />
        </>}
      </div>
      <Choice label="Velocidad" name="speed" options={SPEEDS.map((option) => [option, option === 'Hyper Turbo' ? 'Hyper' : option])}
        value={speed} onChange={setSpeed} custom />
      {templateOnly ? <div className="form-grid">
        <label className="check"><input type="checkbox" name="favorite" defaultChecked={item.favorite} />Favorita</label>
        <TextField label="Orden (primero el menor)" name="order" type="number" min="1" max="9999" defaultValue={item.order ?? ''} />
      </div> : <>
        <div className="form-grid">
          <EntryCounter initial={item.reentries ?? 0} />
          <MoneyField label="Add-ons en total (USD)" name="addOns" defaultValue={dollarsInput(item.addOns)} />
          {!completed && <TextField label="Participantes" name="fieldSize" type="number" min="1" max="1000000" defaultValue={item.fieldSize ?? ''} />}
          <TextField label="Duración (min)" name="duration" type="number" min="1" max="10080" defaultValue={item.duration ?? ''} />
          <Field label="Sesión"><select name="sessionId" defaultValue={item.sessionId ?? ''}>
            <option value="">Sin asociar</option>
            {sessionRows.map(({ id, payload }) => <option value={id} key={id}>{dateTimeAt(payload.startedAt).replace('T', ' · ')}</option>)}
          </select></Field>
        </div>
        <Field label="Notas"><textarea name="note" maxLength="4000" defaultValue={item.note} /></Field>
        {editing && <label className="check"><input type="checkbox" name="archived" defaultChecked={item.archived} />Archivado</label>}
        <label className="check"><input name="completed" type="checkbox" checked={completed} onChange={(event) => setCompleted(event.target.checked)} />Resultado registrado</label>
        {completed && <ResultFields item={item} />}
      </>}
    </details>
    {!templateOnly && !editing && <p className="subtle-line">{platform} · {GAMES.find(([key]) => key === game)?.[1] ?? game} · {speed} · {item.day ?? 'Hoy'}</p>}
  </>
}
