begin;

create table public.diego_records (
  user_id uuid not null default auth.uid() references auth.users(id),
  id uuid not null,
  kind text not null check (kind in ('settings', 'session', 'tournament', 'transaction', 'template', 'activity', 'checkin', 'journal', 'hand')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 65536),
  revision integer not null default 1 check (revision > 0),
  mutation_id uuid not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (case kind
    when 'transaction' then coalesce(
      (payload->>'type') in ('deposit', 'withdrawal', 'bonus', 'rakeback')
      and jsonb_typeof(payload->'amount') = 'number'
      and (payload->>'amount') ~ '^[1-9][0-9]{0,9}$', false)
    when 'tournament' then coalesce(
      (payload->>'buyIn') ~ '^[0-9]{1,10}$'
      and (payload->>'reentries') ~ '^[0-9]{1,3}$'
      and (payload->>'addOns') ~ '^[0-9]{1,10}$'
      and jsonb_typeof(payload->'completed') = 'boolean'
      and ((payload->>'completed') = 'false' or
       ((payload->>'prize') ~ '^[0-9]{1,10}$'
        and (payload->>'bounty') ~ '^[0-9]{1,10}$'
        and (payload->>'otherPrizes') ~ '^[0-9]{1,10}$')), false)
    when 'session' then coalesce(
      jsonb_typeof(payload->'intervals') = 'array'
      and (payload->>'startedAt') ~ '^[0-9]{1,15}$'
      and (payload->>'cashResult' is null or (payload->>'cashResult') ~ '^-?[0-9]{1,10}$'), false)
    else true
  end)
);

alter table public.diego_records enable row level security;
revoke all on public.diego_records from public, anon, authenticated;
grant select, insert on public.diego_records to authenticated;
grant update (payload, revision, mutation_id, updated_at) on public.diego_records to authenticated;
create policy diego_owner on public.diego_records to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Historial de cada cambio de capital o movimiento. La escritura usa el trigger
-- con privilegios restringidos, en la misma transacción que el registro.
create table public.diego_ledger_history (
  user_id uuid not null references auth.users(id),
  record_id uuid not null,
  revision integer not null,
  kind text not null,
  payload jsonb not null,
  saved_at timestamptz not null default now(),
  primary key (user_id, record_id, revision)
);
alter table public.diego_ledger_history enable row level security;
revoke all on public.diego_ledger_history from public, anon, authenticated;
grant select on public.diego_ledger_history to authenticated;
create policy diego_history_owner on public.diego_ledger_history for select to authenticated
  using ((select auth.uid()) = user_id);

create function public.diego_record_history() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.kind in ('settings', 'transaction', 'tournament', 'session') then
    insert into public.diego_ledger_history (user_id, record_id, revision, kind, payload)
    values (new.user_id, new.id, new.revision, new.kind, new.payload);
  end if;
  return new;
end;
$$;

revoke all on function public.diego_record_history() from public, anon, authenticated;
create trigger diego_history after insert or update on public.diego_records
for each row execute function public.diego_record_history();

-- Un reintento con el mismo mutation_id confirma el primer guardado.
-- Si la revisión cambió, devuelve NULL y deja intactas ambas versiones.
create function public.diego_save_record(
  p_id uuid, p_kind text, p_payload jsonb, p_revision integer, p_mutation uuid
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  saved public.diego_records;
begin
  if p_revision = 0 then
    insert into public.diego_records (id, kind, payload, mutation_id)
    values (p_id, p_kind, p_payload, p_mutation)
    on conflict (user_id, id) do nothing
    returning * into saved;
  else
    update public.diego_records
    set payload = p_payload, revision = p_revision + 1,
        mutation_id = p_mutation, updated_at = now()
    where user_id = (select auth.uid()) and id = p_id
      and kind = p_kind and revision = p_revision
      and mutation_id <> p_mutation
    returning * into saved;
  end if;

  if saved.id is null then
    select * into saved from public.diego_records
    where user_id = (select auth.uid()) and id = p_id
      and kind = p_kind and mutation_id = p_mutation;
  end if;
  if saved.id is null then
    return null;
  end if;
  return to_jsonb(saved);
end;
$$;

revoke all on function public.diego_save_record(uuid, text, jsonb, integer, uuid) from public, anon;
grant execute on function public.diego_save_record(uuid, text, jsonb, integer, uuid) to authenticated;

commit;
