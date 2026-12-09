import { evaluateHand, validateCards } from './holdem.js'

export const streets = ['Preflop', 'Flop', 'Turn', 'River', 'Showdown']
export const positionNames = [
  [], [], ['BTN/SB', 'BB'], ['BTN', 'SB', 'BB'], ['BTN', 'SB', 'BB', 'CO'],
  ['BTN', 'SB', 'BB', 'UTG', 'CO'], ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'],
  ['BTN', 'SB', 'BB', 'UTG', 'LJ', 'HJ', 'CO'], ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'LJ', 'HJ', 'CO'],
  ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'MP', 'LJ', 'HJ', 'CO'],
]
const validChips = (amount) => Number.isSafeInteger(amount) && amount >= 0 && amount <= 1e9
const labels = { fold: 'Fold', check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise' }
export const actionLabels = labels

export function reconstruct(hand, limit = hand.actions.length) {
  const n = hand.players.length
  if (n < 2 || n > 9 || !hand.players.every((player) => validChips(player.stack) && player.stack > 0)
    || ![hand.sb, hand.bb, hand.ante].every(validChips) || hand.sb <= 0 || hand.bb < hand.sb) {
    throw new Error('Completa los stacks y las ciegas antes de registrar acciones.')
  }
  if (hand.board.length !== 5 || hand.players.some(({ cards }) => cards.length !== 2)) throw new Error('Revisa las cartas de la mesa.')
  validateCards([...hand.board, ...hand.players.flatMap(({ cards }) => cards)].filter(Boolean))
  const state = hand.players.map(({ stack }) => ({ stack, street: 0, paid: 0, folded: false, actedAt: null }))
  const put = (player, chips, street = true) => {
    player.stack -= chips
    player.paid += chips
    if (street) player.street += chips
  }
  for (const player of state) put(player, Math.min(hand.ante, player.stack), false)
  const sbSeat = n === 2 ? 0 : 1
  const bbSeat = n === 2 ? 1 : 2
  put(state[sbSeat], Math.min(hand.sb, state[sbSeat].stack))
  put(state[bbSeat], Math.min(hand.bb, state[bbSeat].stack))
  let street = 0
  let high = hand.bb
  let minimum = hand.bb
  let cursor = (bbSeat + 1) % n
  function turn() {
    if (street === 4 || state.filter((player) => !player.folded).length <= 1) return null
    const funded = state.filter((player) => !player.folded && player.stack > 0)
    if (funded.length === 1) {
      const last = funded[0]
      const maxPaid = Math.max(...state.filter((p) => p !== last && !p.folded).map((p) => p.street))
      return last.street < maxPaid ? state.indexOf(last) : null
    }
    for (let i = 0; i < n; i += 1) {
      const seat = (cursor + i) % n
      const player = state[seat]
      if (!player.folded && player.stack > 0 && (player.actedAt == null || player.street < high)) return seat
    }
    return null
  }
  function available() {
    const seat = turn()
    if (seat == null) return { seat, options: [], toCall: 0 }
    const player = state[seat]
    const offered = state.filter((p) => p !== player && !p.folded)
    const contested = offered.some((p) => p.stack > 0)
    const amount = contested ? high : Math.max(...offered.map((p) => p.street))
    const toCall = Math.max(0, amount - player.street)
    const options = toCall ? ['fold', 'call'] : ['check']
    if (contested && player.stack > toCall && (player.actedAt == null || high - player.actedAt >= minimum)) {
      options.push(amount === 0 ? 'bet' : 'raise')
    }
    return { seat, options, toCall }
  }
  for (const action of hand.actions.slice(0, limit)) {
    const { seat, options, toCall } = available()
    if (action.type === 'next') {
      if (seat != null || street >= 4 || state.filter((p) => !p.folded).length <= 1) throw new Error('Completa las acciones pendientes antes de cambiar de calle.')
      street += 1
      high = 0
      minimum = hand.bb
      cursor = 1
      for (const player of state) { player.street = 0; player.actedAt = null }
      continue
    }
    if (action.seat !== seat || !options.includes(action.type)) throw new Error('La acción no corresponde al turno del jugador.')
    const player = state[seat]
    if (action.type === 'fold') player.folded = true
    if (action.type === 'call') put(player, Math.min(toCall, player.stack))
    if (action.type === 'bet' || action.type === 'raise') {
      const increase = action.to - high
      const increment = action.to - player.street
      if (!validChips(action.to) || increase <= 0 || increment > player.stack || (increase < minimum && increment !== player.stack)) {
        throw new Error('La apuesta debe alcanzar el mínimo o usar todo el stack.')
      }
      put(player, increment)
      if (increase >= minimum) minimum = increase
      high = action.to
    }
    player.actedAt = high
    cursor = (seat + 1) % n
  }
  const live = state.flatMap((player, seat) => player.folded ? [] : [seat])
  const levels = [...new Set(state.map(({ paid }) => paid))].filter(Boolean).sort((a, b) => a - b)
  let last = 0
  const pots = levels.map((level) => {
    const contributing = state.flatMap((player, i) => player.paid >= level ? [i] : [])
    const amount = (level - last) * contributing.length
    last = level
    const eligible = contributing.filter((i) => !state[i].folded)
    if (contributing.length === 1) return { amount, returned: contributing[0], eligible }
    let winners = live.length === 1 ? live : null
    if (street === 4 && hand.board.every(Boolean) && eligible.every((i) => hand.players[i].cards.every(Boolean)) && eligible.length) {
      const scores = eligible.map((i) => evaluateHand([...hand.board, ...hand.players[i].cards]).value)
      winners = eligible.filter((_, i) => scores[i] === Math.max(...scores))
    }
    return { amount, eligible, winners }
  })
  return { state, street, ...available(), minTo: high + minimum, live, pots,
    pot: pots.reduce((sum, item) => sum + (item.returned == null ? item.amount : 0), 0) }
}

export function validateDraft(detail) {
  validateCards([...detail.board, ...detail.players.flatMap(({ cards }) => cards)].filter(Boolean))
  if (!detail.actions.length) return
  reconstruct(detail)
}

export function decisionAt(hand, step, trace = reconstruct(hand, step)) {
  if (trace.seat !== hand.hero) return null
  const hero = trace.state[hand.hero]
  const call = Math.min(trace.toCall, hero.stack)
  // Cap every contribution at the amount the hero could contest after calling.
  // This keeps an opponent's unmatchable shove out of the pot odds.
  const pot = trace.state.reduce((sum, player) => sum + Math.min(player.paid, hero.paid + call), 0)
  const headsUp = trace.live.length === 2
  const opponent = trace.live.find((seat) => seat !== hand.hero)
  const effective = headsUp ? Math.min(hero.stack, trace.state[opponent].stack) : null
  let streetStart = step
  while (streetStart > 0 && hand.actions[streetStart - 1].type !== 'next') streetStart -= 1
  const start = streetStart === step ? trace : reconstruct(hand, streetStart)
  const sprPot = start.state.reduce((sum, player) => sum + player.paid, 0)
  const sprStack = headsUp && start.live.length === 2 ? Math.min(start.state[hand.hero].stack, start.state[opponent].stack) : null
  return {
    hero: hand.players[hand.hero].cards,
    board: hand.board.slice(0, [0, 3, 4, 5][trace.street]),
    position: positionNames[hand.players.length][hand.hero],
    street: streets[trace.street], headsUp, pot, call, effective, sprPot, sprStack,
    actions: hand.actions.slice(streetStart, step).map((action) => positionNames[hand.players.length][action.seat] + ' ' + labels[action.type] +
      (action.to != null ? ' ' + action.to : '')),
  }
}
