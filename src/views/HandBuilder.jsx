import { useState } from 'react'
import { VisualCard } from './VisualCards.jsx'
import { actionLabels, positionNames, reconstruct, streets } from '../domain/handReplay.js'
import { Field, TextField } from './ui.jsx'

const emptySeat = () => ({ stack: '', cards: ['', ''] })
const initialHand = (cards = []) => ({ players: [{ ...emptySeat(), cards: [cards[0] ?? '', cards[1] ?? ''] }, emptySeat()], hero: 0, sb: '', bb: '', ante: 0, board: Array(5).fill(''), actions: [] })

export function HandBuilder({ value, update, fromStart = false, renderAnalysis, initialCards }) {
  const [raise, setRaise] = useState('')
  const [error, setError] = useState('')
  const [index, setIndex] = useState(() => fromStart
    ? Math.max(0, value?.actions.findIndex((action) => action.seat === value.hero) ?? 0) : null)
  const [showResult, setShowResult] = useState(false)
  const [past, setPast] = useState([])
  const [future, setFuture] = useState([])
  const hand = value ?? initialHand(initialCards)
  const positions = positionNames[hand.players.length]
  const step = Math.min(index ?? hand.actions.length, hand.actions.length)
  const inBB = hand.unit === 'bb'
  const scale = inBB ? hand.bb : 1
  const display = (chips) => chips === '' ? '' : inBB ? Number((chips / scale).toFixed(6)) : chips
  const quantity = (chips) => display(chips) + (inBB ? ' BB' : ' fichas')
  function readAmount(text) {
    const exact = Number(text) * scale
    const rounded = Math.round(exact)
    if (Math.abs(rounded - exact) > 0.0001) throw new Error('El importe debe equivaler a un número entero de fichas.')
    return text === '' ? '' : rounded
  }
  let trace
  let issue
  try { trace = reconstruct(hand, step) } catch (failure) { issue = failure.message }

  function replace(changes) {
    setError('')
    setPast([...past.slice(-49), hand])
    setFuture([])
    update({ ...hand, ...changes })
  }

  function restore(redo) {
    const source = redo ? future : past
    if (!source.length) return
    if (redo) { setFuture(future.slice(0, -1)); setPast([...past, hand]) }
    else { setPast(past.slice(0, -1)); setFuture([...future, hand]) }
    update(source.at(-1))
    setIndex(null)
    setError('')
    setRaise('')
  }

  function changeAmount(text, apply) {
    try { apply(readAmount(text)) } catch (failure) { setError(failure.message) }
  }

  function changePlayer(seat, changes) {
    replace({ players: hand.players.map((player, i) => seat === i ? { ...player, ...changes } : player) })
  }

  function append(type) {
    const action = type === 'next' ? { type } : { type, seat: trace.seat }
    try {
      if (type === 'bet' || type === 'raise') action.to = readAmount(raise)
      const actions = [...hand.actions.slice(0, step), action]
      reconstruct({ ...hand, actions })
      replace({ actions })
      setIndex(null)
      setRaise('')
    } catch (failure) { setError(failure.message) }
  }

  function undo() {
    replace({ actions: hand.actions.slice(0, -1) })
    setIndex(null)
  }

  const editing = step === hand.actions.length
  const boardLength = [0, 3, 4, 5, 5][trace?.street ?? 0]
  return <section className="hand-builder" aria-label="Constructor de Hold’em">
    <details className="disclosure" open={hand.actions.length === 0 ? true : undefined}>
      <summary>Mesa, stacks y ciegas</summary>
      <div className="button-row" aria-label="Unidad de la mesa">
        <button type="button" aria-pressed={!inBB} onClick={() => { replace({ unit: 'chips' }); setRaise('') }}>Fichas</button>
        <button type="button" aria-pressed={inBB} onClick={() => { replace({ unit: 'bb', bb: hand.bb || 100 }); setRaise('') }}>Ciegas grandes</button>
      </div>
      <div className="form-grid">
        <Field label="Jugadores"><select value={hand.players.length} disabled={hand.actions.length > 0} onChange={(event) => {
          const size = Number(event.target.value)
          replace({ players: Array.from({ length: size }, (_, i) => hand.players[i] ?? emptySeat()), hero: Math.min(size - 1, hand.hero) })
        }}>{[2, 3, 4, 5, 6, 7, 8, 9].map((size) => <option key={size}>{size}</option>)}</select></Field>
        <Field label="Tu posición"><select value={hand.hero} onChange={(event) => replace({ hero: Number(event.target.value) })}>
          {positions.map((position, i) => <option key={position} value={i}>{position}</option>)}
        </select></Field>
        {[['sb', 'Ciega pequeña'], ['bb', 'Ciega grande'], ['ante', 'Ante individual']].map(([key, label]) =>
          <TextField key={key} label={label} type="number" min="0" step={inBB ? 'any' : '1'} value={display(hand[key])}
            disabled={inBB && key === 'bb'} onChange={(event) => changeAmount(event.target.value, (amount) => replace({ [key]: amount }))} />)}
      </div>
      {trace && trace.live.filter((seat) => seat !== hand.hero).length > 0 && !trace.state[hand.hero].folded && <p className="muted">Stack efectivo frente a cada rival · {trace.live.filter((seat) => seat !== hand.hero).map((seat) => positions[seat] + ' ' + quantity(Math.min(trace.state[seat].stack, trace.state[hand.hero].stack))).join(' · ')}</p>}
      <div className="poker-seats">
        {hand.players.map((player, seat) => <div key={seat} className="poker-seat" data-active={trace?.seat === seat}>
          <button type="button" aria-pressed={seat === hand.hero} onClick={() => replace({ hero: seat })}>{positions[seat]}{seat === hand.hero && ' · Tú'}</button>
          <TextField label={'Stack ' + positions[seat]} type="number" min={inBB ? '0' : '1'} step={inBB ? 'any' : '1'} value={display(player.stack)}
            onChange={(event) => changeAmount(event.target.value, (stack) => changePlayer(seat, { stack }))} />
          {(seat === hand.hero || showResult) && player.cards.map((card, i) => <VisualCard key={i} label={positions[seat] + ' · carta ' + (i + 1)} card={card}
            update={(next) => changePlayer(seat, { cards: player.cards.map((value, n) => i === n ? next : value) })} />)}
          {trace && <small>{trace.state[seat].folded ? 'Fold' : trace.state[seat].stack ? quantity(trace.state[seat].stack) : 'All-in'}</small>}
        </div>)}
      </div>
    </details>
    <p className="subtle-line">{trace ? streets[trace.street] : 'Preflop'} · {trace ? quantity(trace.state.reduce((total, row) => total + row.paid, 0)) + ' comprometidas' : 'Completa la mesa'}</p>
    <div className="board-strip" aria-label="Cartas comunitarias">
      {hand.board.slice(0, boardLength).map((card, i) => <VisualCard key={i} card={card} label={i < 3 ? 'Flop ' + (i + 1) : i === 3 ? 'Turn' : 'River'}
        update={(next) => replace({ board: hand.board.map((value, n) => n === i ? next : value) })} />)}
    </div>
    {editing && trace?.seat != null && <>
      <strong>Turno · {positions[trace.seat]}</strong>
      <p className="muted">{trace.toCall > 0 ? 'Por igualar · ' + quantity(Math.min(trace.toCall, trace.state[trace.seat].stack)) : 'Sin apuesta por igualar'}</p>
      {trace.options.some((option) => option === 'bet' || option === 'raise') &&
        <TextField label="Apuesta total en esta calle" type="number" step={inBB ? "any" : "1"} min={inBB ? "0" : "1"} value={raise} placeholder={'Mínimo ' + quantity(trace.minTo) + ' salvo all-in'}
          onChange={(event) => setRaise(event.target.value)} />}
      <div className="button-row">{trace.options.map((type) => <button key={type} type="button" onClick={() => append(type)}>{actionLabels[type]}</button>)}</div>
    </>}
    {editing && trace?.seat == null && trace?.street < 4 && trace.live.length > 1 &&
      <button type="button" onClick={() => append('next')}>Pasar a {streets[trace.street + 1]}</button>}
    {hand.actions.length > 0 && <>
      {fromStart && <Field label="Ir a una decisión propia"><select value={hand.actions[step]?.seat === hand.hero ? String(step) : ''} onChange={(event) => {
        if (event.target.value === '') return
        setIndex(Number(event.target.value))
        setShowResult(false)
      }}>
        <option value="">Seleccionar decisión</option>
        {hand.actions.map((action, i) => action.seat === hand.hero && <option key={i} value={i}>Paso {i + 1} · antes de {actionLabels[action.type]}</option>)}
      </select></Field>}
      <div className="button-row">
        <button type="button" disabled={step === 0} onClick={() => { setIndex(step - 1); setShowResult(false) }}>Paso anterior</button>
        <button type="button" disabled={editing} onClick={() => setIndex(Math.min(step + 1, hand.actions.length))}>Paso siguiente</button>
        <button type="button" onClick={undo}>Quitar última acción</button>
        {!editing && <button type="button" onClick={() => {
          replace({ actions: hand.actions.slice(0, step) })
          setIndex(null)
        }}>Recortar acciones después del paso {step}</button>}
      </div>
      {step > 0 && <p className="muted">Paso {step} de {hand.actions.length} · {hand.actions[step - 1].type === 'next' ? streets[trace?.street ?? 0] :
        positions[hand.actions[step - 1].seat] + ' ' + actionLabels[hand.actions[step - 1].type]}</p>}
    </>}
    {(past.length > 0 || future.length > 0) && <div className="button-row">
      <button type="button" disabled={!past.length} onClick={() => restore(false)}>Deshacer</button>
      <button type="button" disabled={!future.length} onClick={() => restore(true)}>Rehacer</button>
    </div>}
    {trace && renderAnalysis?.({ hand, trace, step })}
    <label className="check"><input type="checkbox" checked={showResult} onChange={(event) => setShowResult(event.target.checked)} />Mostrar cartas rivales y resultado</label>
    {showResult && trace && <ul className="plain-list">
      {trace.pots.map((pot, i) => <li key={i}>{quantity(pot.amount)} · {pot.returned != null
        ? 'Exceso sin igualar de ' + positions[pot.returned]
        : pot.winners?.length ? 'Ganadores: ' + pot.winners.map((seat) => positions[seat]).join(', ') : 'Ganador pendiente'}</li>)}
    </ul>}
    {(issue || error) && <p className={error || hand.actions.length ? 'error' : 'muted'} role={error ? 'alert' : undefined}>{error || issue}</p>}
  </section>
}

