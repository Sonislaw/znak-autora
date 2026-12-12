create table public.moderators (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.reports (
  id uuid primary key,
  declaration_id bigint not null references public.declarations(id),
  requester text not null check (requester ~ '^[0-9a-f]{64}$'),
  description text not null check (char_length(description) between 1 and 2000),
  evidence text not null check (char_length(evidence) between 1 and 1000),
  status text not null default 'submitted' check (status in ('submitted', 'review', 'resolved', 'appealed', 'closed')),
  owner_visible boolean not null default false,
  reply_pending boolean not null default false,
  decided_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index reports_requester_hour on public.reports (requester, created_at desc);
create index reports_declaration_order on public.reports (declaration_id, created_at desc);

create table public.report_events (
  id bigint generated always as identity primary key,
  report_id uuid not null references public.reports(id),
  attempt uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  reason text not null check (char_length(reason) between 1 and 800),
  created_at timestamptz not null default now(),
  unique (report_id, attempt)
);

alter table public.declaration_events add column report_id uuid references public.reports(id);
alter table public.moderators enable row level security;
alter table public.reports enable row level security;
alter table public.report_events enable row level security;
revoke all on table public.moderators, public.reports, public.report_events from public, anon, authenticated;
grant select on table public.moderators to service_role;
grant select, insert, update on table public.reports to service_role;
grant select, insert on table public.report_events to service_role;
grant usage, select on sequence public.report_events_id_seq to service_role;

create function public.submit_report(
  p_attempt uuid, p_number text, p_requester text, p_description text, p_evidence text, p_is_demo boolean
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  entry_id bigint;
  existing public.reports;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_requester, 0));
  select id into entry_id from public.declarations where number = p_number and is_demo = p_is_demo;
  if not found then
    raise exception using errcode = 'P0002', message = 'declaration_missing';
  end if;
  select * into existing from public.reports where id = p_attempt;
  if found then
    if existing.declaration_id <> entry_id or existing.requester <> p_requester
       or existing.description <> p_description or existing.evidence <> p_evidence then
      raise exception using errcode = '23505', message = 'attempt_conflict';
    end if;
    return existing.id;
  end if;
  if (select count(*) from public.reports where requester = p_requester and created_at > now() - interval '1 hour') >= 5 then
    raise exception using errcode = 'PT429', message = 'report_limit';
  end if;
  insert into public.reports (id, declaration_id, requester, description, evidence)
    values (p_attempt, entry_id, p_requester, p_description, p_evidence);
  return p_attempt;
end;
$$;

create function public.act_on_report(
  p_report uuid, p_actor uuid, p_attempt uuid, p_action text, p_reason text, p_is_demo boolean
) returns text
language plpgsql
set search_path = ''
as $$
declare
  report public.reports;
  entry public.declarations;
  previous_event public.report_events;
  last_declaration_report uuid;
  new_declaration_status text;
  is_moderator boolean;
begin
  select * into report from public.reports where id = p_report for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'report_missing';
  end if;
  select * into entry from public.declarations where id = report.declaration_id for update;
  if entry.is_demo <> p_is_demo or p_actor is null then
    raise exception using errcode = 'P0002', message = 'report_missing';
  end if;

  is_moderator := exists (select 1 from public.moderators where user_id = p_actor);
  if p_action in ('reply', 'appeal') then
    if entry.owner_id is distinct from p_actor or not report.owner_visible then
      raise exception using errcode = 'P0002', message = 'report_missing';
    end if;
  elsif not is_moderator or p_actor = entry.owner_id then
    raise exception using errcode = '42501', message = 'moderator_required';
  end if;

  select * into previous_event from public.report_events where report_id = p_report and attempt = p_attempt;
  if found then
    if previous_event.actor_id is distinct from p_actor or previous_event.action <> p_action or previous_event.reason <> p_reason then
      raise exception using errcode = '23505', message = 'attempt_conflict';
    end if;
    return report.status;
  end if;

  select report_id into last_declaration_report from public.declaration_events
    where declaration_id = entry.id order by id desc limit 1;
  case p_action
    when 'reply' then
      if report.status <> 'review' or not report.reply_pending then
        raise exception using errcode = '55000', message = 'status_conflict';
      end if;
      report.reply_pending := false;
    when 'appeal' then
      if report.status <> 'resolved' or report.decided_by is null then
        raise exception using errcode = '55000', message = 'status_conflict';
      end if;
      report.status := 'appealed';
    when 'uphold', 'reverse' then
      if report.status <> 'appealed' or report.decided_by is null or report.decided_by = p_actor then
        raise exception using errcode = '55000', message = 'independent_reviewer_required';
      end if;
      if p_action = 'reverse' and last_declaration_report = p_report
         and entry.status in ('withdrawn', 'suspended') then
        new_declaration_status := 'active';
      end if;
      report.status := 'closed';
    else
      if report.status not in ('submitted', 'review') then
        raise exception using errcode = '55000', message = 'status_conflict';
      end if;
      report.owner_visible := true;
      case p_action
        when 'request_reply' then
          report.status := 'review';
          report.reply_pending := true;
        when 'suspend' then
          if entry.status <> 'active' then
            raise exception using errcode = '55000', message = 'status_conflict';
          end if;
          new_declaration_status := 'suspended';
          report.status := 'review';
        when 'withdraw' then
          if entry.status not in ('active', 'suspended') then
            raise exception using errcode = '55000', message = 'status_conflict';
          end if;
          new_declaration_status := 'withdrawn';
        when 'dismiss', 'request_correction' then
          if entry.status = 'suspended' and last_declaration_report = p_report then
            new_declaration_status := 'active';
          end if;
        else
          raise exception using errcode = '22023', message = 'invalid_action';
      end case;
      if p_action in ('withdraw', 'dismiss', 'request_correction') then
        report.status := 'resolved';
        report.decided_by := p_actor;
        report.reply_pending := false;
      end if;
  end case;

  if new_declaration_status is not null then
    update public.declarations set status = new_declaration_status where id = entry.id;
    insert into public.declaration_events (declaration_id, actor_id, status, reason, report_id)
      values (entry.id, p_actor, new_declaration_status, p_reason, p_report);
  end if;
  update public.reports
    set status = report.status, owner_visible = report.owner_visible,
        reply_pending = report.reply_pending, decided_by = report.decided_by
    where id = report.id;
  insert into public.report_events (report_id, attempt, actor_id, action, reason)
    values (report.id, p_attempt, p_actor, p_action, p_reason);
  return report.status;
end;
$$;

revoke execute on function public.submit_report(uuid, text, text, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.act_on_report(uuid, uuid, uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.submit_report(uuid, text, text, text, text, boolean) to service_role;
grant execute on function public.act_on_report(uuid, uuid, uuid, text, text, boolean) to service_role;
