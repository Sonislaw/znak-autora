create sequence public.declaration_numbers as bigint maxvalue 999999999999999;

create table public.declarations (
  id bigint generated always as identity primary key,
  number text not null unique check (number ~ '^ZA-[0-9]{4}-[0-9]{4,15}$'),
  owner_id uuid references auth.users(id) on delete set null,
  attempt uuid not null,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  creator_name text not null check (char_length(creator_name) between 1 and 54),
  title text not null check (char_length(title) between 1 and 80),
  kind text not null check (kind in (
    'Tekst', 'Książka', 'Ilustracja', 'Fotografia', 'Grafika', 'Muzyka',
    'Podcast', 'Film', 'Napisy', 'Rękodzieło', 'Projekt', 'Kod', 'Inna praca'
  )),
  work_version text not null check (char_length(work_version) between 1 and 32),
  extent text not null check (extent in ('all', 'part')),
  scope text not null check (char_length(scope) <= 58),
  excluded text not null check (char_length(excluded) <= 72),
  tasks text[] not null,
  signature text not null,
  statement text not null,
  confirmation text not null,
  rules_version text not null,
  search_text text not null,
  issued_at timestamptz not null default now(),
  status text not null default 'active' check (status in ('active', 'suspended', 'withdrawn', 'superseded')),
  replacement_id bigint references public.declarations(id),
  is_demo boolean not null default true,
  unique (owner_id, attempt),
  check ((extent = 'all' and scope = '' and excluded = '') or
         (extent = 'part' and scope <> '' and excluded <> '' and lower(scope) <> lower(excluded))),
  check ((status = 'superseded') = (replacement_id is not null)),
  check (id is distinct from replacement_id),
  check (rules_version <> '0.1' or tasks <@ array[
    'typos', 'punctuation', 'noise', 'mask', 'search', 'organize', 'dictate', 'transcribe'
  ]),
  check (array_position(tasks, null) is null)
);

create index declarations_registry_order on public.declarations (is_demo, issued_at desc, id desc);
create index declarations_owner_order on public.declarations (owner_id, issued_at desc, id desc);

create table public.declaration_events (
  id bigint generated always as identity primary key,
  declaration_id bigint not null references public.declarations(id),
  actor_id uuid references auth.users(id) on delete set null,
  status text not null check (status in ('active', 'suspended', 'withdrawn', 'superseded')),
  reason text not null check (char_length(reason) between 1 and 800),
  created_at timestamptz not null default now()
);

create index declaration_events_order on public.declaration_events (declaration_id, id);

alter table public.declarations enable row level security;
alter table public.declaration_events enable row level security;

revoke all on table public.declarations, public.declaration_events from public, anon, authenticated;
grant select, insert, update on table public.declarations to service_role;
grant select, insert on table public.declaration_events to service_role;
grant usage, select on sequence public.declaration_numbers, public.declarations_id_seq, public.declaration_events_id_seq to service_role;

create function public.publish_declaration(
  p_owner uuid,
  p_attempt uuid,
  p_fingerprint text,
  p_work jsonb,
  p_tasks text[],
  p_signature text,
  p_statement text,
  p_confirmation text,
  p_rules_version text,
  p_search_text text,
  p_is_demo boolean,
  p_replaces text default null
) returns public.declarations
language plpgsql
set search_path = ''
as $$
declare
  issued public.declarations;
  previous public.declarations;
  serial text;
  number_year text;
  reference_number text;
begin
  if p_owner is null then
    raise exception using errcode = '42501', message = 'owner_required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_owner::text || ':' || p_attempt::text, 0));
  select * into issued from public.declarations where owner_id = p_owner and attempt = p_attempt;
  if found then
    if issued.fingerprint <> p_fingerprint or issued.is_demo <> p_is_demo then
      raise exception using errcode = '23505', message = 'attempt_conflict';
    end if;
    return issued;
  end if;

  if p_replaces is not null then
    select * into previous from public.declarations where number = p_replaces for update;
    if not found or previous.owner_id is distinct from p_owner or previous.is_demo <> p_is_demo then
      raise exception using errcode = 'P0002', message = 'declaration_missing';
    end if;
    if previous.status <> 'active' then
      raise exception using errcode = '55000', message = 'status_conflict';
    end if;
  end if;

  serial := nextval('public.declaration_numbers')::text;
  number_year := to_char(now() at time zone 'Europe/Warsaw', 'YYYY');
  reference_number := 'ZA-' || number_year || '-' || lpad(serial, greatest(4, char_length(serial)), '0');
  insert into public.declarations (
    number, owner_id, attempt, fingerprint, creator_name, title, kind, work_version,
    extent, scope, excluded, tasks, signature, statement, confirmation, rules_version, search_text, is_demo
  ) values (
    reference_number,
    p_owner, p_attempt, p_fingerprint, p_work->>'name', p_work->>'title', p_work->>'kind', p_work->>'version',
    p_work->>'extent', p_work->>'scope', p_work->>'exclude', p_tasks, p_signature, p_statement, p_confirmation,
    p_rules_version, p_search_text || ' ' || lower(reference_number), p_is_demo
  ) returning * into issued;

  insert into public.declaration_events (declaration_id, actor_id, status, reason)
    values (issued.id, p_owner, 'active', 'Opublikowano oświadczenie twórcy.');

  if p_replaces is not null then
    update public.declarations set status = 'superseded', replacement_id = issued.id where id = previous.id;
    insert into public.declaration_events (declaration_id, actor_id, status, reason)
      values (previous.id, p_owner, 'superseded', 'Twórca opublikował korektę deklaracji.');
  end if;

  return issued;
end;
$$;

create function public.withdraw_declaration(p_number text, p_owner uuid, p_reason text, p_is_demo boolean)
returns public.declarations
language plpgsql
set search_path = ''
as $$
declare
  entry public.declarations;
begin
  select * into entry from public.declarations where number = p_number for update;
  if not found or p_owner is null or entry.owner_id is distinct from p_owner or entry.is_demo <> p_is_demo then
    raise exception using errcode = 'P0002', message = 'declaration_missing';
  end if;
  if entry.status = 'withdrawn' then
    return entry;
  end if;
  if entry.status not in ('active', 'suspended') then
    raise exception using errcode = '55000', message = 'status_conflict';
  end if;
  update public.declarations set status = 'withdrawn' where id = entry.id returning * into entry;
  insert into public.declaration_events (declaration_id, actor_id, status, reason)
    values (entry.id, p_owner, 'withdrawn', p_reason);
  return entry;
end;
$$;

create function public.declaration_snapshot(p_number text, p_is_demo boolean)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'entry', to_jsonb(d),
    'replacement', replacement.number,
    'events', coalesce(
      (select jsonb_agg(jsonb_build_object('status', e.status, 'reason', e.reason, 'created_at', e.created_at) order by e.id desc)
       from public.declaration_events e where e.declaration_id = d.id),
      '[]'::jsonb
    )
  )
  from public.declarations d
  left join public.declarations replacement on replacement.id = d.replacement_id
  where d.number = p_number and d.is_demo = p_is_demo
$$;

revoke execute on function public.publish_declaration(uuid, uuid, text, jsonb, text[], text, text, text, text, text, boolean, text) from public, anon, authenticated;
revoke execute on function public.withdraw_declaration(text, uuid, text, boolean) from public, anon, authenticated;
revoke execute on function public.declaration_snapshot(text, boolean) from public, anon, authenticated;
grant execute on function public.publish_declaration(uuid, uuid, text, jsonb, text[], text, text, text, text, text, boolean, text) to service_role;
grant execute on function public.withdraw_declaration(text, uuid, text, boolean) to service_role;
grant execute on function public.declaration_snapshot(text, boolean) to service_role;
