export const tournamentAmounts = [0, -100, -150, 150, -100, 700, 600, 575, 1726]
export function tournamentFixture(day, count = 8) {
  const nets = [-100, -50, 300, -250, 800, -100, -25, 1151]
  const games = ['No Limit Hold’em', 'Pot Limit Omaha', 'Omaha de cinco cartas', 'Short Deck']
  return Array.from({ length: count }, (_, i) => {
    const net = nets[i % nets.length]
    const buyIn = Math.max(100, -net)
    const n = String(i + 1).padStart(12, '0')
    return { id: '15000000-0000-4000-8000-' + n, kind: 'tournament', payload: {
      day, game: games[i % games.length], format: i % 2 ? 'Bounty Hunters' : 'Classic', platform: 'GGPoker',
      title: 'Muestra ' + (i + 1), speed: i % 3 ? 'Regular' : 'Turbo', completed: true,
      buyIn, prize: net + buyIn, bounty: 0, otherPrizes: 0, addOns: 0, reentries: 0,
      place: [1, 5, 10, 25, 50, 51, null, 15][i % 8], fieldSize: 100, finalTable: i % 8 < 2 ? i % 8 === 0 : null,
      registeredAt: new Date(Date.parse(day + 'T06:00:00Z') + i * 1000).toISOString(),
    } }
  })
}
