import { useState } from 'react'
import { Dialog, Icon } from '../views/ui.jsx'
import { interpret, lines, clean } from './context.js'
import { cash, cents } from '../life/model.js'
import { write } from './store.js'
const labels = {
  task: 'Pendiente',
  note: 'Diario',
  purchase: 'Compra',
  score: 'Calificación',
  bill: 'Suscripción prevista',
}
export function Capture({ today, rows, records, memory, update, go, text, setText, dateKey }) {
  const [draft, setDraft] = useState(null)
  const [error, warn] = useState('')
  const [busy, lock] = useState(false)
  const [receipt, show] = useState('')
  function prepare(e) {
    e.preventDefault()
    warn('')
    show('')
    if (!text.trim()) return
    try {
      setDraft(interpret(text, today, memory, rows, dateKey))
    } catch (err) {
      warn(err.message)
    }
  }
  const accounts = rows.filter((x) => x.type === 'account' && x.currency === draft?.currency)
  const projects = [
    ...new Set([
      ...lines(memory.projects),
      ...rows.filter((x) => x.type === 'project').map((x) => x.title),
    ]),
  ]
  const move = draft?.type === 'move',
    transfer = draft?.group === 'Transferencia'
  async function confirm(e) {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    const d = { ...draft, ...fields }
    const day = d.day
    try {
      lock(true)
      if (move && day > today) throw Error('Elige una fecha hasta hoy.')
      if (!d.title.trim()) throw Error('Falta el título.')
      let kind = 'journal',
        payload = { day, note: d.title, project: d.project || '' }
      if (move || d.type === 'bill') {
        const amount = draft.amount ?? cents(fields.amount)
        if (!amount) throw Error('Falta el importe.')
        if (move && (!d.account || (transfer && (!d.target || d.account === d.target))))
          throw Error('Revisa las cuentas.')
        const x = move
          ? {
              type: 'move',
              fromText: draft.amount != null,
              group: d.group,
              account: d.account,
              amount,
              day,
              title: d.title,
              ...(transfer ? { target: d.target } : { category: d.category.trim() || 'General' }),
            }
          : {
              type: 'bill',
              group: 'Suscripción',
              currency: d.currency,
              title: d.title,
              amount,
              due: day,
              monthly: d.monthly,
            }
        const duplicate = rows.some(
          (r) =>
            r.type === x.type &&
            r.amount === amount &&
            r.group === x.group &&
            (move
              ? r.day === day && r.account === x.account && r.target === x.target
              : clean(r.title) === clean(x.title) && r.currency === x.currency && !r.done),
        )
        if (duplicate && !window.confirm('Ya hay un registro similar. ¿Guardar otro?')) return
        payload = { day: move ? day : today, lifeV1: x }
      } else if (d.type === 'task') {
        kind = 'activity'
        payload = {
          day,
          title: d.title,
          planned: 0,
          completed: {},
          time: '',
          repeat: false,
          category: 'personal',
        }
      } else if (d.type === 'score') {
        kind = 'score'
        payload = { day, title: d.title, score: d.score, subject: d.subject }
      } else if (d.type === 'purchase') {
        kind = 'purchase'
        payload = { day, title: d.title }
      }
      if (
        !move &&
        records.some(
          (r) =>
            r.kind === kind &&
            r.payload.day === day &&
            clean(r.payload.title || r.payload.note) === clean(d.title),
        ) &&
        !window.confirm('Ya existe una entrada similar. ¿Guardar otra?')
      )
        return
      await update((s) => write(s, kind, payload))
      setText('')
      setDraft(null)
      warn('')
      show((d.group || labels[d.type]) + ' · ' + day)
    } catch (err) {
      warn(err.message)
    } finally {
      lock(false)
    }
  }
  function account(label, name) {
    return (
      <label>
        {label}
        <select required name={name} defaultValue={draft[name]}>
          <option value="">Elegir cuenta</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title}
            </option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <>
      <form className="capture" onSubmit={prepare}>
        <input
          aria-label="Registro rápido"
          placeholder="Escribe o dicta algo…"
          enterKeyHint="go"
          value={text}
          maxLength={500}
          onChange={(e) => {
            setText(e.target.value)
            show('')
            warn('')
          }}
        />
        <button aria-label="Revisar" disabled={!text.trim()}>
          <Icon name="arrow" />
        </button>
      </form>
      {receipt && (
        <button className="receipt" onClick={() => go('Cronología')}>
          {receipt} ↗
        </button>
      )}
      {error && !draft && <p role="alert">{error}</p>}
      {draft && (
        <Dialog
          title={draft.group || labels[draft.type]}
          close={() => {
            setDraft(null)
            warn('')
          }}
        >
          <form className="editor life-form" onSubmit={confirm}>
            <p>{draft.title}</p>
            {(move || draft.type === 'bill') &&
              (draft.amount ? (
                <h2>{cash(draft.amount, draft.currency)}</h2>
              ) : (
                <label>
                  Importe {draft.currency}
                  <input name="amount" required inputMode="decimal" />
                </label>
              ))}
            {move && accounts.length < (transfer ? 2 : 1) ? (
              <button type="button" onClick={() => go('Dinero', draft.currency)}>
                Configurar cuentas en {draft.currency} ↗
              </button>
            ) : (
              <>
                {move && account(draft.suggested ? 'Cuenta sugerida' : 'Cuenta', 'account')}
                {transfer && account('Destino', 'target')}
                {move && !transfer && (
                  <label>
                    Categoría
                    <input
                      name="category"
                      defaultValue={draft.category}
                      placeholder="General"
                      list="categories"
                    />
                  </label>
                )}
                <datalist id="categories">
                  {[...new Set(rows.filter((x) => x.category).map((x) => x.category))].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </datalist>
                {draft.type === 'note' && projects.length > 0 && (
                  <label>
                    Proyecto
                    <select name="project" defaultValue={draft.project}>
                      <option value="">Sin vínculo</option>
                      {projects.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                )}
                {draft.type === 'score' && <small>Sin ponderación · fuera del promedio</small>}
                <label>
                  {draft.type === 'bill' ? 'Próximo cobro' : 'Fecha'}
                  <input
                    type="date"
                    required
                    max={move ? today : undefined}
                    name="day"
                    defaultValue={draft.day}
                  />
                </label>
                {error && <p role="alert">{error}</p>}
                <button disabled={busy} className="primary">
                  Confirmar
                </button>
              </>
            )}
          </form>
        </Dialog>
      )}
    </>
  )
}
