begin;

-- Additional validation for the private document envelopes. This does not
-- rewrite historical rows or expand privileges. Old clients cannot replace a
-- private document with a plain diary note at its reserved per-user key.
create function public.diego_valid_personal_document(record_id uuid, kind text, payload jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  expected text;
  data jsonb := payload->'data';
  step jsonb;
  value jsonb;
  field text;
  slots text[] := '{}';
begin
  expected := case record_id::text
    when '85cd629e-55a2-41b2-af1e-68d2b373b400' then 'profile'
    when '85cd629e-55a2-41b2-af1e-68d2b373b401' then 'layout'
    when '85cd629e-55a2-41b2-af1e-68d2b373b402' then 'minimal'
    when '85cd629e-55a2-41b2-af1e-68d2b373b403' then 'normal'
    when '85cd629e-55a2-41b2-af1e-68d2b373b404' then 'productive'
    else null end;
  if expected is null then return not (payload ? 'personalDocument'); end if;
  if kind <> 'journal' or (payload->>'personalDocument') is distinct from expected
    or jsonb_typeof(data) is distinct from 'object' then return false; end if;
  if expected = 'profile' then
    if data - array['name','age','height','weight','goalWeight','goal'] <> '{}' then return false; end if;
    for field, value in select * from jsonb_each(data) loop
      if jsonb_typeof(value) <> 'string' or length(data->>field) > (case when field='name' then 60 else 240 end) then return false; end if;
      if field not in ('name','goal') and data->>field <> '' then
        if (data->>field) !~ '^[0-9]{1,3}([.][0-9])?$' then return false; end if;
        if (data->>field)::numeric < (case when field='height' then 30 else 1 end)
          or (data->>field)::numeric > (case field when 'age' then 125 when 'height' then 280 else 600 end)
          or (field='age' and (data->>field) !~ '^[0-9]+$') then return false; end if;
      end if;
    end loop;
  elsif expected = 'layout' then
    foreach field in array array['order','hidden'] loop
      if jsonb_typeof(data->field) is distinct from 'array' then return false; end if;
      if jsonb_array_length(data->field)>5 or not ('["schedule","priorities","habits","wellbeing","bankroll"]'::jsonb @> (data->field)) then return false; end if;
    end loop;
  else
    if jsonb_typeof(data->'steps') is distinct from 'array' or coalesce(length(trim(data->>'name')),0) not between 1 and 60 then return false; end if;
    if jsonb_array_length(data->'steps')>30 then return false; end if;
    for step in select * from jsonb_array_elements(data->'steps') loop
      if not coalesce(jsonb_typeof(step)='object' and jsonb_typeof(step->'title')='string'
        and length(trim(step->>'title')) between 1 and 120
        and (step->>'slot') ~ '^[a-zA-Z0-9-]{1,40}$' and (step->>'slot') <> all(slots)
        and jsonb_typeof(step->'planned')='number' and (step->>'planned') ~ '^[1-9][0-9]{0,3}$'
        and (step->>'time') ~ '^($|([01][0-9]|2[0-3]):[0-5][0-9])$'
        and jsonb_typeof(step->'priority')='boolean' and jsonb_typeof(step->'category')='string',false)
        then return false; end if;
      if (step->>'planned')::int >1440 then return false; end if;
      slots := array_append(slots,step->>'slot');
    end loop;
  end if;
  return true;
end;
$$;

alter table public.diego_records add constraint diego_personal_document_shape
  check (public.diego_valid_personal_document(id,kind,payload)) not valid;
commit;
