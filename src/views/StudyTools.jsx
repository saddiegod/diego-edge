import { CardsText } from './VisualCards.jsx'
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

export function MathLab({ tool = 'equity' }) {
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
      } else if (tool === 'outs') {
        const hero = cards(data.get('hero')), opponent = cards(data.get('opponent')), board = cards(data.get('board'))
        if (hero.length !== 2 || opponent.length !== 2 || ![3, 4].includes(board.length)) throw new Error('Introduce dos cartas por jugador y un flop o turn.')
        const result = immediateOuts(hero, opponent, board)
        setAnswer(result == null ? 'La mano propia ya va por delante o empata.' : result.length + ' outs inmediatos · ' + (result.join(' ') || 'ninguno'))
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

  const descriptions = {
    equity: ['Equity', 'Showdown heads-up: (victorias + ½ empates) ÷ desenlaces ponderados. Ejemplo: 40 victorias y 10 empates en 100 observaciones dan 45 %.'],
    outs: ['Outs inmediatos', 'Cuenta las cartas de la próxima calle que te dejan por delante contra una mano conocida. Si quedan dos calles, el rival todavía puede mejorar.'],
    combos: ['Combinatoria', 'Con n cartas disponibles existen n × (n − 1) ÷ 2 manos de dos cartas. Por ejemplo, 52 cartas generan 1326 combinaciones.'],
    rank: ['Evaluador de cartas', 'Compara las mejores cinco cartas entre las disponibles. Un as puede completar A-2-3-4-5 o T-J-Q-K-A.'],
    icm: ['ICM', 'Pondera premios por probabilidades de posición obtenidas a partir de stacks. Con stacks iguales y premios 80 y 20, cada jugador comienza con 50 de valor ICM.'],
    spr: ['Stack to pot ratio', 'Stack efectivo ÷ bote. Si el stack es 1200 y el bote es 300, el SPR es 4. Usa la misma unidad para ambos.'],
  }
  return <Card title={descriptions[tool][0]} icon="chart">
    <p className="muted">{descriptions[tool][1]}</p>
    <form key={tool} className="editor" onSubmit={calculate}>
      {tool === 'equity' && <>
        <CardsText label="Tus dos cartas" name="hero" limit={2} placeholder="As Kd" required />
        <CardsText label="Tablero (opcional)" name="board" limit={5} placeholder="7h 8d 2c" />
        <Field label="Combinaciones rivales · una por línea"><textarea name="range" placeholder={'Qh Qd @ 2\nJs Jh @ 1'} rows="3" required maxLength="30000" /></Field>
        <p className="muted">Peso opcional tras @. Por ejemplo, peso 2 selecciona esa combinación el doble que peso 1.</p>
      </>}
      {tool === 'outs' && <>
        <CardsText label="Tus dos cartas" name="hero" limit={2} required />
        <CardsText label="Cartas del rival" name="opponent" limit={2} required />
        <CardsText label="Flop o turn" name="board" limit={4} required />
      </>}
      {tool === 'rank' && <CardsText label="Cinco a siete cartas" name="rank" required />}
      {tool === 'combos' && <CardsText label="Cartas retiradas (opcional)" name="dead" placeholder="As Ad" />}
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

export function Academy({ scope, initialLesson, training = false, settings, saveSettings, settingsPending }) {
  const [lesson, setLesson] = useState(initialLesson ?? (training ? 1 : 0))
  const [query, setQuery] = useState('')
  const [favoriteOnly, setFavoriteOnly] = useState(false)
  const [saving, setSaving] = useState(false)
  const [studyNotice, setStudyNotice] = useState('')
  const [draftProgress, setDraftProgress] = useState(null)
  const progress = settings.lessons ?? {}
  const study = settingsPending || saving ? draftProgress ?? progress : progress
  async function changeProgress(index, patch) {
    if (saving || settingsPending) return
    const next = { ...study, [index]: { ...study[index], ...patch } }
    setSaving(true)
    setDraftProgress(next)
    setStudyNotice('')
    try { await saveSettings({ lessons: next }); setStudyNotice('Cambio guardado en este equipo.') }
    catch (error) { setStudyNotice(error.message || 'No se pudo guardar el progreso.') }
    finally { setSaving(false) }
  }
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
  return <div className="full-width academy-layout">
    {!training && <Card title="Biblioteca de lecciones" icon="lab">
      <TextField label="Buscar concepto" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      <label className="check"><input type="checkbox" checked={favoriteOnly} onChange={(event) => setFavoriteOnly(event.target.checked)} />Solo favoritas</label>
      <ul className="lesson-list">{lessons.map(([title], i) => ({ title, i })).filter(({ title, i }) =>
        title.toLowerCase().includes(query.toLowerCase().trim()) && (!favoriteOnly || study[i]?.favorite)
      ).map(({ title, i }) => <li key={title} className={i === lesson ? 'selected' : ''}>
        <button className="record-button" onClick={() => chooseLesson(i)}><span><strong>{title}</strong><span>
          {i < 5 ? 'Inicial · aprox. 4 min' : 'Intermedia · aprox. 6 min'}</span></span><small>{study[i]?.reviewedAt ? 'Revisada' : 'Por explorar'}</small></button>
        <small>{study[i]?.reviewedAt ? 'Última revisión · ' + study[i].reviewedAt : 'Sin revisión registrada'}{study[i]?.favorite && ' · Favorita'}</small>
      </li>)}</ul>
    </Card>}
    <Card title={training ? 'Entrenamiento de pot odds' : lessons[lesson][0]} icon="lab">
      {!training && <div className="button-row">
        <button type="button" aria-pressed={Boolean(study[lesson]?.favorite)} disabled={saving || settingsPending}
          onClick={() => void changeProgress(lesson, { favorite: !study[lesson]?.favorite })}>{study[lesson]?.favorite ? 'Quitar de favoritas' : 'Marcar favorita'}</button>
        <button type="button" disabled={saving || settingsPending} onClick={() => void changeProgress(lesson, { reviewedAt: today })}>Marcar revisada</button>
      </div>}
      {studyNotice && <p className="muted" role="status">{studyNotice}</p>}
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
  </Card></div>
}
