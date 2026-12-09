import { useState } from 'react'
import { addDays } from '../domain/dates.js'
import { recipes, weekBody } from './domain.js'

function WeightTrend({ weights }) {
  if (weights.length < 2) return null
  const samples = new Map()
  for (const row of weights) {
    const day = samples.get(row.day) ?? []
    day.push(row.kg)
    samples.set(row.day, day)
  }
  if (samples.size < 2) return null
  const points = [...samples].map(([day, values]) => ({
    day,
    kg: values.reduce((a, b) => a + b, 0) / values.length,
  }))
  const min = Math.min(...points.map((p) => p.kg)),
    max = Math.max(...points.map((p) => p.kg))
  const start = Date.parse(points[0].day),
    span = Date.parse(points.at(-1).day) - start
  const xy = points.map((p) => [
    15 + (290 * (Date.parse(p.day) - start)) / span,
    max === min ? 45 : 75 - (60 * (p.kg - min)) / (max - min),
  ])
  return (
    <figure className="weight-trend">
      <figcaption>
        Peso medio por día registrado · {min.toFixed(1)}–{max.toFixed(1)} kg
      </figcaption>
      <svg viewBox="0 0 320 90" role="img" aria-label="Tendencia del peso por fecha">
        <polyline
          points={xy.map((p) => p.join(',')).join(' ')}
          fill="none"
          stroke="#a9cdb7"
          strokeWidth="2"
        />
        {xy.map(([x, y], i) => (
          <circle key={points[i].day} cx={x} cy={y} r="3" fill="#d7eadc">
            <title>
              {points[i].day} · {points[i].kg.toFixed(1)} kg
            </title>
          </circle>
        ))}
      </svg>
      <small>
        {points[0].day} — {points.at(-1).day}
      </small>
    </figure>
  )
}
export function Body({ rows, workouts, today, store }) {
  const weights = rows.filter((r) => r.type === 'weight').sort((a, b) => a.day.localeCompare(b.day))
  const { current, previous, change, minutes, days } = weekBody(weights, workouts, today)
  async function save(event) {
    event.preventDefault()
    const form = event.currentTarget,
      fields = new FormData(form)
    if (await store('weight', { day: fields.get('day'), kg: Number(fields.get('weight')) })) form.reset()
  }
  return (
    <section className="coach-section">
      <h2>Evolución física</h2>
      <div className="coach-stats">
        <div>
          <small>Promedio de 7 días</small>
          <strong>{current.mean?.toFixed(1) ?? '—'} kg</strong>
          <small>{current.count} días registrados</small>
        </div>
        <div>
          <small>Actividad esta semana móvil</small>
          <strong>{minutes} min</strong>
          <small>{days} días con entrenamiento</small>
        </div>
      </div>
      <p>
        {change == null
          ? 'La comparación aparece con al menos tres días de peso en cada periodo de siete días.'
          : 'Cambio entre medias de siete días: ' +
            change.toFixed(1) +
            ' kg (media anterior ' +
            previous.mean.toFixed(1) +
            ' kg).'}
      </p>
      <p className="muted">
        La hidratación y las comidas pueden mover el peso de un día a otro. Mira la evolución de varias
        semanas.
      </p>
      <form className="coach-fields" onSubmit={save}>
        <label>
          Peso en kg
          <input name="weight" type="number" min="1" max="600" step=".1" required />
        </label>
        <label>
          Fecha del peso
          <input name="day" type="date" defaultValue={today} max={today} required />
        </label>
        <button>Guardar peso</button>
      </form>
      {weights.length > 0 && (
        <details>
          <summary>Historial de peso ({weights.length})</summary>
          <ul>
            {[...weights].reverse().map((w) => (
              <li key={w.id}>
                {w.day} · {w.kg} kg
              </li>
            ))}
          </ul>
        </details>
      )}
      <WeightTrend weights={weights} />
      <h3>Repeticiones y esfuerzo</h3>
      {workouts.some((w) => w.log.some((p) => p.reps != null)) ? (
        <div className="coach-log">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Ejercicio</th>
                <th>Reps registradas</th>
                <th>Esfuerzo global</th>
              </tr>
            </thead>
            <tbody>
              {[...workouts].reverse().flatMap((w) => {
                const totals = new Map()
                for (const p of w.log)
                  if (p.reps != null) totals.set(p.label, (totals.get(p.label) ?? 0) + p.reps)
                return [...totals].map(([label, n]) => (
                  <tr key={w.id + label}>
                    <td>{w.day}</td>
                    <td>{label}</td>
                    <td>{n}</td>
                    <td>{w.effort ?? '—'}</td>
                  </tr>
                ))
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">Registra tus repeticiones durante una serie para comparar sesiones.</p>
      )}
      <h3>Entrenamientos</h3>
      {workouts.length ? (
        <ul className="plain-list">
          {[...workouts].reverse().map((w) => (
            <li key={w.id}>
              <details>
                <summary>
                  {w.day} · {w.title} · {w.minutes} min
                </summary>
                <p>
                  {w.complete ? 'Rutina terminada' : 'Finalización anticipada'} · Esfuerzo{' '}
                  {w.effort ?? 'sin registrar'}
                  {w.effort != null && '/10'}
                </p>
                {w.log
                  .filter((x) => x.reps != null)
                  .map((x, i) => (
                    <p key={i}>
                      {x.label} · Serie {x.set ?? 1} · {x.reps} repeticiones realizadas
                    </p>
                  ))}
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Tu primer entrenamiento aparecerá aquí al guardarlo.</p>
      )}
    </section>
  )
}
export function Food({ rows, today, store }) {
  const [date, setDate] = useState(today)
  const [recipe, setRecipe] = useState('0')
  const plans = rows.filter((r) => r.type === 'mealPlan' && r.day >= date && r.day <= addDays(date, 6))
  const meals = rows.filter((r) => r.type === 'meal').sort((a, b) => b.day.localeCompare(a.day))
  const ingredients = [...new Set(plans.flatMap((p) => p.ingredients))]
  async function log(e) {
    e.preventDefault()
    const form = e.currentTarget,
      data = new FormData(form),
      note = data.get('note').trim()
    if (note && (await store('meal', { day: today, meal: data.get('meal'), note }))) form.reset()
  }
  return (
    <section className="coach-section">
      <h2>Comidas y bebidas</h2>
      <form className="coach-fields" onSubmit={log}>
        <label>
          Momento
          <select name="meal">
            {['Desayuno', 'Comida', 'Cena', 'Colación', 'Bebida'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          ¿Qué comiste o bebiste?
          <input name="note" required maxLength="500" />
        </label>
        <button>Guardar registro</button>
      </form>
      {meals.length > 0 && (
        <ul className="plain-list">
          {meals.slice(0, 20).map((x) => (
            <li key={x.id}>
              {x.day} · {x.meal} · {x.note}
            </li>
          ))}
        </ul>
      )}
      <h3>Plan de comidas</h3>
      <form
        className="coach-fields"
        onSubmit={async (e) => {
          e.preventDefault()
          const r = recipes[Number(recipe)]
          await store('mealPlan', { day: date, title: r.title, ingredients: r.ingredients })
        }}
      >
        <label>
          Fecha del plan
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value || today)} />
        </label>
        <label>
          Receta
          <select value={recipe} onChange={(e) => setRecipe(e.target.value)}>
            {recipes.map((r, i) => (
              <option key={r.title} value={i}>
                {r.title}
              </option>
            ))}
          </select>
        </label>
        <p>{recipes[Number(recipe)].method}</p>
        <button>Añadir al plan</button>
      </form>
      <h3>Compras para siete días</h3>
      <small>Desde {date}</small>
      {plans.length ? (
        <>
          <ul>
            {plans.map((p) => (
              <li key={p.id}>
                {p.day} · {p.title}
              </li>
            ))}
          </ul>
          <p>{ingredients.join(' · ')}</p>
        </>
      ) : (
        <p className="muted">Añade una receta al plan para reunir sus ingredientes.</p>
      )}
    </section>
  )
}
