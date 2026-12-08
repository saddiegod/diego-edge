import { documentIds } from '../../src/domain/personal.js'
import { PGlite } from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import { asUser, createTestDatabase, other, owner, saveRecord, sqlFile } from './testDatabase.mjs'

const db = await createTestDatabase()
const id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
const m1 = '11111111-1111-4111-8111-111111111111'
const m2 = '22222222-2222-4222-8222-222222222222'
const m3 = '33333333-3333-4333-8333-333333333333'
const makeWrite = (amount, revision, mutation) => ({
  p_id: id, p_kind: 'transaction', p_payload: { type: 'deposit', day: '2026-12-02', amount },
  p_revision: revision, p_mutation: mutation,
})
const save = (amount, revision, mutation, user = owner) => asUser(db, user, (tx) => saveRecord(tx, makeWrite(amount, revision, mutation)))
await assert.rejects(save(2.5, 0, m1), /check constraint/)
assert.equal((await save(250, 0, m1)).id, id)
assert.equal((await save(250, 0, m1)).revision, 1)
assert.equal((await save(300, 1, m2)).revision, 2)
assert.equal((await save(250, 0, m1)).revision, 2)
assert.equal((await save(300, 1, m2)).revision, 2)
assert.equal(await save(999, 1, m3), null)
assert.equal(await save(999, 0, m1), null)
assert.equal((await asUser(db, owner, (tx) => tx.query('select * from public.diego_ledger_history'))).rows.length, 2)
await assert.rejects(asUser(db, owner, (tx) => tx.exec('update public.diego_records set revision = 800')), /permission denied/)
await assert.rejects(asUser(db, owner, (tx) => tx.exec('delete from public.diego_records')), /permission denied/)
await assert.rejects(asUser(db, owner, (tx) => tx.exec('select * from public.diego_write_receipts')), /permission denied/)
for (const table of ['diego_records', 'diego_ledger_history', 'sessions', 'daily_habits']) {
  assert.equal((await asUser(db, other, (tx) => tx.query('select * from public.' + table))).rows.length, 0)
}
assert.equal(await save(300, 1, m2, other), null)
assert.equal((await asUser(db, owner, (tx) => tx.query('select * from public.diego_records'), true)).rows.length, 0)
await assert.rejects(asUser(db, owner, (tx) => saveRecord(tx, makeWrite(1, 0, m1)), true), /autenticación/)
await assert.rejects(db.transaction(async (tx) => {
  await tx.exec('set local role anon')
  await saveRecord(tx, makeWrite(1, 0, m1))
}), /permission denied/)

// Deliberately broad grants on the disposable fixture reproduce the legacy migration input.
await db.exec(`
  grant all on public.sessions, public.daily_habits to anon, authenticated;
  create policy test_permissive on public.sessions to authenticated using (true);
`)
await db.exec(await sqlFile('protect_legacy_after_cutover.sql'))
assert.equal((await asUser(db, other, (tx) => tx.query('select * from public.sessions'))).rows.length, 0)
assert.equal((await asUser(db, owner, (tx) => tx.query('select * from public.sessions'))).rows.length, 3)
await assert.rejects(asUser(db, owner, (tx) => tx.exec('delete from public.daily_habits')), /permission denied/)

const profile = { p_id: documentIds.profile, p_kind: 'journal', p_revision: 0, p_mutation: crypto.randomUUID(),
  p_payload: { personalDocument: 'profile', data: { name: 'Muestra' }, day: '2025-02-03', note: 'Ficha de perfil privado' } }
await asUser(db, owner, tx => saveRecord(tx, profile))
assert.equal(await asUser(db, other, tx => saveRecord(tx, { ...profile, p_revision: 1, p_mutation: crypto.randomUUID() })), null)
assert.equal((await asUser(db, other, tx => tx.query('select id from public.diego_records where id=$1', [profile.p_id]))).rows.length, 0)
assert.equal((await db.query('select * from public.diego_ledger_history where record_id=$1', [profile.p_id])).rows.length, 0)

for (const invalid of [{ ...profile.p_payload, data: { weight: 'abc' } }, { day: '2025-02-03', note: 'Old client' }]) {
  await assert.rejects(asUser(db, owner, tx => saveRecord(tx, { ...profile, p_revision: 1, p_mutation: crypto.randomUUID(), p_payload: invalid })), /constraint/)
}
const endpoint='https://fcm.googleapis.com/fcm/send/synthetic'
const subscription={auth:'a'.repeat(22),p256dh:'b'.repeat(87)}
const insertDevice=(tx,url)=>tx.query('insert into public.diego_push_devices(owner,endpoint,keys) values ($1,$2,$3)',[owner,url,subscription])
await asUser(db,owner,tx=>insertDevice(tx,endpoint))
await assert.rejects(asUser(db,owner,tx=>insertDevice(tx,'https://example.com/synthetic')),/constraint/)
await assert.rejects(asUser(db,other,tx=>insertDevice(tx,endpoint+'a')),/security/)
const job=crypto.randomUUID()
await asUser(db,owner,tx=>tx.query("insert into public.diego_push_jobs(owner,id,endpoint,due_at,category) values ($1,$2,$3,now(),'Prueba')",[owner,job,endpoint]))
assert.equal((await asUser(db,other,tx=>tx.query('select * from public.diego_push_jobs'))).rows.length,0)
await assert.rejects(asUser(db,owner,tx=>tx.query('select * from public.diego_claim_push()')),/permission/)
assert.equal((await db.query('select * from public.diego_claim_push()')).rows.length,1)
assert.equal((await db.query('select * from public.diego_claim_push()')).rows.length,0)
await asUser(db,owner,tx=>tx.query('delete from public.diego_push_devices where endpoint=$1',[endpoint]))
assert.equal((await db.query('select * from public.diego_push_jobs')).rows.length,0)
const before = (await db.query(await sqlFile('verify_legacy_copy.sql'))).rows
const backup = await db.dumpDataDir()
const restored = new PGlite({ loadDataDir: backup })
assert.deepEqual((await restored.query(await sqlFile('verify_legacy_copy.sql'))).rows, before)
assert.equal((await asUser(restored, owner, (tx) => tx.query('select * from public.diego_ledger_history'))).rows.length, 2)
assert.equal((await asUser(restored, other, (tx) => tx.query('select * from public.diego_ledger_history'))).rows.length, 0)
assert.deepEqual((await asUser(restored, owner, tx => tx.query('select payload from public.diego_records where id=$1', [profile.p_id]))).rows[0].payload, profile.p_payload)
await restored.close()
await db.close()
console.log('PostgreSQL local: RLS, RPC, reintentos, revisiones, protección heredada y respaldo restaurado pasan.')
