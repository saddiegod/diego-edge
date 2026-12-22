import test from 'node:test'
import assert from 'node:assert/strict'
import { backup, empty, unpack, merge, write } from '../src/local/store.js'
test('Migración anterior y restauración sin duplicar ni sobrescribir', async () => {
  const old = await unpack([
    {
      diego: {
        version: 1,
        legacySessions: [{ id: 1, amount: 3 }],
        legacyDailyHabits: [{ id: 'journal', note: 'texto' }],
        legacySettings: { base_capital: { poker: 15 } },
      },
    },
  ])
  const restored = merge(empty(), old)
  assert.deepEqual(merge(restored, old), restored)
  assert.equal(restored.legacyDailyHabits[0].note, 'texto')
  const a = write(restored, 'journal', { note: 'uno' })
  const b = write(a, 'journal', { note: 'dos' }, a.records[0])
  assert.throws(() => merge(a, b))
  assert.equal(b.revisions[0].payload.note, 'uno')
  const copy = await backup(b)
  assert.deepEqual(await unpack(copy), b)
  copy.data.records[0].payload.note = 'alterado'
  await assert.rejects(unpack(copy))
})
