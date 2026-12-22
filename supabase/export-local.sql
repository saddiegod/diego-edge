-- Solo lectura. Sustituye el texto de ejemplo por el correo de la cuenta anterior.
select jsonb_build_object(
  'version', 1, 'userId', u.id,
  'legacySettings', jsonb_build_object('base_capital', u.raw_user_meta_data->'base_capital'),
  'legacySessions', coalesce((select jsonb_agg(to_jsonb(s) order by s.id) from public.sessions s where s.user_id=u.id),'[]'::jsonb),
  'legacyDailyHabits', coalesce((select jsonb_agg(to_jsonb(h) order by h.id) from public.daily_habits h where h.user_id=u.id),'[]'::jsonb),
  'records', '[]'::jsonb
) as diego
from auth.users u where lower(u.email)=lower('TU_CORREO');
