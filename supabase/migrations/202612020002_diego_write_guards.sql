begin;

-- Las escrituras deben obedecer el control de revisión de la RPC.
revoke insert, update on public.diego_records from authenticated;
revoke update (payload, revision, mutation_id, updated_at) on public.diego_records from authenticated;
alter policy diego_owner on public.diego_records
  using ((select auth.uid()) = user_id and ((select auth.jwt())->>'is_anonymous') is distinct from 'true');
alter policy diego_history_owner on public.diego_ledger_history
  using ((select auth.uid()) = user_id and ((select auth.jwt())->>'is_anonymous') is distinct from 'true');

create table public.diego_write_receipts (
  user_id uuid not null,
  mutation_id uuid not null,
  record_id uuid not null,
  kind text not null,
  base_revision integer not null,
  request_hash text not null,
  primary key (user_id, mutation_id),
  foreign key (user_id, record_id) references public.diego_records (user_id, id) on delete cascade
);
alter table public.diego_write_receipts enable row level security;
revoke all on public.diego_write_receipts from public, anon, authenticated;

-- Los reintentos conservan su confirmación cuando otro dispositivo ya guardó
-- una revisión posterior. El recibo pertenece a la misma transacción.
create or replace function public.diego_save_record(
  p_id uuid, p_kind text, p_payload jsonb, p_revision integer, p_mutation uuid
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  saved public.diego_records;
  requested_hash text := pg_catalog.md5(p_payload::text);
  already_saved boolean := false;
begin
  if actor is null or (auth.jwt()->>'is_anonymous') = 'true' then
    raise exception 'Se necesita autenticación' using errcode = '42501';
  end if;
  if p_revision is null or p_revision < 0 or p_id is null or p_mutation is null
    or p_kind is null or p_payload is null then
    raise exception 'Registro incompleto' using errcode = '22023';
  end if;

  select * into saved from public.diego_records
  where user_id = actor and id = p_id and kind = p_kind
    and mutation_id = p_mutation and revision = p_revision + 1 and payload = p_payload;
  already_saved := saved.id is not null;

  if not already_saved then
    if p_revision = 0 then
      insert into public.diego_records (user_id, id, kind, payload, mutation_id)
      values (actor, p_id, p_kind, p_payload, p_mutation)
      on conflict (user_id, id) do nothing
      returning * into saved;
    else
      update public.diego_records
      set payload = p_payload, revision = p_revision + 1,
          mutation_id = p_mutation, updated_at = now()
      where user_id = actor and id = p_id and kind = p_kind
        and revision = p_revision and mutation_id <> p_mutation
      returning * into saved;
    end if;
  end if;

  if saved.id is not null then
    insert into public.diego_write_receipts (user_id, mutation_id, record_id, kind, base_revision, request_hash)
    values (actor, p_mutation, p_id, p_kind, p_revision, requested_hash)
    on conflict (user_id, mutation_id) do nothing;

    if not exists (
      select 1 from public.diego_write_receipts
      where user_id = actor and mutation_id = p_mutation and record_id = p_id
        and kind = p_kind and base_revision = p_revision and request_hash = requested_hash
    ) then
      raise exception 'El identificador de guardado ya está en uso' using errcode = '22023';
    end if;
  else
    select record.* into saved
    from public.diego_write_receipts as receipt
    join public.diego_records as record on (record.user_id, record.id) = (receipt.user_id, receipt.record_id)
    where receipt.user_id = actor and receipt.mutation_id = p_mutation and receipt.record_id = p_id
      and receipt.kind = p_kind and receipt.base_revision = p_revision and receipt.request_hash = requested_hash;
  end if;

  return case when saved.id is null then null else to_jsonb(saved) end;
end;
$$;

revoke all on function public.diego_save_record(uuid, text, jsonb, integer, uuid) from public, anon;
grant execute on function public.diego_save_record(uuid, text, jsonb, integer, uuid) to authenticated;

commit;
