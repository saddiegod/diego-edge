begin;
create table public.diego_push_devices(
  owner uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check(length(endpoint)<=2048 and endpoint ~ '^https://(fcm[.]googleapis[.]com|([^/.:@]+[.])*push[.]apple[.]com|([^/.:@]+[.])*notify[.]windows[.]com|([^/.:@]+[.])*push[.]services[.]mozilla[.]com)/'),
  keys jsonb not null check(coalesce(keys->>'p256dh' ~ '^[A-Za-z0-9_-]{87}$' and keys->>'auth' ~ '^[A-Za-z0-9_-]{22}$',false)),
  primary key(owner,endpoint)
);
create table public.diego_push_jobs(
  owner uuid not null, id uuid not null, endpoint text not null, due_at timestamptz not null,
  created_at timestamptz not null default now(),
  category text not null check(category in ('Descanso','Entrenamiento','Agenda','Concentración','Prueba')),
  status text not null default 'pending' check(status in ('pending','sending','accepted','failed')),
  attempts smallint not null default 0, lease_until timestamptz, claim_id uuid, response_code integer,
  primary key(owner,id), foreign key(owner,endpoint) references public.diego_push_devices(owner,endpoint) on delete cascade
);
create index diego_push_due on public.diego_push_jobs(due_at) where status in ('pending','sending');
alter table public.diego_push_devices enable row level security;
alter table public.diego_push_jobs enable row level security;
create policy device_owner on public.diego_push_devices to authenticated using (owner=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true') with check (owner=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true');
create policy job_owner on public.diego_push_jobs to authenticated using (owner=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true') with check (owner=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true');
revoke all on public.diego_push_devices,public.diego_push_jobs from public,anon,authenticated;
grant select,delete,insert(owner,endpoint,keys),update(owner,endpoint,keys) on public.diego_push_devices to authenticated;
grant select,delete,insert(owner,id,endpoint,due_at,category) on public.diego_push_jobs to authenticated;
grant all on public.diego_push_devices,public.diego_push_jobs to service_role;

create function public.diego_limit_push_job() returns trigger language plpgsql set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.owner::text,0));
  if new.due_at < now()-interval '1 minute' or new.due_at > now()+interval '90 days'
    or (select count(*) from public.diego_push_jobs where owner=new.owner and status in ('pending','sending')) >= 32
    or (select count(*) from public.diego_push_jobs where owner=new.owner and created_at>=now()-interval '10 minutes') >= 12 then
    raise exception 'Revisa fecha y cantidad de avisos';
  end if;
  return new;
end;
$$;
create trigger diego_limit_push before insert on public.diego_push_jobs for each row execute function public.diego_limit_push_job();

create function public.diego_claim_push() returns setof public.diego_push_jobs language sql security invoker set search_path='' as $$
  update public.diego_push_jobs set status='failed' where status='sending' and attempts>=3 and lease_until<now();
  update public.diego_push_jobs set status='failed' where status='pending' and due_at<now()-interval '10 minutes';
  update public.diego_push_jobs j set status='sending',attempts=j.attempts+1,lease_until=now()+interval '2 minutes',claim_id=gen_random_uuid()
  from (select owner,id from public.diego_push_jobs where due_at<=now() and attempts<3
    and (status='pending' or (status='sending' and lease_until<now())) and (lease_until is null or lease_until<now())
    order by due_at limit 5 for update skip locked) q
  where j.owner=q.owner and j.id=q.id returning j.*
$$;
revoke all on function public.diego_claim_push() from public,anon,authenticated;
grant execute on function public.diego_claim_push() to service_role;
commit;
