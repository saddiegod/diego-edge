import assert from 'node:assert/strict'
import test from 'node:test'
import { strToU8, zipSync } from 'fflate'
import { ledger } from '../src/domain/finance.js'
import { tournamentPerformance, tournamentReport } from '../src/domain/tournamentPerformance.js'
import { applyImportBatch, DEMO_HEADER, emptyImportDemo, importMatches, importMetrics, readSyntheticSummaries,
  revertImportBatch, seedManualExample, validateImport } from '../src/domain/tournamentImport.js'
import { inspectImportFiles, syntheticFiles, syntheticZip } from '../src/data/tournamentImportFiles.js'

const day = '2026-12-02'
const stamp = '2026-12-03T00:00:00Z'
const files = syntheticFiles(day)
const [first, omaha, short, satellite] = (await inspectImportFiles(files)).rows.map(({ row }) => row)
const selected = (row, action = null, confirmedWarnings = false) => ({ row, action, confirmedWarnings })
const accept = (state, record) => ({ id: record.id, revision: record.revision })

test('el resumen de aceptación conserva campos e integra un torneo y dos entradas', () => {
  assert.equal(first.day, day)
  assert.equal(first.startTime, '10:15:30')
  assert.equal(first.fieldSize, 494)
  assert.equal(first.place, 80)
  assert.equal(first.buyIn, 100)
  assert.equal(first.rake, 8)
  assert.deepEqual(importMetrics(first), { entries: 2, cost: 200, awards: 0, net: -200, prize: 0, fees: 16,
    roi: -1, relative: 80 / 494, surpassed: 414 / 493 })
  assert.equal((importMetrics(first).relative * 100).toFixed(2), '16.19')
  assert.equal((importMetrics(first).surpassed * 100).toFixed(2), '83.98')
  const state = applyImportBatch(emptyImportDemo(), [selected(first)], 'acceptance', stamp)
  assert.equal(state.records.length, 1)
  assert.equal(state.records[0].payload.resultTime, undefined)
  assert.equal(ledger({ opening: 1000 }, state.records, []).balance, 800)
  assert.deepEqual(tournamentPerformance(state.records).points.map(({ amount }) => amount), [0, -200])
  assert.equal(tournamentReport(state.records.map(({ payload }) => payload)).entries, 2)
})

test('PLO, Short Deck, bounty, T$ y tickets conservan clasificación y moneda', () => {
  assert.equal(omaha.game, 'Pot Limit Omaha')
  assert.equal(omaha.fieldKind, 'entries')
  assert.equal(omaha.format, 'Bounty Hunters')
  assert.equal(omaha.award.currency, 'USD')
  assert.equal(importMetrics(omaha).net, 550)
  assert.equal(short.game, 'Short Deck')
  assert.deepEqual(short.award, { kind: 'tmoney', currency: 'T$', amount: 350 })
  assert.equal(importMetrics(short).prize, 0)
  assert.equal(satellite.award.kind, 'ticket')
  assert.equal(importMetrics(satellite).prize, 0)
  assert.equal(importMetrics({ ...first, award: { kind: 'cash', currency: 'EUR', amount: 100 } }), null)
})

test('ignora bolsa global, conserva ausencias y bloquea formatos monetarios ambiguos', () => {
  const base = DEMO_HEADER + '\nTournament #991, Sin datos, Hold’em No Limit\nTournament started 2026/12/02\n494 Players\nTotal Prize Pool: $1500\n'
  const [unknown] = readSyntheticSummaries(base + 'Buy-in: $0.92+$0.08')
  assert.equal(unknown.award, null)
  assert.equal(unknown.startTime, null)
  assert.equal(unknown.reentries, null)
  assert.equal(unknown.fieldKind, null)
  assert.throws(() => validateImport(unknown), /reentradas/)
  const [ambiguous] = readSyntheticSummaries(base + 'Buy-in: $0,92+$0.08\nYou made 0 re-entries and received a total of $1 EUR.')
  assert.equal(ambiguous.buyIn, null)
  assert.equal(ambiguous.unsupportedCost, true)
  assert.equal(importMetrics(ambiguous), null)
  const [conflicting] = readSyntheticSummaries(base + 'Buy-in: $1\n80th : Hero, $0\nYou finished the tournament in 81st place.\nYou made 0 re-entries and received a total of $1.')
  assert.equal(conflicting.warnings.length, 2)
  assert.throws(() => applyImportBatch(emptyImportDemo(), [selected(conflicting)], 'conflict', stamp), /discrepancias/)
})

test('deduplica por clave canónica y una actualización idéntica no mueve dinero', () => {
  const state = applyImportBatch(emptyImportDemo(), [selected(first)], 'original', stamp)
  const exact = importMatches({ ...first, originalId: '00' + first.originalId }, state.records).exact
  assert.equal(exact.id, state.records[0].id)
  assert.throws(() => applyImportBatch(state, [selected(first)], 'duplicate', stamp), /coincidencia/)
  const choice = accept(state, exact)
  assert.equal(applyImportBatch(state, [selected(first, choice)], 'no-change', stamp), state)
  assert.throws(() => applyImportBatch(emptyImportDemo(), [selected(first), selected(first)], 'duplicate-in-batch', stamp), /más de una vez/)
  const update = applyImportBatch(state, [selected({ ...first, award: { ...first.award, amount: 350 } }, choice)], 'update', stamp)
  assert.equal(update.records.length, 1)
  assert.equal(ledger({ opening: 1000 }, update.records, []).balance, 1150)
  assert.throws(() => revertImportBatch(update, 'original', stamp), /modificados después/)
  const reverted = revertImportBatch(update, 'update', stamp)
  assert.equal(ledger({ opening: 1000 }, reverted.records, []).balance, 800)
})

test('una coincidencia manual exige revisión y recupera el registro previo al revertir', () => {
  const initial = seedManualExample(emptyImportDemo(), first, stamp)
  const manual = importMatches(first, initial.records).manual[0]
  assert.ok(manual)
  assert.throws(() => applyImportBatch(initial, [selected(first)], 'silent', stamp), /coincidencia/)
  const updated = applyImportBatch(initial, [selected(first, accept(initial, manual))], 'merge', stamp)
  assert.equal(updated.records.length, 1)
  assert.equal(updated.records[0].payload.originalId, first.originalId)
  const undone = revertImportBatch(updated, 'merge', stamp)
  assert.deepEqual(undone.records[0].payload, manual.payload)
  const added = applyImportBatch(emptyImportDemo(), [selected(first)], 'new', stamp)
  const reverted = revertImportBatch(added, 'new', stamp)
  assert.equal(reverted.records[0].payload.voided, true)
  assert.equal(ledger({ opening: 0 }, reverted.records, []).balance, 0)
  assert.equal(tournamentPerformance(reverted.records).points.length, 1)
})

test('ZIP y múltiples TXT, con rechazo de archivos reales, corruptos y tamaño descomprimido', async () => {
  const example = new File([await syntheticZip(day)], 'ejemplos.zip')
  assert.equal((await inspectImportFiles([example])).rows.length, 4)
  const regular = new File([(await files[0].text()).split('\n').slice(1).join('\n')], 'sin-marca.txt')
  const result = await inspectImportFiles([regular, new File(['garbage'], 'roto.zip'), ...files.slice(1, 3)])
  assert.equal(result.rows.length, 2)
  assert.equal(result.warnings.length, 2)
  assert.match(result.warnings[0], /solo admite archivos sintéticos/)
  const archive = zipSync({ 'carpeta/a.txt': strToU8('0'.repeat(70 * 1024)), 'omitido.png': strToU8('no es texto') })
  const oversized = await inspectImportFiles([new File([archive], 'grande.zip')])
  assert.equal(oversized.rows.length, 0)
  assert.match(oversized.warnings[0], /excede/)
})
