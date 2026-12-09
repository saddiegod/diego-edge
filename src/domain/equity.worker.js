import { headsUpEquity, immediateOuts } from './holdem.js'

self.onmessage = ({ data: { hero, board, range, samples } }) => {
  try {
    const report = headsUpEquity(hero, board, range, samples)
    const outs = range.length === 1 ? immediateOuts(hero, range[0].cards, board) : null
    self.postMessage({ report, outs })
  } catch (failure) {
    self.postMessage({ error: failure.message })
  }
}
