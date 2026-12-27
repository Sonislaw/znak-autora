begin;

-- Keep the operator allowlist independent of both public contact details and
-- declaration ownership. Removing an account invalidates all of its credentials.
create table author_registry.admin_accounts (
    email text primary key check (email = lower(email))
);
insert into author_registry.admin_accounts (email) values ('info@andrzejsobczyk.pl');

create table author_registry.admin_challenges (
    digest text primary key check (digest ~ '^[0-9a-f]{64}$'),
    email text not null references author_registry.admin_accounts on delete cascade,
    answer text not null check (answer ~ '^[0-9a-f]{64}$'),
    created_at timestamptz not null default now(),
    attempts integer not null default 0,
    used_at timestamptz
);
create table author_registry.admin_sessions (
    digest text primary key check (digest ~ '^[0-9a-f]{64}$'),
    email text not null references author_registry.admin_accounts on delete cascade,
    expires_at timestamptz not null default now() + interval '2 hours'
);
alter table author_registry.admin_accounts enable row level security;
alter table author_registry.admin_challenges enable row level security;
alter table author_registry.admin_sessions enable row level security;
revoke all on author_registry.admin_accounts, author_registry.admin_challenges,
    author_registry.admin_sessions from public, anon, authenticated, service_role;

create or replace function author_registry.cleanup() returns void
language plpgsql set search_path = '' as $$
begin
    delete from author_registry.declarations where published_at is null and submitted_at <= now() - interval '24 hours';
    delete from author_registry.links where expires_at <= now();
    delete from author_registry.mail_quota where sent_at <= now() - interval '1 hour';
    delete from author_registry.admin_challenges where created_at <= now() - interval '1 hour';
    delete from author_registry.admin_sessions where expires_at <= now();
end;
$$;

create function public.za_admin_auth(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    mailbox text;
    challenge author_registry.admin_challenges;
begin
    if p_input->>'action' = 'adminLogin' then
        select email into mailbox from author_registry.admin_accounts
            where email = p_input->>'email' for update;
        if not found or exists (
            select from author_registry.admin_challenges where email = mailbox
            and used_at is null and created_at > now() - interval '1 minute'
        ) or (select count(*) from author_registry.admin_challenges
            where email = mailbox and created_at > now() - interval '1 hour') >= 5 then
            return '{"send":false}'::jsonb;
        end if;
        insert into author_registry.admin_challenges (digest, email, answer)
            values (p_input->>'challenge', mailbox, p_input->>'answer');
        return jsonb_build_object('send', true, 'email', mailbox);
    elsif p_input->>'action' = 'adminVerify' then
        select * into challenge from author_registry.admin_challenges
            where digest = p_input->>'challenge' for update;
        if not found or challenge.used_at is not null or challenge.attempts >= 5
          or challenge.created_at <= clock_timestamp() - interval '10 minutes' then
            return '{"verified":false}'::jsonb;
        end if;
        if challenge.answer is distinct from p_input->>'answer' then
            -- A raised exception would roll back the failed attempt.
            update author_registry.admin_challenges set attempts = attempts + 1
                where digest = challenge.digest;
            return '{"verified":false}'::jsonb;
        end if;
        update author_registry.admin_challenges set used_at = now() where digest = challenge.digest;
        insert into author_registry.admin_sessions (digest, email) values (p_input->>'session', challenge.email);
        return '{"verified":true}'::jsonb;
    elsif p_input->>'action' = 'adminLogout' then
        delete from author_registry.admin_sessions where digest = p_input->>'session';
        update author_registry.admin_challenges set used_at = now() where digest = p_input->>'challenge';
        return '{}'::jsonb;
    end if;
    raise sqlstate 'PT422' using message = 'Invalid action';
end;
$$;

-- Publication and visibility are independent. Ownership links still work
-- while a declaration is hidden. Every edit invalidates older admin forms.
alter table author_registry.declarations
    add column hidden_at timestamptz,
    add column moderated_at timestamptz,
    add column revision integer not null default 1,
    add constraint hidden_requires_publication check (hidden_at is null or published_at is not null);
create function author_registry.bump_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
    new.revision := old.revision + 1;
    return new;
end;
$$;
revoke all on function author_registry.bump_revision() from public, anon, authenticated, service_role;
create trigger declaration_revision before update on author_registry.declarations
    for each row execute function author_registry.bump_revision();

alter table author_registry.reports add column reviewed_at timestamptz;
create index reports_by_declaration on author_registry.reports (code, received_at desc);

create view author_registry.admin_entries as
select d.code, d.title, d.author, d.category, d.submitted_at, d.published_at,
    case when d.published_at is null then 'pending'
         when d.hidden_at is not null then 'hidden' else 'published' end as status,
    (select count(*) from author_registry.reports r where r.code = d.code and r.reviewed_at is null) as open_reports
from author_registry.declarations d;
revoke all on author_registry.admin_entries from public, anon, authenticated, service_role;

create function public.za_admin(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    operation text := p_input->>'action';
    target text := p_input->>'code';
    fields jsonb := p_input->'form';
    query_text text := lower(coalesce(p_input->>'query', ''));
    filter_name text := coalesce(p_input->>'filter', 'all');
    page_offset bigint := (greatest(1, (p_input->>'page')::integer)::bigint - 1) * 12;
    session_end timestamptz;
    current_entry author_registry.declarations;
    result jsonb;
begin
    select expires_at into session_end from author_registry.admin_sessions
        where digest = p_input->>'session' and expires_at > clock_timestamp() for share;
    if not found then raise sqlstate 'PT401' using message = 'Authentication required'; end if;

    if operation = 'adminList' then
        with entries as (
            select * from author_registry.admin_entries
        ), filtered as (
            select * from entries
            where (filter_name = 'all' or status = filter_name or (filter_name = 'reported' and open_reports > 0))
              and (coalesce(p_input->>'category', '') = '' or category = p_input->>'category')
              and (query_text = '' or strpos(lower(title), query_text) > 0
                   or strpos(lower(author), query_text) > 0 or strpos(lower(code), query_text) > 0)
        ), selected as (
            select * from filtered order by submitted_at desc, code limit 12 offset page_offset
        )
        select jsonb_build_object(
            'expiresAt', session_end,
            'counts', (select jsonb_build_object(
                'all', count(*), 'published', count(*) filter (where status = 'published'),
                'pending', count(*) filter (where status = 'pending'),
                'hidden', count(*) filter (where status = 'hidden'),
                'reported', count(*) filter (where open_reports > 0)) from entries),
            'total', (select count(*) from filtered),
            'items', coalesce((select jsonb_agg(selected order by submitted_at desc, code) from selected), '[]'::jsonb)
        ) into result;
        return result;
    end if;

    if operation <> 'adminDetails' then
        select * into current_entry from author_registry.declarations where code = target for update;
        if not found then raise sqlstate 'PT410' using message = 'Declaration unavailable'; end if;
        if operation = 'adminReview' then
            update author_registry.reports
                set reviewed_at = case when (p_input->>'reviewed')::boolean then now() else null end
                where code = target and id = (p_input->>'reportId')::uuid;
            if not found then raise sqlstate 'PT410' using message = 'Report unavailable'; end if;
        elsif current_entry.revision is distinct from (p_input->>'revision')::integer then
            raise sqlstate 'PT409' using message = 'Declaration changed';
        elsif operation = 'adminDelete' then
            if target is distinct from p_input->>'confirmation' then
                raise sqlstate 'PT422' using message = 'Confirmation code mismatch';
            end if;
            delete from author_registry.declarations where code = target;
            return '{"deleted":true}'::jsonb;
        elsif current_entry.published_at is null then
            raise sqlstate 'PT409' using message = 'Pending email confirmation';
        elsif operation = 'adminEdit' then
            if jsonb_typeof(fields) is distinct from 'object' or
               (fields - array['title','author','description','link','category','method']) <> '{}'::jsonb then
                raise sqlstate 'PT422' using message = 'Invalid edit';
            end if;
            update author_registry.declarations set
                title = fields->>'title', author = fields->>'author', category = fields->>'category',
                description = fields->>'description', link = fields->>'link', method = fields->>'method',
                moderated_at = now() where code = target;
        elsif operation = 'adminHide' and current_entry.hidden_at is null then
            update author_registry.declarations set hidden_at = now(), moderated_at = now() where code = target;
        elsif operation = 'adminRestore' and current_entry.hidden_at is not null then
            update author_registry.declarations set hidden_at = null, moderated_at = now() where code = target;
        else
            raise sqlstate 'PT422' using message = 'Invalid action';
        end if;
    end if;

    -- Never return request IDs, mail seeds, private edit credentials or session digests.
    with reports as (
        select id, received_at, name, email, details, reviewed_at from author_registry.reports
        where code = target order by received_at desc, id limit 12 offset page_offset
    )
    select to_jsonb(e) || jsonb_build_object(
        'email', d.email, 'description', d.description, 'link', d.link, 'method', d.method,
        'revision', d.revision, 'hidden_at', d.hidden_at,
        'reportCount', (select count(*) from author_registry.reports where code = target),
        'reports', coalesce((select jsonb_agg(reports order by received_at desc, id) from reports), '[]'::jsonb)
    ) into result from author_registry.admin_entries e
        join author_registry.declarations d using (code) where e.code = target;
    if not found then raise sqlstate 'PT410' using message = 'Declaration unavailable'; end if;
    return result;
exception when check_violation or not_null_violation or invalid_text_representation then
    raise sqlstate 'PT422' using message = 'Invalid declaration';
end;
$$;

revoke all on function public.za_admin_auth(jsonb), public.za_admin(jsonb) from public, anon, authenticated;
grant execute on function public.za_admin_auth(jsonb), public.za_admin(jsonb) to service_role;

-- Public reads and new reports must agree about visibility.
create or replace function public.za_search(
    p_query text default '', p_category text default '', p_page integer default 1, p_code text default ''
) returns jsonb
language sql stable security definer set search_path = ''
as $$
    with matching as not materialized (
        select code, published_at, author, title, category, description, link, method
        from author_registry.declarations
        where published_at is not null and hidden_at is null
          and (p_code = '' or code = p_code)
          and (p_category = '' or category = p_category)
          and (p_query = '' or strpos(lower(title), lower(p_query)) > 0
               or strpos(lower(author), lower(p_query)) > 0
               or strpos(lower(code), lower(p_query)) > 0)
    ),
    results as (
        select * from matching order by published_at desc, code
        limit 12 offset (greatest(1, p_page)::bigint - 1) * 12
    )
    select jsonb_build_object(
        'total', (select count(*) from matching),
        'items', coalesce((select jsonb_agg(results order by published_at desc, code) from results), '[]'::jsonb)
    );
$$;

create or replace function public.za_sitemap(p_input jsonb) returns jsonb
language sql stable security definer set search_path = ''
as $$
    with published as (
        select code, published_at,
               (greatest(published_at, accepted_at, moderated_at) at time zone 'Europe/Warsaw')::date as modified
        from author_registry.declarations
        where published_at is not null and hidden_at is null
    ), selected as (
        select * from published order by published_at asc, code desc
        limit least(10000, greatest(1, (p_input->>'size')::integer))
        offset greatest(0, (p_input->>'offset')::bigint)
    ), summary as (
        select count(*) as total, max(modified) as latest from published
    ), parts as (
        select part, max(modified) as modified from (
            select modified, (row_number() over (order by published_at asc, code desc) - 1)
                / least(10000, greatest(1, (p_input->>'size')::integer)) as part
            from published
            where p_input->>'index' = 'true' and (select total from summary) > (p_input->>'size')::integer
        ) as numbered group by part
    )
    select jsonb_build_object(
        'total', (select total from summary),
        'latest', (select latest from summary),
        'parts', (select jsonb_agg(modified order by part) from parts),
        'codes', coalesce(jsonb_agg(code order by published_at asc, code desc), '[]'::jsonb),
        'dates', coalesce(jsonb_object_agg(code, modified), '{}'::jsonb)
    ) from selected;
$$;

create or replace function public.za_report(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    request_key uuid := (p_input->>'requestId')::uuid;
    previous author_registry.reports;
    identifier uuid;
begin
    if p_input->'goodFaith' is distinct from 'true'::jsonb then
        raise sqlstate 'PT422' using message = 'Missing affirmation';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(request_key::text, 2));
    select * into previous from author_registry.reports where request_id = request_key;
    if found then
        if row(previous.code, previous.name, previous.email, previous.details) is distinct from
           row(p_input->>'code', p_input->>'name', p_input->>'email', p_input->>'details') then
            raise sqlstate 'PT409' using message = 'Report key already used';
        end if;
        return jsonb_build_object('id',previous.id,'notify',false);
    end if;
    perform 1 from author_registry.declarations
        where code = p_input->>'code' and published_at is not null and hidden_at is null for share;
    if not found then raise sqlstate 'PT410' using message = 'Declaration unavailable'; end if;
    insert into author_registry.reports (request_id, code, name, email, details, good_faith)
        values (request_key, p_input->>'code', p_input->>'name', p_input->>'email', p_input->>'details', true)
        returning id into identifier;
    return jsonb_build_object('id',identifier,'notify',true);
exception when check_violation or not_null_violation or invalid_text_representation then
    raise sqlstate 'PT422' using message = 'Invalid report';
end;
$$;

-- Keep owners on their private edit page if the public URL is unavailable.
create or replace function public.za_open(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    result jsonb;
begin
    select jsonb_build_object('author', d.author, 'code', d.code, 'title', d.title,
        'category', d.category, 'description', d.description, 'link', d.link, 'method', d.method)
        || case when d.hidden_at is null then '{}'::jsonb else '{"hidden":true}'::jsonb end
    into result from author_registry.declarations d
    join author_registry.links l on l.owner_id = d.request_id
    where l.digest = p_input->>'digest' and l.purpose = 'edit' and d.published_at is not null;
    if not found then raise sqlstate 'PT410' using message = 'Link unavailable'; end if;
    return result;
end;
$$;

create or replace function public.za_save(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    ticket author_registry.links := author_registry.lock_link(p_input->>'digest', 'edit');
    data jsonb := p_input->'form';
    original_email text;
    result text;
    hidden boolean;
begin
    if jsonb_typeof(data) is distinct from 'object' or data ? 'email' or p_input ? 'email' then
        raise sqlstate 'PT422' using message = 'Invalid edit';
    end if;
    select email into original_email from author_registry.declarations
        where request_id = ticket.owner_id and published_at is not null;
    if not found then raise sqlstate 'PT410' using message = 'Link unavailable'; end if;
    -- The shared validator checks the address already verified on publication.
    perform author_registry.require_form(data || jsonb_build_object('email', original_email));
    update author_registry.declarations set
        author = data->>'author', title = data->>'title', category = data->>'category',
        method = data->>'method', description = data->>'description', link = data->>'link',
        terms_version = data->>'termsVersion', accepted_at = now()
    where request_id = ticket.owner_id returning code, hidden_at is not null into result, hidden;
    if hidden then return jsonb_build_object('code',result,'hidden',true); end if;
    return jsonb_build_object('code',result);
exception when check_violation or not_null_violation then
    raise sqlstate 'PT422' using message = 'Invalid declaration';
end;
$$;

notify pgrst, 'reload schema';
commit;
