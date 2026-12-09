import { choose, deck } from './holdem.js'

export const RANGE_RANKS = [...'AKQJT98765432']
export const RANGE_CLASSES = RANGE_RANKS.map((rank, row) => RANGE_RANKS.map((other, col) =>
  row === col ? rank + rank : row < col ? rank + other + 's' : other + rank + 'o'))

export function expandRange(weights) {
  const range = []
  for (const cards of choose(deck, 2)) {
    const [a, b] = [...cards].sort((x, y) => RANGE_RANKS.indexOf(x[0]) - RANGE_RANKS.indexOf(y[0]))
    const name = a[0] + b[0] + (a[0] === b[0] ? '' : a[1] === b[1] ? 's' : 'o')
    if (weights[name] != null) range.push({ cards, weight: weights[name] })
  }
  return range
}
