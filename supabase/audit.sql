-- Solo metadatos. Ejecutar como administrador antes de publicar.
select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('sessions', 'daily_habits', 'diego_records');

select tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename in ('sessions', 'daily_habits', 'diego_records')
order by tablename, policyname;

select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name in ('sessions', 'daily_habits', 'diego_records')
order by table_name, ordinal_position;

select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name in ('sessions', 'daily_habits', 'diego_records', 'diego_ledger_history')
order by table_name, grantee, privilege_type;
