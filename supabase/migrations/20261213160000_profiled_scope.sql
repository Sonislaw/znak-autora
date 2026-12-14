-- Older writers and readers retain their original contract and historical values.
alter table public.declarations
  add column scope_snapshot jsonb,
  drop constraint declarations_scope_check,
  drop constraint declarations_excluded_check,
  drop constraint declarations_check,
  add constraint declarations_extent_scope_check check (
    (extent = 'all' and scope = '' and excluded = '') or
    (extent = 'part' and scope <> '' and excluded <> '' and
      (scope_snapshot is not null or lower(scope) <> lower(excluded)))
  ),
  add constraint declarations_scope_snapshot_check check (
    (scope_snapshot is null and char_length(scope) <= 58 and char_length(excluded) <= 72)
    or (
      scope_snapshot is not null
      and jsonb_typeof(scope_snapshot) = 'object'
      and scope_snapshot @> '{"schemaVersion": 2}'::jsonb
      and scope_snapshot ?& array['included', 'excluded', 'processes', 'details', 'profileVersion']
    )
  );

create function public.keep_scope_snapshot()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.scope_snapshot is distinct from new.scope_snapshot then
    raise exception using errcode = '23514', message = 'immutable_scope_snapshot';
  end if;
  return new;
end;
$$;

revoke execute on function public.keep_scope_snapshot() from public, anon, authenticated;
create trigger declarations_keep_scope_snapshot before update of scope_snapshot on public.declarations
for each row execute function public.keep_scope_snapshot();

-- Replace the same RPC so creation, idempotency, events and corrections stay in one transaction.
create or replace function public.publish_declaration(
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
    extent, scope, excluded, tasks, signature, statement, confirmation, rules_version, search_text, is_demo, scope_snapshot
  ) values (
    reference_number,
    p_owner, p_attempt, p_fingerprint, p_work->>'name', p_work->>'title', p_work->>'kind', p_work->>'version',
    p_work->>'extent', p_work->>'scope', p_work->>'exclude', p_tasks, p_signature, p_statement, p_confirmation,
    p_rules_version, p_search_text || ' ' || lower(reference_number), p_is_demo, p_work->'snapshot'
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
