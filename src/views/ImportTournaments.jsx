import { useEffect, useState } from 'react'
import { changeImportDemo, readImportDemo } from '../data/cache.js'
import { inspectImportFiles, syntheticFiles, syntheticZip } from '../data/tournamentImportFiles.js'
import { dateTimeAt } from '../domain/dates.js'
import { centsFrom, dollarsInput, ledger, usd } from '../domain/finance.js'
import { applyImportBatch, emptyImportDemo, importKey, importMatches, importMetrics, revertImportBatch, seedManualExample } from '../domain/tournamentImport.js'
import { gameLabel, GAMES } from '../domain/tournaments.js'
import { TournamentPerformance } from './TournamentPerformance.jsx'
import { Card, Dialog, Empty, Field, PageHeading, TextField } from './ui.jsx'

const names = { cash: 'Efectivo', tmoney: 'T$', ticket: 'Ticket', other: 'Otro premio' }
const money = (value) => Number.isSafeInteger(value) ? usd(value) : '—'
const pct = (value, digits = 2) => Number.isFinite(value) ? (value * 100).toFixed(digits) + '%' : '—'

function awardLabel(award) {
  if (!award) return 'Sin premio individual registrado'
  if (award.kind === 'cash') return money(award.amount) + ' ' + (award.currency ?? '(moneda sin confirmar)')
  if (award.kind === 'tmoney') return 'T$' + (dollarsInput(award.amount) || '—')
  return award.description || names[award.kind]
}

function MoneyEdit({ label, value, change }) {
  const [input, setInput] = useState(() => Number.isSafeInteger(value) ? dollarsInput(value) : '')
  return <TextField label={label} inputMode="decimal" value={input} onChange={(event) => {
    const next = event.target.value
    setInput(next)
    try { change(centsFrom(next, { optional: true })) } catch { change(NaN) }
  }} />
}

function RowEditor({ draft, update, records }) {
  const { row, action, included, confirmedWarnings } = draft
  const metrics = importMetrics(row)
  const { exact, manual } = importMatches(row, records)
  const edit = (changes) => update({ row: { ...row, ...changes }, action: null, confirmedWarnings: false })
  const editNumber = (key, event) => edit({ [key]: event.target.value === '' ? null : Number(event.target.value) })
  const editPrize = (changes) => edit({ award: { ...row.award, ...changes } })
  const selectAction = (event) => {
    const value = event.target.value
    const target = [exact, ...manual].find((entry) => entry?.id === value)
    update({ action: target ? { id: target.id, revision: target.revision } : value === 'separate' ? { kind: 'separate' } : null })
  }
  return <tr>
    <td>
      <label className="check"><input type="checkbox" checked={included} onChange={(event) => update({ included: event.target.checked })} />
        <strong>{gameLabel(row.game)} · {row.title}</strong>
      </label>
      <small>#{row.originalId} · {row.day ?? 'Fecha sin confirmar'}{row.startTime ? ' · Inicio ' + row.startTime : ''}</small>
      <small>{[row.format, row.speed, draft.name].filter(Boolean).join(' · ')}</small>
    </td>
    <td>
      <small>{row.place ?? '—'} / {row.fieldSize ?? '—'} · {pct(metrics?.relative)} del field</small>
      <small>Rivales superados {pct(metrics?.surpassed)}</small>
    </td>
    <td>
      <small>{metrics?.entries ?? '—'} entradas · {money(metrics?.cost)} de coste</small>
      <small>Comisión total {money(metrics?.fees)}</small>
      <small>Premio individual · {awardLabel(row.award)}</small>
      <strong>Neto en efectivo {money(metrics?.net)} · ROI {pct(metrics?.roi, 0)}</strong>
    </td>
    <td>
      {(exact || manual.length > 0) && <Field label={exact ? 'Torneo ya registrado' : 'Posible coincidencia manual'}>
        <select value={action?.id ?? action?.kind ?? ''} onChange={selectAction}>
          <option value="">No aplicar a ningún registro</option>
          {exact ? <option value={exact.id}>{exact.payload.voided ? 'Restaurar registro de prueba' : 'Actualizar registro de prueba'}</option> : <>
            {manual.map((record) => <option key={record.id} value={record.id}>Fusionar con {record.payload.title}</option>)}
            <option value="separate">Confirmar que es otro torneo</option>
          </>}
        </select>
      </Field>}
      {row.warnings.map((warning) => <p className="muted" key={warning}>{warning}</p>)}
      {row.warnings.length > 0 && <label className="check"><input type="checkbox" checked={confirmedWarnings}
        onChange={(event) => update({ confirmedWarnings: event.target.checked })} />Confirmo los datos revisados</label>}
      <details className="disclosure import-row-edit">
        <summary>Editar datos</summary>
        <div className="import-edit-fields">
          <TextField label="ID original" inputMode="numeric" value={row.originalId} maxLength="20" onChange={(event) => edit({ originalId: event.target.value })} />
          <TextField label="Nombre" value={row.title} maxLength="120" onChange={(event) => edit({ title: event.target.value })} />
          <Field label="Modalidad"><select value={GAMES.some(([key]) => key === row.game) ? row.game : row.game == null ? '' : 'other'}
            onChange={(event) => edit({ game: event.target.value === 'other' ? '' : event.target.value || null })}>
            <option value="">Sin confirmar</option>
            {GAMES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}<option value="other">Otra modalidad</option>
          </select></Field>
          {row.game != null && !GAMES.some(([key]) => key === row.game) &&
            <TextField label="Otra modalidad" value={row.game} maxLength="100" onChange={(event) => edit({ game: event.target.value })} />}
          {[['format', 'Formato'], ['speed', 'Velocidad']].map(([key, label]) => <TextField key={key} label={label} value={row[key] ?? ''}
            maxLength="100" onChange={(event) => edit({ [key]: event.target.value || null })} />)}
          <TextField label="Día del torneo" type="date" value={row.day ?? ''} onChange={(event) => edit({ day: event.target.value || null })} />
          <TextField label="Inicio según archivo" type="time" step="1" value={row.startTime ?? ''} onChange={(event) => edit({ startTime: event.target.value || null })} />
          <MoneyEdit label="Buy-in por entrada (USD)" value={row.buyIn} change={(buyIn) => edit({ buyIn, unsupportedCost: false })} />
          <MoneyEdit label="Comisión incluida (USD)" value={row.rake} change={(rake) => edit({ rake })} />
          {[['fieldSize', 'Participantes'], ['place', 'Posición'], ['reentries', 'Reentradas']].map(([key, label]) =>
            <TextField key={key} label={label} type="number" min={key === 'reentries' ? 0 : 1} value={row[key] ?? ''}
              onChange={(event) => editNumber(key, event)} />)}
          <Field label="Tipo de premio"><select value={row.award?.kind ?? ''} onChange={(event) => {
            const kind = event.target.value
            edit({ award: kind ? { kind, amount: null, currency: kind === 'tmoney' ? 'T$' : null } : null })
          }}>
            <option value="">Sin confirmar</option>{Object.entries(names).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select></Field>
          {row.award?.kind === 'cash' && <Field label="Moneda del premio"><select value={row.award.currency ?? ''}
            onChange={(event) => editPrize({ currency: event.target.value || null })}>
            <option value="">Sin confirmar</option><option value="USD">USD</option><option value="EUR">EUR</option>
          </select></Field>}
          {['cash', 'tmoney'].includes(row.award?.kind) &&
            <MoneyEdit key={row.award.kind} label="Importe individual" value={row.award.amount} change={(amount) => editPrize({ amount })} />}
          {['ticket', 'other'].includes(row.award?.kind) &&
            <TextField label="Descripción del premio" value={row.award.description ?? ''} maxLength="140" onChange={(event) => editPrize({ description: event.target.value })} />}
        </div>
      </details>
    </td>
  </tr>
}

export function ImportTournaments({ owner, today, back }) {
  const [state, setState] = useState(null)
  const [drafts, setDrafts] = useState([])
  const [warnings, setWarnings] = useState([])
  const [message, setMessage] = useState(null)
  const [working, setWorking] = useState(false)
  const [inspected, setInspected] = useState(null)
  const [undo, setUndo] = useState(null)

  useEffect(() => {
    let active = true
    readImportDemo(owner).then((saved) => { if (active) setState(saved ?? emptyImportDemo()) })
      .catch(() => { if (active) setMessage({ error: true, text: 'No se pudo abrir el historial local de prueba.' }) })
    return () => { active = false }
  }, [owner])

  const marked = drafts.filter(({ included }) => included)
  const active = state?.records.filter(({ payload }) => !payload.voided) ?? []
  const bankroll = ledger({ opening: 0 }, active, [])

  async function review(files) {
    if (!files.length || !state) return
    setWorking(true)
    setMessage(null)
    setWarnings([])
    try {
      const result = await inspectImportFiles(files)
      const current = await readImportDemo(owner) ?? emptyImportDemo()
      setState(current)
      const seen = new Set()
      setDrafts(result.rows.map(({ row, name }, id) => {
        const key = importKey(row)
        const included = !importMatches(row, current.records).exact && !seen.has(key)
        seen.add(key)
        return { id, row, name, included, action: null, confirmedWarnings: false }
      }))
      setWarnings(result.warnings)
    } catch (error) { setMessage({ error: true, text: error.message }) }
    finally { setWorking(false) }
  }

  async function persist(apply, done) {
    setWorking(true)
    setMessage(null)
    try {
      const result = await changeImportDemo(owner, (saved) => apply(saved ?? emptyImportDemo()))
      setState(result)
      done(result)
    } catch (error) {
      setMessage({ error: true, text: error.message })
      try { setState(await readImportDemo(owner) ?? emptyImportDemo()) } catch { /* Keep the current review if the cache is unavailable. */ }
    } finally { setWorking(false) }
  }

  function confirm() {
    const id = crypto.randomUUID()
    void persist((saved) => applyImportBatch(saved, marked, id, new Date().toISOString()), (result) => {
      const count = result.batches.find((batch) => batch.id === id)?.changed.length ?? 0
      setDrafts([])
      setMessage({ text: count ? count + (count === 1 ? ' torneo aplicado al saldo de prueba.' : ' torneos aplicados al saldo de prueba.')
        : 'Los registros de prueba ya tenían esos datos. El saldo quedó igual.' })
    })
  }

  async function downloadExamples() {
    const url = URL.createObjectURL(await syntheticZip(today))
    const link = document.createElement('a')
    link.href = url
    link.download = 'Diego-0.7-ejemplos.zip'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <>
    <PageHeading title="Importar torneos" subtitle="Pruebas con resultados sintéticos">
      <button onClick={back}>Volver</button>
    </PageHeading>
    <div className="dashboard-grid import-workspace">
      <Card title="Seleccionar archivos" className="full-width" icon="sessions">
        <p>Los resultados de esta pantalla quedan en este navegador y se muestran en un bankroll de prueba. Los archivos de PokerCraft están deshabilitados.</p>
        <Field label="Resúmenes sintéticos TXT o ZIP">
          <input type="file" accept=".txt,.zip" multiple disabled={!state || working} onChange={(event) => {
            const files = [...event.target.files]
            event.target.value = ''
            void review(files)
          }} />
        </Field>
        <div className="button-row">
          <button disabled={!state || working} onClick={() => void review(syntheticFiles(today))}>Cargar ejemplos</button>
          <button disabled={!state || working} onClick={() => void downloadExamples().catch(() => setMessage({ error: true, text: 'No se pudo generar el ZIP de ejemplo.' }))}>Descargar ZIP de ejemplo</button>
          {state && !state.records.length && <button disabled={working} onClick={async () => {
            const { rows } = await inspectImportFiles(syntheticFiles(today).slice(0, 1))
            void persist((saved) => seedManualExample(saved, rows[0].row, new Date().toISOString()),
              () => setMessage({ text: 'Registro manual de prueba guardado. Carga los ejemplos para revisar la coincidencia.' }))
          }}>Preparar coincidencia manual</button>}
        </div>
      </Card>
      {(message || warnings.length > 0) && <div className="full-width">
        {message && <p className="notice" role={message.error ? 'alert' : 'status'}>{message.text}</p>}
        {warnings.length > 0 && <ul className="plain-list import-warnings" aria-label="Archivos omitidos">
          {warnings.map((text, i) => <li key={i}>{text}</li>)}
        </ul>}
      </div>}
      {drafts.length > 0 && <Card title="Revisar resultados" className="full-width">
        <form onSubmit={(event) => { event.preventDefault(); if (marked.length && !working) confirm() }}>
          <fieldset className="import-table-fieldset" disabled={working}>
            <p className="muted">{marked.length} de {drafts.length} marcados. Confirma las coincidencias. El ROI en efectivo excluye T$, tickets y otros premios.</p>
            <div className="game-table-scroll" role="region" tabIndex={0} aria-label="Tabla editable de torneos detectados">
              <table className="import-table">
                <thead><tr>{['Torneo', 'Posición', 'Resultado', 'Revisión'].map((column) => <th scope="col" key={column}>{column}</th>)}</tr></thead>
                <tbody>{drafts.map((draft) => <RowEditor key={draft.id + '-' + draft.name} {...{ draft }}
                  records={state.records} update={(patch) => setDrafts((old) => old.map((item) => item.id === draft.id ? { ...item, ...patch } : item))} />)}</tbody>
              </table>
            </div>
            <div className="button-row">
              <button type="submit" className="primary" disabled={!marked.length}>Confirmar lote de prueba</button>
              <button type="button" onClick={() => { setDrafts([]); setWarnings([]) }}>Cancelar revisión</button>
            </div>
          </fieldset>
        </form>
      </Card>}
      <Card title="Bankroll de prueba" className="full-width">
        <div className="balance-breakdown">
          <div><span>Saldo de prueba</span><strong>{money(bankroll.balance)}</strong></div>
          <div><span>Torneos cerrados</span><strong>{active.filter(({ payload }) => payload.completed).length}</strong></div>
          <div><span>Entradas en torneos cerrados</span><strong>{active.reduce((total, { payload }) => total + (payload.completed ? 1 + payload.reentries : 0), 0)}</strong></div>
        </div>
      </Card>
      {active.length > 0 && <div className="full-width"><TournamentPerformance records={active} today={today}
        open={(_, { existing }) => setInspected(existing.payload)} /></div>}
      <Card title="Historial de importaciones de prueba" className="full-width">
        {!state?.batches.length ? <Empty>Sin importaciones confirmadas.</Empty> : <ul className="plain-list">
          {state.batches.toReversed().map((batch) => <li key={batch.id}>
            <div className="summary-line"><span>{dateTimeAt(Date.parse(batch.registeredAt)).replace('T', ' · ')} · {batch.changed.length} {batch.changed.length === 1 ? 'registro' : 'registros'}</span>
              {batch.revertedAt ? <small>Revertido</small> : <button disabled={working} onClick={() => setUndo(batch)}>Revertir lote</button>}</div>
          </li>)}
        </ul>}
      </Card>
    </div>
    {undo && <Dialog title="Revertir lote de prueba" close={() => { if (!working) setUndo(null) }}>
      <p>Se anularán los torneos nuevos y se restaurarán los registros anteriores. Si algún registro cambió después, el lote quedará intacto.</p>
      <div className="button-row">
        <button disabled={working} onClick={() => setUndo(null)}>Cancelar</button>
        <button className="primary" disabled={working} onClick={() => {
          const id = undo.id
          setUndo(null)
          void persist((saved) => revertImportBatch(saved, id, new Date().toISOString()),
            () => setMessage({ text: 'Lote de prueba revertido.' }))
        }}>Confirmar reversión</button>
      </div>
    </Dialog>}
    {inspected && <Dialog title={inspected.title} close={() => setInspected(null)}>
      <p>{gameLabel(inspected.game)} · {inspected.day} · {inspected.place ?? '—'} / {inspected.fieldSize ?? '—'}</p>
      <p>Premio individual · {awardLabel(inspected.importedAward)}</p>
      <p>Inicio según archivo · {inspected.startTime ?? 'Sin hora'}</p>
    </Dialog>}
  </>
}
