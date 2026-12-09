import { addDays } from '../domain/dates.js'

const strength = 'https://www.nhs.uk/live-well/exercise/strength-exercises/'
const warmup = 'https://www.nhs.uk/live-well/exercise/how-to-warm-up-before-exercising/'
export const exercises = {
  march: [
    'Marcha suave',
    'Alterna los pies con pasos cortos. Deja que los brazos acompañen el movimiento.',
    warmup,
  ],
  walk: [
    'Caminar',
    'Elige un recorrido despejado. Mantén un paso cómodo al que puedas conversar.',
    'https://www.nhs.uk/live-well/exercise/walking-for-health/',
  ],
  shoulders: [
    'Círculos de hombros',
    'Deja los brazos sueltos. Eleva suavemente los hombros, llévalos atrás y bájalos. Cambia el sentido.',
    warmup,
  ],
  bend: [
    'Flexión corta de rodillas',
    'Separa los pies al ancho de los hombros. Lleva los brazos delante y baja unos centímetros. Vuelve despacio.',
    warmup,
  ],
  wall: [
    'Flexión en pared',
    'Apoya las manos en una pared firme a la altura del pecho. Mantén el cuerpo alineado, flexiona los codos cerca del cuerpo y empuja con suavidad.',
    strength,
  ],
  chair: [
    'Levantarse de una silla',
    'Usa una silla firme sin ruedas. Planta los pies, inclina el tronco desde la cadera y ponte de pie. Siéntate con control.',
    strength,
  ],
  curl: [
    'Flexión de brazos con peso ligero',
    'Con un peso cómodo en cada mano, acerca las manos a los hombros sin mover los codos hacia delante. Baja despacio.',
    strength,
  ],
  rest: ['Descanso', 'Respira a tu ritmo. Continúa cuando te sientas preparado.', null],
}
export const modes = { strength: 'Fuerza de cuerpo completo', walk: 'Caminata', mobility: 'Movilidad' }
export function plan(mode, minutes, equipment = [], extra = false) {
  if (!Object.hasOwn(modes, mode) || ![10, 20, 30, 45].includes(minutes))
    throw new Error('Rutina no válida')
  const step = (key, seconds, details = {}) => ({ key, seconds, ...details })
  const warm = Math.min(minutes * 12, 300)
  const cool = Math.min(minutes * 12, 300)
  const middle = minutes * 60 - warm - cool
  const result = [step('march', warm, { phase: 'Calentamiento' })]
  if (mode === 'strength') {
    const keys = [
      equipment.includes('chair') ? 'chair' : 'bend',
      'wall',
      ...(equipment.includes('weights') ? ['curl'] : []),
    ]
    const sets = minutes >= 20 ? 2 : 1
    let left = middle
    for (let i = 1; i <= sets; i++)
      for (const key of keys) {
        result.push(
          step(key, 45, { phase: 'Fuerza', set: i, sets, reps: extra ? 6 : 5 }),
          step('rest', 45, { phase: 'Recuperación' }),
        )
        left -= 90
      }
    if (left > 0) result.push(step('walk', left, { phase: 'Caminata cómoda' }))
  } else if (mode === 'mobility') {
    const blocks = Math.ceil(middle / 90)
    for (let i = 0; i < blocks; i++)
      result.push(
        step(
          ['shoulders', 'march', 'bend'][i % 3],
          Math.floor(middle / blocks) + Number(i < middle % blocks),
          { phase: 'Movilidad suave' },
        ),
      )
  } else result.push(step('walk', middle, { phase: 'Caminata cómoda' }))
  result.push(
    step('march', cool, {
      phase: 'Vuelta a la calma',
      cue: 'Acorta los pasos y reduce el ritmo gradualmente.',
    }),
  )
  return result
}

export function newClock(seconds, now) {
  return {
    startedAt: now,
    endAt: now + seconds * 1000,
    remainingMs: seconds * 1000,
    durationMs: seconds * 1000,
  }
}
export function remaining(clock, now) {
  return clock.endAt == null
    ? clock.remainingMs
    : Math.min(clock.remainingMs, Math.max(0, clock.endAt - now))
}
export function toggleClock(clock, now) {
  const ms = remaining(clock, now)
  return { ...clock, remainingMs: ms, endAt: clock.endAt == null ? now + ms : null }
}
export function loggedPhase(session, now, reps) {
  if (
    reps != null &&
    reps !== '' &&
    (!Number.isInteger(Number(reps)) || Number(reps) < 0 || Number(reps) > 99)
  ) {
    throw new Error('Introduce de 0 a 99 repeticiones o deja el campo vacío.')
  }
  const phase = session.steps[session.index]
  return {
    key: phase.key,
    set: phase.set,
    ms: session.clock.durationMs - remaining(session.clock, now),
    reps: reps === '' || reps == null ? null : Number(reps),
  }
}
export function progression(history, recovery) {
  const recent = history.filter((x) => x.mode === 'strength').slice(-2)
  return (
    recovery === 'bien' &&
    recent.length === 2 &&
    recent.every((x) => x.complete && x.effort > 0 && x.effort <= 5 && x.comfort === 'bien')
  )
}
export function weekBody(weights, workouts, today) {
  const summarize = (end) => {
    const from = addDays(end, -6)
    const days = new Map()
    for (const w of weights.filter((w) => w.day >= from && w.day <= end)) {
      const samples = days.get(w.day) ?? []
      samples.push(w.kg)
      days.set(w.day, samples)
    }
    const means = [...days.values()].map((v) => v.reduce((n, x) => n + x, 0) / v.length)
    return {
      count: means.length,
      mean: means.length ? means.reduce((n, x) => n + x, 0) / means.length : null,
    }
  }
  const current = summarize(today),
    previous = summarize(addDays(today, -7))
  const sessions = workouts.filter((x) => x.day >= addDays(today, -6) && x.day <= today)
  return {
    current,
    previous,
    change: current.count >= 3 && previous.count >= 3 ? current.mean - previous.mean : null,
    minutes: sessions.reduce((n, x) => n + x.minutes, 0),
    days: new Set(sessions.filter((x) => x.minutes > 0).map((x) => x.day)).size,
  }
}
export const recipes = [
  {
    title: 'Tacos de frijoles y nopales',
    ingredients: ['Tortillas', 'Frijoles cocidos', 'Nopales', 'Jitomate'],
    method: 'Cuece el nopal picado. Calienta los frijoles y las tortillas, rellena y termina con jitomate.',
  },
  {
    title: 'Avena con plátano',
    ingredients: ['Avena', 'Plátano', 'Canela'],
    method: 'Cuece la avena en agua hasta que esté suave. Añade plátano en rodajas y canela.',
  },
  {
    title: 'Lentejas con verduras',
    ingredients: ['Lentejas', 'Zanahoria', 'Jitomate', 'Cebolla'],
    method: 'Enjuaga las lentejas. Cuécelas con las verduras picadas y agua hasta que estén tiernas.',
  },
  {
    title: 'Huevos a la mexicana',
    ingredients: ['Huevo', 'Jitomate', 'Cebolla', 'Tortillas'],
    method:
      'Saltea la cebolla y el jitomate, añade el huevo y remueve hasta que cuaje por completo. Sirve con tortillas.',
  },
]
