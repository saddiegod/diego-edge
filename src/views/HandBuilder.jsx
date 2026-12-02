import { useState } from 'react'
import { deck } from '../domain/holdem.js'
import { actionLabels, positionNames, reconstruct, streets } from '../domain/handReplay.js'
import { Field, TextField } from './ui.jsx'

const symbols = { c: '♣', d: '♦', h: '♥', s: '♠' }
const renderCard = (card) => card ? card[0] + symbols[card[1]] : '—'
const emptySeat = () => ({ stack: '', cards: ['', ''] })
const initialHand = () => ({ players: [emptySeat(), emptySeat()], hero: 0, sb: '', bb: '', ante: 0, board: Array(5).fill(''), actions: [] })
const numeric = (text) => text === '' ? '' : Number(text)

function CardField({ label, card, update }) {
  return <Field label={label}><select value={card} onChange={(event) => update(event.target.value)}>
    <option value="">Desconocida</option>
    {deck.map((value) => <option key={value} value={value}>{renderCard(value)}</option>)}
  </select></Field>
}

export function HandBuilder({ value, update, fromStart = false }) {
  const [raise, setRaise] = useState('')
  const [error, setError] = useState('')
  const [index, setIndex] = useState(fromStart ? 0 : null)
  const [showResult, setShowResult] = useState(false)
  const hand = value ?? initialHand()
  const positions = positionNames[hand.players.length]
  const step = index ?? hand.actions.length
  let trace
  let issue
  try { trace = reconstruct(hand, step) } catch (failure) { issue = failure.message }

  function replace(changes) {
    setError('')
    update({ ...hand, ...changes })
  }

  function changePlayer(seat, changes) {
    replace({ players: hand.players.map((player, i) => seat === i ? { ...player, ...changes } : player) })
  }

  function append(type) {
    const action = type === 'next' ? { type } : { type, seat: trace.seat }
    if (type === 'bet' || type === 'raise') action.to = Number(raise)
    const actions = [...hand.actions.slice(0, step), action]
    try {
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
      <p className="subtle-line">Asientos en orden desde el botón. Usa fichas enteras y ante individual.</p>
      <div className="form-grid">
        <Field label="Jugadores"><select value={hand.players.length} disabled={hand.actions.length > 0} onChange={(event) => {
          const size = Number(event.target.value)
          replace({ players: Array.from({ length: size }, (_, i) => hand.players[i] ?? emptySeat()), hero: Math.min(size - 1, hand.hero) })
        }}>{[2, 3, 4, 5, 6, 7, 8, 9].map((size) => <option key={size}>{size}</option>)}</select></Field>
        <Field label="Tu posición"><select value={hand.hero} onChange={(event) => replace({ hero: Number(event.target.value) })}>
          {positions.map((position, i) => <option key={position} value={i}>{position}</option>)}
        </select></Field>
        {[['sb', 'Ciega pequeña'], ['bb', 'Ciega grande'], ['ante', 'Ante individual']].map(([key, label]) =>
          <TextField key={key} label={label} type="number" min="0" step="1" value={hand[key]} onChange={(event) => replace({ [key]: numeric(event.target.value) })} />)}
      </div>
      {trace && trace.live.filter((seat) => seat !== hand.hero).length > 0 && !trace.state[hand.hero].folded && <p className="muted">Stack efectivo frente a cada rival · {trace.live.filter((seat) => seat !== hand.hero).map((seat) => positions[seat] + ' ' + Math.min(trace.state[seat].stack, trace.state[hand.hero].stack)).join(' · ')}</p>}
      <div className="poker-seats">
        {hand.players.map((player, seat) => <div key={seat} className="poker-seat" data-active={trace?.seat === seat}>
          <strong>{positions[seat]}{seat === hand.hero && ' · Tú'}</strong>
          <TextField label={'Stack ' + positions[seat]} type="number" min="1" step="1" value={player.stack}
            onChange={(event) => changePlayer(seat, { stack: numeric(event.target.value) })} />
          {(seat === hand.hero || showResult) && player.cards.map((card, i) => <CardField key={i} label={positions[seat] + ' · carta ' + (i + 1)} card={card}
            update={(next) => changePlayer(seat, { cards: player.cards.map((value, n) => i === n ? next : value) })} />)}
          {trace && <small>{trace.state[seat].folded ? 'Fold' : trace.state[seat].stack ? trace.state[seat].stack + ' fichas' : 'All-in'}</small>}
        </div>)}
      </div>
    </details>
    <p className="subtle-line">{trace ? streets[trace.street] : 'Preflop'} · {trace ? trace.state.reduce((total, row) => total + row.paid, 0) + ' fichas comprometidas' : 'Completa la mesa'}</p>
    <div className="board-strip" aria-label="Cartas comunitarias">
      {hand.board.slice(0, boardLength).map((card, i) => <CardField key={i} card={card} label={i < 3 ? 'Flop ' + (i + 1) : i === 3 ? 'Turn' : 'River'}
        update={(next) => replace({ board: hand.board.map((value, n) => n === i ? next : value) })} />)}
    </div>
    {editing && trace?.seat != null && <>
      <strong>Turno · {positions[trace.seat]}</strong>
      <p className="muted">{trace.toCall > 0 ? 'Por igualar · ' + trace.toCall + ' fichas' : 'Sin apuesta por igualar'}</p>
      {trace.options.some((option) => option === 'bet' || option === 'raise') &&
        <TextField label="Apuesta total en esta calle" type="number" step="1" min="1" value={raise} placeholder={'Mínimo ' + trace.minTo + ' salvo all-in'}
          onChange={(event) => setRaise(event.target.value)} />}
      <div className="button-row">{trace.options.map((type) => <button key={type} type="button" onClick={() => append(type)}>{actionLabels[type]}</button>)}</div>
    </>}
    {editing && trace?.seat == null && trace?.street < 4 && trace.live.length > 1 &&
      <button type="button" onClick={() => append('next')}>Pasar a {streets[trace.street + 1]}</button>}
    {hand.actions.length > 0 && <>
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
    <label className="check"><input type="checkbox" checked={showResult} onChange={(event) => setShowResult(event.target.checked)} />Mostrar cartas rivales y resultado</label>
    {showResult && trace && <ul className="plain-list">
      {trace.pots.map((pot, i) => <li key={i}>{pot.amount} fichas · {pot.returned != null
        ? 'Exceso sin igualar de ' + positions[pot.returned]
        : pot.winners?.length ? 'Ganadores: ' + pot.winners.map((seat) => positions[seat]).join(', ') : 'Ganador pendiente'}</li>)}
    </ul>}
    {(issue || error) && <p className={error || hand.actions.length ? 'error' : 'muted'} role={error ? 'alert' : undefined}>{error || issue}</p>}
  </section>
}

