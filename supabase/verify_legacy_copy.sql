-- Ejecutar en el respaldo restaurado y en producción en modo de lectura.
-- Comparar el mismo punto de corte. El resultado no incluye filas ni correos.
select 'sessions' as source, count(*) as rows,
  md5(coalesce(string_agg(md5(to_jsonb(t)::text), '' order by user_id, id), '')) as checksum
from public.sessions as t
union all
select 'daily_habits', count(*),
  md5(coalesce(string_agg(md5(to_jsonb(t)::text), '' order by user_id, id), ''))
from public.daily_habits as t
union all
select 'auth.users: ids y preferencias', count(*),
  md5(coalesce(string_agg(md5(id::text || ':' || coalesce(raw_user_meta_data::text, '')), '' order by id), ''))
from auth.users;
