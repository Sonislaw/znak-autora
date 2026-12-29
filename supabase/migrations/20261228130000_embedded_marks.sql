begin;

-- A row is created only on first publication. A null count reserves an
-- already issued code after deletion, without keeping any declaration data.
create table author_registry.issued_marks (
    code text primary key check (code ~ '^ZA-[0-9A-F]{12}$'),
    views bigint default 0 check (views >= 0)
);
alter table author_registry.issued_marks enable row level security;
revoke all on author_registry.issued_marks from public, anon, authenticated, service_role;

create function author_registry.track_issued_mark() returns trigger
language plpgsql set search_path = '' as $$
begin
    if tg_op = 'DELETE' then
        if old.published_at is not null then
            update author_registry.issued_marks set views = null where code = old.code;
        end if;
    elsif new.published_at is not null and (tg_op = 'INSERT' or old.published_at is null) then
        insert into author_registry.issued_marks (code) values (new.code);
    end if;
    return null;
end;
$$;
revoke all on function author_registry.track_issued_mark() from public, anon, authenticated, service_role;
create trigger declaration_mark after insert or update of published_at or delete
    on author_registry.declarations for each row execute function author_registry.track_issued_mark();

-- Backfill under the trigger's table lock, with no gap for a concurrent publication.
insert into author_registry.issued_marks (code)
    select code from author_registry.declarations where published_at is not null;

-- Keep counter writes separate from declarations so a visit never invalidates
-- an edit form, a modification date or a moderation action.
create function public.za_mark(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    target text := p_input->>'code';
    active_method text;
begin
    select case when d.published_at is not null and d.hidden_at is null then d.method end
        into active_method from author_registry.issued_marks m
        left join author_registry.declarations d using (code)
        where m.code = target;
    if not found then return '{"status":"missing"}'::jsonb; end if;
    if p_input->'count' = 'true'::jsonb then
        update author_registry.issued_marks set views = views + 1
            where code = target and views is not null;
    end if;
    if active_method is null then return '{"status":"inactive"}'::jsonb; end if;
    return jsonb_build_object('status', 'active', 'method', active_method);
end;
$$;
revoke all on function public.za_mark(jsonb) from public, anon, authenticated;
grant execute on function public.za_mark(jsonb) to service_role;

-- The existing authenticated list and detail RPCs both read this view.
create or replace view author_registry.admin_entries as
select d.code, d.title, d.author, d.category, d.submitted_at, d.published_at,
    case when d.published_at is null then 'pending'
         when d.hidden_at is not null then 'hidden' else 'published' end as status,
    (select count(*) from author_registry.reports r where r.code = d.code and r.reviewed_at is null) as open_reports,
    coalesce(m.views, 0) as mark_views
from author_registry.declarations d
left join author_registry.issued_marks m using (code);
revoke all on author_registry.admin_entries from public, anon, authenticated, service_role;

notify pgrst, 'reload schema';
commit;
