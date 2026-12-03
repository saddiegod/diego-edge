export function financeFixture(day) {
  const tournament = { day, completed: true, reentries: 0, addOns: 0, bounty: 0, otherPrizes: 0,
    platform: 'GGPoker', game: 'No Limit Hold’em', speed: 'Regular', format: 'Classic' }
  return [
    { kind: 'transaction', payload: { day, effectiveTime: '09:00', type: 'deposit', amount: 500 } },
    ...[
      ['09:10', 100, 0], ['09:30', 50, 0], ['10:00', 100, 900], ['10:55', 250, 0], ['11:20', 100, 1426],
    ].map(([resultTime, buyIn, prize], i) => ({ kind: 'tournament', payload: { ...tournament, resultTime, buyIn, prize, title: 'Torneo de prueba ' + (i + 1) } })),
  ]
}

export const fixtureBalances = [1000, 1500, 1400, 1350, 2150, 1900, 3226]
