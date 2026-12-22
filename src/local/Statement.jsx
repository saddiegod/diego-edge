import { useState } from 'react'
import { cash } from '../life/model.js'
import { statement } from './context.js'
import { write } from './store.js'
export function Statement({ accounts, rows, update, today }) {
  const [batch, review] = useState([])
  const [status, notify] = useState('')
  const [busy, lock] = useState(false)
  async function load(e) {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    review([])
    try {
      if (file.size > 1000000) throw Error('Máximo 1 MB.')
      const result = statement(await file.text(), accounts, rows, today)
      review(result.items)
      notify(result.skipped + ' posibles duplicados omitidos.')
    } catch (err) {
      notify(err.message)
    }
  }
  async function accept() {
    lock(true)
    try {
      const selected = batch.filter((x) => !x.skip)
      await update((s) =>
        selected.reduce((state, { move }) => write(state, 'journal', { day: move.day, lifeV1: move }), s),
      )
      review([])
      notify(selected.length + ' guardados.')
    } catch (err) {
      notify(err.message)
    } finally {
      lock(false)
    }
  }
  return (
    <details>
      <summary>Importar CSV</summary>
      <small>fecha,cuenta,importe,concepto,categoria</small>
      <p>AAAA-MM-DD · gastos negativos · ingresos positivos. Excluye transferencias.</p>
      <input
        aria-label="Estado de cuenta"
        type="file"
        accept=".csv,text/csv"
        disabled={busy}
        onChange={load}
      />
      <p role="status">{status}</p>
      {batch.map(({ move, skip, possible }, i) => (
        <label className="check" key={i}>
          <input
            type="checkbox"
            checked={!skip}
            onChange={() => review(batch.map((x, j) => (i === j ? { ...x, skip: !skip } : x)))}
          />
          {possible ? 'Posible duplicado · ' : ''}
          {accounts.find((a) => a.id === move.account)?.title} · {move.day} · {move.title} · {move.group} ·{' '}
          {cash(move.amount, accounts[0].currency)}
        </label>
      ))}
      {batch.length > 0 && (
        <button disabled={busy || batch.every((x) => x.skip)} onClick={accept}>
          Confirmar importación
        </button>
      )}
    </details>
  )
}
