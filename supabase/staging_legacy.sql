-- Solo para un proyecto de prueba vacío. No copia filas reales.
-- Si las tablas existen, la transacción falla antes de cambiar permisos.
begin;

create table public.sessions (
  id bigint not null,
  user_id uuid not null references auth.users(id),
  type text not null,
  date text not null,
  amount numeric not null default 0,
  note text,
  rating integer,
  duration bigint,
  pre_note text,
  buyin text,
  archived boolean not null default false,
  primary key (user_id, id)
);

create table public.daily_habits (
  user_id uuid not null references auth.users(id),
  id text not null,
  status boolean not null default false,
  note text,
  primary key (user_id, id)
);

alter table public.sessions enable row level security;
alter table public.daily_habits enable row level security;
revoke all on public.sessions, public.daily_habits from public, anon, authenticated;
grant select on public.sessions, public.daily_habits to authenticated;
create policy staging_sessions_owner on public.sessions for select
  to authenticated using ((select auth.uid()) = user_id);
create policy staging_habits_owner on public.daily_habits for select
  to authenticated using ((select auth.uid()) = user_id);

commit;
