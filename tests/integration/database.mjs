import { PGlite } from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const database = new PGlite()
const a = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const b = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
const m1 = '11111111-1111-4111-8111-111111111111'
const m2 = '22222222-2222-4222-8222-222222222222'
await database.exec(`
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
  grant usage on schema auth to anon, authenticated;
  insert into auth.users values ('${a}'), ('${b}');
  create table public.sessions (id bigint, user_id uuid, type text, note text);
  create table public.daily_habits (id text, user_id uuid, note text);
  insert into public.sessions values (1, '${a}', 'sports', 'fixture');
  insert into public.daily_habits values ('journal', '${a}', 'fixture');
`)
await database.exec(await readFile(new URL('../../supabase/migrations/202612020001_diego_records.sql', import.meta.url), 'utf8'))

async function user(owner) {
  await database.exec(`reset role; set request.jwt.claim.sub = '${owner}'; set role authenticated;`)
}

const save = (object, revision, mutation) => database.query(
  "select (public.diego_save_record($1, 'transaction', $2::jsonb, $3, $4))->>'id' as id",
  [id, JSON.stringify({ type: 'deposit', day: '2026-12-02', amount: object }), revision, mutation],
)

await user(a)
await assert.rejects(save(2.5, 0, m1), /check constraint/)
assert.equal((await save(250, 0, m1)).rows[0].id, id)
assert.equal((await save(250, 0, m1)).rows[0].id, id)
assert.equal((await save(300, 1, m2)).rows[0].id, id)
assert.equal((await save(300, 1, m2)).rows[0].id, id)
assert.equal((await save(999, 1, m1)).rows[0].id, null)
assert.equal((await database.query('select count(*)::int as n from public.diego_ledger_history')).rows[0].n, 2)
await assert.rejects(database.exec('delete from public.diego_records'), /permission denied/)
await user(b)
assert.equal((await database.query('select * from public.diego_records')).rows.length, 0)
assert.equal((await database.query('select * from public.diego_ledger_history')).rows.length, 0)
await assert.rejects(database.exec(`
  insert into public.diego_records (user_id, id, kind, payload, mutation_id)
  values ('${a}', '${id}',  'journal', '{}', '${m1}')
`), /row-level security/)
assert.equal((await save(300, 1, m2)).rows[0].id, null)
await database.exec('reset role; set role anon;')
await assert.rejects(database.exec('select * from public.diego_records'), /permission denied/)
await assert.rejects(save(1, 0, m1), /permission denied/)
await database.exec('reset role')
assert.equal((await database.query('select type from sessions')).rows[0].type, 'sports')
assert.equal((await database.query('select note from daily_habits')).rows[0].note, 'fixture')

await database.exec(`
  grant all on public.sessions, public.daily_habits to anon, authenticated;
  alter table public.sessions enable row level security;
  create policy test_permissive on public.sessions to authenticated using (true);
`)
await database.exec(await readFile(new URL('../../supabase/protect_legacy_after_cutover.sql', import.meta.url), 'utf8'))
await user(b)
assert.equal((await database.query('select * from public.sessions')).rows.length, 0)
await user(a)
assert.equal((await database.query('select * from public.sessions')).rows.length, 1)
await assert.rejects(database.exec('delete from public.daily_habits'), /permission denied/)

await database.close()
console.log('PostgreSQL local: migración, RLS entre dos usuarios, acceso anónimo, reintento, conflicto, auditoría y tablas heredadas pasan.')
