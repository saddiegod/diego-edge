-- Ejecutar manualmente tras verificar respaldo, esquema y cuenta existente.
-- La versión anterior ya debe estar retirada. Las tablas quedan solo en lectura
-- para el cliente. El admin conserva sus privilegios para respaldar y restaurar.
begin;

alter table public.sessions enable row level security;
alter table public.daily_habits enable row level security;

revoke all on public.sessions, public.daily_habits from public, anon, authenticated;
grant select on public.sessions, public.daily_habits to authenticated;

-- Las políticas restrictivas también limitan políticas permisivas previas.
create policy diego_legacy_owner_gate on public.sessions as restrictive
  to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy diego_legacy_owner_gate on public.daily_habits as restrictive
  to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy diego_legacy_owner_read on public.sessions for select
  to authenticated using ((select auth.uid()) = user_id);
create policy diego_legacy_owner_read on public.daily_habits for select
  to authenticated using ((select auth.uid()) = user_id);

commit;
