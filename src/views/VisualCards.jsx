import { useRef, useState } from 'react'
import { deck } from '../domain/holdem.js'
import { Field, TextField } from './ui.jsx'

const suits = { c: '♣', d: '♦', h: '♥', s: '♠' }
const face = (card) => card ? card[0] + suits[card[1]] : '—'

function CardGrid({ label, picked, onPick }) {
  return <div className="card-palette" aria-label={'Paleta: ' + label}>{deck.map((card) => <button key={card} type="button"
    aria-pressed={picked.includes(card)} data-red={['d', 'h'].includes(card[1])} onClick={() => onPick(card)}>{face(card)}</button>)}</div>
}

export function VisualCard({ label, card, update, name }) {
  const palette = useRef(null)
  return <div className="visual-card">
    <Field label={label}><select name={name} value={card} onChange={(event) => update(event.target.value)}>
      <option value="">Desconocida</option>
      {deck.map((value) => <option key={value} value={value}>{face(value)}</option>)}
    </select></Field>
    <details className="disclosure" ref={palette}><summary aria-label={'Selector gráfico: ' + label}>Ver cartas</summary>
      <CardGrid label={label} picked={[card]} onPick={(next) => {
        update(next === card ? '' : next)
        palette.current.open = false
        palette.current.querySelector('summary').focus()
      }} />
    </details>
  </div>
}

export function CardsText({ label, name, placeholder, limit = 7, required }) {
  const [value, setValue] = useState('')
  const picked = value.trim().split(/\s+/).filter(Boolean)
  return <div>
    <TextField {...{ label, name, placeholder, required, value }} onChange={(event) => setValue(event.target.value)} />
    <details className="disclosure"><summary>Elegir cartas</summary>
      <CardGrid label={label} picked={picked} onPick={(card) => {
        if (picked.includes(card)) setValue(picked.filter((current) => current !== card).join(' '))
        else if (picked.length < limit) setValue([...picked, card].join(' '))
      }} />
    </details>
  </div>
}
