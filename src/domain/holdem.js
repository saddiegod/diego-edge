const ranks = '23456789TJQKA'
export const deck = [...ranks].flatMap((rank) => [...'cdhs'].map((suit) => rank + suit))
const cardSet = new Set(deck)
export const handNames = ['Carta alta', 'Par', 'Dos pares', 'Trío', 'Escalera', 'Color', 'Full', 'Póker', 'Escalera de color']

export function validateCards(cards) {
  if (cards.some((card) => !cardSet.has(card))) throw new Error('Usa cartas como As, Td o 7h (c trébol, d diamante, h corazón, s pica).')
  if (new Set(cards).size !== cards.length) throw new Error('Una carta solo puede aparecer una vez.')
}

export function* choose(items, count, start = 0, prefix = []) {
  if (count === 0) {
    yield prefix
    return
  }
  for (let index = start; index <= items.length - count; index += 1) {
    yield* choose(items, count - 1, index + 1, [...prefix, items[index]])
  }
}

export function combinations(n, k) {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n) return 0
  let result = 1
  for (let i = 1; i <= Math.min(k, n - k); i += 1) result = result * (n - i + 1) / i
  return result
}

function straightHigh(values) {
  const ordered = [...new Set(values)]
  if (ordered[0] === 14) ordered.push(1)
  for (let i = 0; i < ordered.length - 4; i += 1) if (ordered[i] - ordered[i + 4] === 4) return ordered[i]
  return 0
}

function score(category, tie) {
  return [category, ...tie].reduce((n, value, i) => n + value * 15 ** (5 - i), 0)
}

function scoreHand(cards) {
  const values = cards.map(([rank]) => ranks.indexOf(rank) + 2).sort((a, b) => b - a)
  const byRank = new Map()
  for (const value of values) byRank.set(value, (byRank.get(value) ?? 0) + 1)
  const matching = (count) => [...byRank].filter(([, amount]) => amount === count).map(([rank]) => rank)
  const threes = matching(3)
  const pairs = matching(2)
  const fours = matching(4)
  const singles = matching(1)
  const suits = new Map()
  for (const [rank, suit] of cards) {
    if (!suits.has(suit)) suits.set(suit, [])
    suits.get(suit).push(ranks.indexOf(rank) + 2)
  }
  const flush = [...suits.values()].find((group) => group.length >= 5)?.sort((a, b) => b - a)
  const straightFlush = flush && straightHigh(flush)
  if (straightFlush) return score(8, [straightFlush])
  if (fours.length) return score(7, [fours[0], values.find((rank) => rank !== fours[0])])
  const fullPair = Math.max(threes[1] ?? 0, pairs[0] ?? 0)
  if (threes.length && fullPair) return score(6, [threes[0], fullPair])
  if (flush) return score(5, flush.slice(0, 5))
  const straight = straightHigh(values)
  if (straight) return score(4, [straight])
  if (threes.length) return score(3, [threes[0], ...singles.slice(0, 2)])
  if (pairs.length >= 2) return score(2, [pairs[0], pairs[1], values.find((rank) => rank !== pairs[0] && rank !== pairs[1])])
  if (pairs.length) return score(1, [pairs[0], ...singles.slice(0, 3)])
  return score(0, values.slice(0, 5))
}

export function evaluateHand(cards) {
  if (cards.length < 5 || cards.length > 7) throw new Error('Introduce de cinco a siete cartas.')
  validateCards(cards)
  const value = scoreHand(cards)
  return { value, name: handNames[Math.floor(value / 15 ** 5)] }
}

export function headsUpEquity(hero, board, range, samples = 4000, random = Math.random) {
  if (hero.length !== 2 || ![0, 3, 4, 5].includes(board.length)) throw new Error('Se necesitan dos cartas propias y un tablero vacío, flop, turn o river.')
  validateCards([...hero, ...board])
  if (range.length < 1 || range.length > 1326) throw new Error('Añade entre 1 y 1326 combinaciones rivales.')
  const seen = new Set([...hero, ...board])
  const unique = new Set()
  const options = []
  let blocked = 0
  for (const entry of range) {
    if (entry.cards.length !== 2 || !Number.isFinite(entry.weight) || entry.weight <= 0 || entry.weight > 1e6) throw new Error('Cada combinación necesita dos cartas y un peso positivo de hasta un millón.')
    validateCards(entry.cards)
    const key = [...entry.cards].sort().join('')
    if (unique.has(key)) throw new Error('Agrupa los pesos de combinaciones repetidas.')
    unique.add(key)
    if (entry.cards.some((card) => seen.has(card))) { blocked += 1; continue }
    options.push({ ...entry, rest: deck.filter((card) => !seen.has(card) && !entry.cards.includes(card)) })
  }
  if (!options.length) throw new Error('Todas las combinaciones rivales están bloqueadas por cartas conocidas.')
  const missing = 5 - board.length
  const perCombo = combinations(options[0].rest.length, missing)
  const exact = perCombo * options.length <= 24000
  const trials = Math.min(12000, Math.max(100, Math.round(samples) || 4000))
  let win = 0, tie = 0, total = 0
  function tally(entry, completion, weight) {
    const full = [...board, ...completion]
    const diff = scoreHand([...hero, ...full]) - scoreHand([...entry.cards, ...full])
    if (diff > 0) win += weight
    if (diff === 0) tie += weight
    total += weight
  }
  if (exact) {
    for (const entry of options) for (const completion of choose(entry.rest, missing)) tally(entry, completion, entry.weight)
  } else {
    let sum = 0
    const prefix = options.map(({ weight }) => (sum += weight))
    for (let i = 0; i < trials; i += 1) {
      const draw = random() * sum
      const entry = options[prefix.findIndex((weight) => draw < weight)]
      const pool = [...entry.rest]
      for (let j = 0; j < missing; j += 1) {
        const k = j + Math.floor(random() * (pool.length - j))
        const next = pool[k]
        pool[k] = pool[j]
        pool[j] = next
      }
      tally(entry, pool.slice(0, missing), 1)
    }
  }
  const equity = (win + tie / 2) / total
  const variance = Math.max(0, (win + tie / 4) / total - equity ** 2)
  return { equity, tie: tie / total, blocked, method: exact ? 'exact' : 'simulation',
    trials: exact ? perCombo * options.length : trials, error: exact ? null : 1.96 * Math.sqrt(variance / trials) }
}

export function immediateOuts(hero, opponent, board) {
  if (hero.length !== 2 || opponent.length !== 2 || ![3, 4].includes(board.length)) return null
  const known = [...hero, ...opponent, ...board]
  validateCards(known)
  if (scoreHand([...hero, ...board]) >= scoreHand([...opponent, ...board])) return null
  return deck.filter((card) => !known.includes(card) && scoreHand([...hero, ...board, card]) > scoreHand([...opponent, ...board, card]))
}

export function stackToPot(stack, pot) {
  return Number.isFinite(stack) && Number.isFinite(pot) && stack >= 0 && pot > 0 ? stack / pot : null
}

export function icm(stacks, payouts) {
  if (stacks.length < 2 || stacks.length > 9 || !payouts.length || payouts.length > stacks.length ||
    stacks.some((v) => !Number.isFinite(v) || v <= 0) ||
    payouts.some((v, i) => !Number.isFinite(v) || v < 0 || (i > 0 && v > payouts[i - 1]))) {
    throw new Error('Introduce de 2 a 9 stacks positivos y premios ordenados de mayor a menor.')
  }
  const sums = Array(stacks.length).fill(0)
  function distribute(mask, rank, probability, remaining) {
    if (rank >= payouts.length || payouts[rank] === 0) return
    for (const [index, stack] of stacks.entries()) {
      const bit = 1 << index
      if (!(mask & bit)) continue
      const share = probability * stack / remaining
      sums[index] += payouts[rank] * share
      distribute(mask ^ bit, rank + 1, share, remaining - stack)
    }
  }
  distribute((1 << stacks.length) - 1, 0, 1, stacks.reduce((a, b) => a + b))
  return sums
}
