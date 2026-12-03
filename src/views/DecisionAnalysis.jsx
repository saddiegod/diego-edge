import { useState } from 'react'
import { decisionAt } from '../domain/handReplay.js'
import { stackToPot } from '../domain/holdem.js'
import { callMath } from '../domain/poker.js'
import { expandRange, RANGE_CLASSES } from '../domain/ranges.js'
import { useEquity, equitySummary } from './useEquity.js'
import { VisualCard } from './VisualCards.jsx'
import { Field, TextField } from './ui.jsx'

export function DecisionAnalysis({ hand, trace, step }) {
  const data = decisionAt(hand, step, trace)
  if (!data) return <p className="muted">Usa los pasos de la mano para analizar una decisión en tu turno.</p>
  return <Decision key={JSON.stringify([step, data, hand.unit, hand.bb])} data={data} unit={hand.unit} bb={hand.bb} />
}

function Decision({ data, unit, bb }) {
  const odds = callMath(data.pot, data.call)
  const spr = stackToPot(data.sprStack, data.sprPot)
  const measure = (chips) => unit === 'bb' ? Number((chips / bb).toFixed(4)) + ' BB' : Number(chips.toFixed(4)) + ' fichas'
  const canRun = data.headsUp && data.hero.every(Boolean) && data.board.every(Boolean)
  return <details className="disclosure decision-card" open>
    <summary>Analizar decisión · {data.position} · {data.street}</summary>
    <p className="muted">{data.hero.filter(Boolean).join(' ') || 'Cartas propias sin registrar'} · {data.board.filter(Boolean).join(' ') || 'Sin cartas comunitarias registradas'}</p>
    <dl className="series-summary">
      <div><dt>Bote disputable antes del call</dt><dd>{measure(data.pot)}</dd></div>
      <div><dt>Coste de pagar</dt><dd>{measure(data.call)}</dd></div>
      {data.effective != null && <div><dt>Stack efectivo restante</dt><dd>{measure(data.effective)}</dd></div>}
      {odds && <div><dt>Pot odds</dt><dd>{(odds.requiredEquity * 100).toFixed(2)}%</dd></div>}
      {spr != null && <div><dt>SPR al inicio de calle</dt><dd>{spr.toFixed(2)}</dd></div>}
    </dl>
    {data.actions.length > 0 && <p className="muted">Acciones previas en esta calle (fichas) · {data.actions.join(' · ')}</p>}
    {odds && <p className="muted">Pot odds exactas para el bote disputable = call ÷ (bote + call). Se excluyen contribuciones que el call no cubre.</p>}
    {spr != null && <p className="muted">SPR = stack efectivo inicial ({measure(data.sprStack)}) ÷ bote inicial ({measure(data.sprPot)}).</p>}
    {canRun ? <OpponentEquity data={data} measure={measure} /> :
      <p className="muted">{data.headsUp ? 'Completa tus dos cartas y el tablero conocido en esta calle para estimar equity.' : 'Este análisis de equity es heads-up. Los botes y stacks multiway requieren un análisis separado.'}</p>}
  </details>
}

function OpponentEquity({ data, measure }) {
  const [mode, setMode] = useState('range')
  const [weights, setWeights] = useState({})
  const [weight, setWeight] = useState('1')
  const [opponent, setOpponent] = useState(['', ''])
  const [samples, setSamples] = useState(4000)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const equity = useEquity()
  const known = new Set([...data.hero, ...data.board])
  const chosen = mode === 'range' ? expandRange(weights) : opponent.every(Boolean) && opponent[0] !== opponent[1] ? [{ cards: opponent, weight: 1 }] : []
  const valid = chosen.filter(({ cards }) => cards.every((card) => !known.has(card)))
  const amount = Number(weight)

  function reset() { setResult(null); setError('') }

  async function analyze() {
    reset()
    try { setResult(await equity.calculate({ hero: data.hero, board: data.board, range: chosen, samples })) }
    catch (failure) { setError(failure.message) }
  }

  return <details className="disclosure">
    <summary>Equity y EV con un rival supuesto</summary>
    <p className="muted">Elige las manos posibles en esta decisión. Las cartas rivales que quedaron registradas al final se conservan ocultas.</p>
    <fieldset disabled={equity.pending} className="equity-inputs">
      <legend>Supuesto rival</legend>
      <div className="button-row">
        <button type="button" aria-pressed={mode === 'range'} onClick={() => { setMode('range'); reset() }}>Rango de manos</button>
        <button type="button" aria-pressed={mode === 'fixed'} onClick={() => { setMode('fixed'); reset() }}>Dos cartas</button>
      </div>
      {mode === 'range' ? <>
        <TextField label="Peso por combinación al seleccionar" type="number" min="0.01" max="1000" step="0.01" value={weight} onChange={(event) => setWeight(event.target.value)} />
        <div className="range-scroll" role="region" aria-label="Matriz Hold’em, 13 por 13" tabIndex={0}>
          <div className="range-matrix">{RANGE_CLASSES.flat().map((name) =>
            <button type="button" key={name} aria-label={weights[name] ? name + ', peso ' + weights[name] : name} aria-pressed={Boolean(weights[name])}
              title={weights[name] ? name + ' · peso ' + weights[name] : name} disabled={!weights[name] && !(amount > 0 && amount <= 1000)}
              onClick={() => {
                const next = { ...weights }
                if (next[name]) delete next[name]
                else next[name] = amount
                setWeights(next)
                reset()
              }}>{name}</button>)}</div>
        </div>
        <p className="muted">Desliza la matriz para ver las demás columnas. Los pares están en la diagonal. Para cambiar un peso, desmarca la clase y vuelve a seleccionarla con el peso nuevo.</p>
        {Object.keys(weights).length > 0 && <p className="range-weights">{Object.entries(weights).map(([name, value]) => name + ' × ' + value).join(' · ')}</p>}
      </> : <div className="form-grid">{opponent.map((card, index) => <VisualCard key={index} label={'Carta supuesta del rival ' + (index + 1)}
        card={card} update={(next) => { setOpponent(opponent.map((old, i) => i === index ? next : old)); reset() }} />)}</div>}
      {mode === 'fixed' && opponent[0] && opponent[0] === opponent[1] && <p className="error" role="alert">Elige dos cartas diferentes.</p>}
      <p>{valid.length} {valid.length === 1 ? 'combinación compatible' : 'combinaciones compatibles'} · {chosen.length - valid.length} bloqueadas</p>
      {valid.length > 0 && <details className="disclosure"><summary>Combinaciones y pesos utilizados</summary>
        <p className="range-weights">{valid.map(({ cards, weight }) => cards.join(' ') + ' × ' + weight).join(' · ')}</p>
      </details>}
      <Field label="Iteraciones si hace falta simular"><select value={samples} onChange={(event) => { setSamples(Number(event.target.value)); reset() }}>
        <option value={1000}>1,000</option><option value={4000}>4,000</option><option value={12000}>12,000</option>
      </select></Field>
      <button className="primary" type="button" disabled={!valid.length} onClick={() => void analyze()}>{equity.pending ? 'Calculando…' : 'Calcular decisión'}</button>
    </fieldset>
    {error && <p className="error" role="alert">{error}</p>}
    {result && <div role="status">
      {equitySummary(result.report).map((row) => <p key={row}>{row}</p>)}
      {data.call > 0 && <p><strong>EV del call · {measure(callMath(data.pot, data.call, result.report.equity).ev)}</strong></p>}
      {result.outs && <p>{result.outs.length} outs inmediatos · {result.outs.join(' ') || 'ninguno'}. Una calle posterior puede cambiar el resultado.</p>}
      <p className="muted">Equity = (victorias + ½ empates) ÷ desenlaces ponderados. EV = equity × bote final − call. Supone showdown sin más apuestas, rake adicional ni ICM.</p>
    </div>}
  </details>
}
