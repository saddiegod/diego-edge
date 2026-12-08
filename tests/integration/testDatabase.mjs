import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

export const owner = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
export const other = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
export const sqlFile = (path) => readFile(new URL('../../supabase/' + path, import.meta.url), 'utf8')

export async function createTestDatabase({ seedLegacy = true } = {}) {
  const db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
    create function auth.jwt() returns jsonb language sql stable as
      'select nullif(current_setting(''request.jwt.claims'', true), '''')::jsonb';
    grant usage on schema auth to anon, authenticated;
    insert into auth.users values
      ('${owner}', '{"base_capital": {"poker": 50}}'),
      ('${other}', '{}');
  `)
  for (const file of ['staging_legacy.sql', 'migrations/202612020001_diego_records.sql', 'migrations/202612020002_diego_write_guards.sql', 'migrations/202612070001_personal_documents.sql', 'migrations/202612080001_coach_push.sql']) {
    await db.exec(await sqlFile(file))
  }
  if (seedLegacy) await db.exec(`
    insert into public.sessions (user_id, id, type, amount, date, archived, note) values
      ('${owner}', 1786485600000, 'cash', 1, '2026-08-11', false, 'fixture cash'),
      ('${owner}', 1786485600001, 'sports', 500, '11 ago', true, 'fixture sports'),
      ('${owner}', 1786485600002, 'leak', 0, '11 ago', false, 'fixture review');
    insert into public.daily_habits (user_id, id, note)
    values ('${owner}', 'journal', 'fixture note');
  `)
  return db
}

export function asUser(db, userId, action, anonymous = false) {
  return db.transaction(async (tx) => {
    await tx.exec('set local role authenticated')
    await tx.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)",
      [userId, JSON.stringify({ is_anonymous: anonymous })])
    return action(tx)
  })
}

export async function saveRecord(tx, input) {
  const { rows } = await tx.query('select public.diego_save_record($1, $2, $3::jsonb, $4, $5) as record',
    [input.p_id, input.p_kind, JSON.stringify(input.p_payload), input.p_revision, input.p_mutation])
  return rows[0].record
}
