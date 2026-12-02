import { useState } from 'react'
import { combinations, evaluateHand, headsUpEquity, icm, immediateOuts, stackToPot, validateCards } from '../domain/holdem.js'
import { callMath } from '../domain/poker.js'
import { Card, Field, TextField } from './ui.jsx'

function cards(text) {
  return text.trim().split(/\s+/).filter(Boolean).map((card) => card[0].toUpperCase() + card.slice(1).toLowerCase())
}

function parseRange(text) {
  return text.trim().split(/\n+/).filter(Boolean).map((line) => {
    const [hand, weight, extra] = line.split('@')
    if (extra != null) throw new Error('Usa una combinación y un solo peso por línea.')
    return { cards: cards(hand), weight: weight == null ? 1 : Number(weight) }
  })
}

function numbers(text) {
  return text.trim().split(/[\s,]+/).filter(Boolean).map(Number)
}

export function MathLab() {
  const [tool, setTool] = useState('equity')
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')
  function calculate(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setError('')
    setAnswer('')
    try {
      if (tool === 'equity') {
        const hero = cards(data.get('hero'))
        const board = cards(data.get('board'))
        const range = parseRange(data.get('range'))
        const report = headsUpEquity(hero, board, range)
        const outs = range.length === 1 ? immediateOuts(hero, range[0].cards, board) : null
        setAnswer([
          report.method === 'exact' ? 'Enumeración exacta' : 'Estimación Monte Carlo',
          'Equity ' + (report.equity * 100).toFixed(2) + '% · empate ' + (report.tie * 100).toFixed(2) + '%',
          report.trials + ' evaluaciones · ' + report.blocked + ' combinaciones bloqueadas',
          report.error != null && 'Error muestral aproximado (95 %): ±' + (report.error * 100).toFixed(2) + ' puntos porcentuales',
          outs && 'Cartas que te ponen por delante en la próxima calle: ' + (outs.join(', ') || 'ninguna') + '. En flop puede haber cambios en river.',
        ].filter(Boolean).join('\n'))
      } else if (tool === 'icm') {
        setAnswer(icm(numbers(data.get('stacks')), numbers(data.get('payouts'))).map((value, i) => 'Jugador ' + (i + 1) + ': ' + value.toFixed(2)).join('\n'))
      } else if (tool === 'combos') {
        const dead = cards(data.get('dead'))
        validateCards(dead)
        setAnswer(combinations(52 - dead.length, 2) + ' combinaciones de dos cartas entre ' + (52 - dead.length) + ' cartas disponibles.')
      } else if (tool === 'rank') {
        setAnswer(evaluateHand(cards(data.get('rank'))).name)
      } else {
        const spr = stackToPot(Number(data.get('stack')), Number(data.get('pot')))
        if (spr == null) throw new Error('Introduce un bote mayor que cero y un stack válido.')
        setAnswer('SPR ' + spr.toFixed(2))
      }
    } catch (failure) {
      setError(failure.message)
    }
  }

  return <Card title="Motor de estudio · Hold’em" icon="chart">
    <p className="muted">Análisis posterior. Equity heads-up al showdown, sin decisiones futuras ni rake. ICM asigna valor a stacks, sin bounties.</p>
    <Field label="Cálculo"><select value={tool} onChange={(event) => { setTool(event.target.value); setAnswer(''); setError('') }}>
      <option value="equity">Equity y outs</option><option value="rank">Evaluador de cartas</option>
      <option value="combos">Combinaciones y bloqueadores</option><option value="spr">SPR</option><option value="icm">ICM</option>
    </select></Field>
    <form key={tool} className="editor" onSubmit={calculate}>
      {tool === 'equity' && <>
        <TextField label="Tus dos cartas" name="hero" placeholder="As Kd" required />
        <TextField label="Tablero (opcional)" name="board" placeholder="7h 8d 2c" />
        <Field label="Combinaciones rivales · una por línea"><textarea name="range" placeholder={'Qh Qd @ 2\nJs Jh @ 1'} rows="3" required maxLength="30000" /></Field>
        <p className="muted">Peso opcional tras @. Por ejemplo, peso 2 selecciona esa combinación el doble que peso 1.</p>
      </>}
      {tool === 'rank' && <TextField label="Cinco a siete cartas" name="rank" required />}
      {tool === 'combos' && <TextField label="Cartas retiradas (opcional)" name="dead" placeholder="As Ad" />}
      {tool === 'spr' && <div className="form-grid"><TextField label="Stack efectivo" name="stack" type="number" min="0" required />
        <TextField label="Bote" name="pot" type="number" min="1" required /></div>}
      {tool === 'icm' && <>
        <TextField label="Stacks separados por coma" name="stacks" placeholder="4000, 3000, 3000" required />
        <TextField label="Premios separados por coma" name="payouts" placeholder="50, 30, 20" required />
      </>}
      <div><button className="primary">Calcular</button></div>
    </form>
    {answer && <output className="note-preview">{answer}</output>}
    {error && <p role="alert" className="error">{error}</p>}
  </Card>
}

const lessons = [
  ['Probabilidad', 'Cuenta resultados favorables y divide entre resultados equiprobables. Después de conocer seis cartas, quedan 46 posibles cartas para la próxima calle.',
    '¿Qué probabilidad tienen 9 cartas favorables entre 46?', () => 900 / 46, '%'],
  ['Pot odds', 'Compara el coste de pagar con el bote final. Si el bote ya contiene la apuesta rival, añade solamente tu call.',
    'El bote actual es 120 y pagar cuesta 40. ¿Qué equity necesitas?', () => 100 * callMath(120, 40).requiredEquity, '%'],
  ['Equity', 'En heads-up, un empate aporta media victoria. La equity es la fracción esperada del bote.',
    'Ganas 40 de 100 desenlaces y empatas 10. ¿Qué equity tienes?', () => 100 * (40 + 10 / 2) / 100, '%'],
  ['Valor esperado', 'Pondera cada desenlace por su probabilidad y compara el valor de pagar con el de foldear.',
    'Bote 120, call 40 y equity 30 %. ¿Cuál es el EV de pagar respecto a foldear?', () => callMath(120, 40, .3).ev, 'fichas'],
  ['Combinatoria', 'El orden de las dos cartas privadas no importa. Escoger dos entre 52 produce 52 × 51 ÷ 2.',
    '¿Cuántas manos distintas de dos cartas hay en una baraja de 52?', () => combinations(52, 2), 'combinaciones'],
  ['Rangos', 'Un rango enumera manos posibles. Para promediar un resultado, normaliza los pesos de las combinaciones válidas.',
    'Una combinación pesa 3 y otra 1. ¿Qué probabilidad asigna el rango a la primera?', () => 100 * 3 / (3 + 1), '%'],
  ['Bloqueadores', 'Una carta conocida elimina cualquier combinación rival que la contenga. Los pares se forman eligiendo dos palos.',
    'Si tienes un as, ¿cuántos pares de ases puede tener el rival?', () => combinations(3, 2), 'combinaciones'],
  ['SPR', 'Divide el stack efectivo entre el bote al inicio de una calle. El stack efectivo es el menor entre los dos jugadores de este ejemplo.',
    'Tu stack es 1500, el del rival 1200 y el bote 300. ¿Cuál es el SPR?', () => stackToPot(1200, 300), ''],
  ['Varianza', 'La media describe el centro. La varianza mide la distancia cuadrática promedio respecto a la media.',
    'Dos resultados equiprobables son −10 y +10. ¿Cuál es su varianza?', () => (10 ** 2 + (-10) ** 2) / 2, 'fichas²'],
  ['ICM', 'La probabilidad de primer lugar es proporcional al stack. Para estimar el segundo, quita al ganador y recalcula sobre las fichas restantes.',
    'Stacks 75 y 25, con premios 80 y 20. ¿Cuánto vale el stack de 75?', () => icm([75, 25], [80, 20])[0], 'unidades'],
]

export function Academy({ scope }) {
  const [lesson, setLesson] = useState(0)
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState('')
  const [practice, setPractice] = useState(null)
  const [reminders, setReminders] = useState(() => {
    try { return JSON.parse(localStorage.getItem('diego-lessons-' + scope)) ?? {} } catch { return {} }
  })
  const [, explanation, prompt, solution, unit] = lessons[lesson]
  const today = new Date().toISOString().slice(0, 10)
  const due = Object.keys(reminders).find((index) => reminders[index] <= today)
  function chooseLesson(index) {
    setLesson(index); setAnswer(''); setFeedback(''); setPractice(null)
  }
  function newExercise() {
    const pot = 20 * (3 + Math.floor(Math.random() * 12))
    const call = 10 * (1 + Math.floor(Math.random() * 6))
    setPractice({ prompt: 'Bote observado ' + pot + ' y call de ' + call + '. ¿Equity mínima en %?', value: 100 * callMath(pot, call).requiredEquity })
    setAnswer('')
    setFeedback('')
  }
  function schedule(days) {
    const date = new Date()
    date.setDate(date.getDate() + days)
    const next = { ...reminders, [lesson]: date.toISOString().slice(0, 10) }
    setReminders(next)
    try { localStorage.setItem('diego-lessons-' + scope, JSON.stringify(next)) } catch { /* Keep reminder in memory. */ }
  }
  return <Card title="Academia" icon="lab">
    <Field label="Lección"><select value={lesson} onChange={(event) => chooseLesson(Number(event.target.value))}>
      {lessons.map(([title], i) => <option key={title} value={i}>{title}</option>)}
    </select></Field>
    <p>{explanation}</p>
    <p className="muted">{practice?.prompt ?? prompt}</p>
    <form className="editor" onSubmit={(event) => {
      event.preventDefault()
      const expected = practice?.value ?? solution()
      setFeedback(Math.abs(Number(answer) - expected) <= .06 ? 'Correcto.' : 'La respuesta es ' + Number(expected.toFixed(2)) + ' ' + (practice ? '%' : unit) + '.')
    }}>
      <TextField label="Tu respuesta" type="number" step="any" required value={answer} onChange={(event) => setAnswer(event.target.value)} />
      <div className="button-row"><button type="submit">Comprobar</button><button type="button" onClick={newExercise}>Generar ejercicio de pot odds</button></div>
    </form>
    {feedback && <p role="status">{feedback}</p>}
    <div className="button-row">
      <button className="text-button" onClick={() => schedule(3)}>Repasar en tres días</button>
      <button className="text-button" onClick={() => schedule(7)}>Repasar en siete días</button>
      {due != null && <button className="text-button" onClick={() => chooseLesson(Number(due))}>Abrir repaso pendiente</button>}
    </div>
    {reminders[lesson] && <p className="muted">Próximo repaso en este dispositivo · {reminders[lesson]}</p>}
    <p className="subtle-line">Lectura · Michael Acevedo, <i>Modern Poker Theory</i>, fundamentos y torneos. Los ejemplos son propios.</p>
  </Card>
}
