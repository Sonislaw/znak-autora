-- Keep legacy declarations visible. All new records start unpublished.
begin;
drop function public.za_publish(uuid, text, text, text, text, text, text, text, boolean);
alter table author_registry.declarations
    alter column published_at drop not null,
    alter column published_at drop default,
    add column submitted_at timestamptz not null default now(),
    add column verified_at timestamptz,
    add column accepted_at timestamptz,
    add column terms_version text;

create table author_registry.links (
    digest text primary key check (digest ~ '^[0-9a-f]{64}$'),
    owner_id uuid not null references author_registry.declarations(request_id) on delete cascade,
    purpose text not null check (purpose in ('activate', 'edit', 'session', 'transfer')),
    expires_at timestamptz not null,
    next_edit text check (next_edit ~ '^[0-9a-f]{64}$'),
    changes jsonb,
    check ((purpose in ('activate', 'transfer')) = (next_edit is not null)),
    check ((purpose = 'transfer') = (changes is not null))
);
create index links_owner on author_registry.links (owner_id, purpose);
create index links_expiry on author_registry.links (expires_at);

-- Never keep plaintext addresses in the short-lived delivery quota.
create table author_registry.mail_quota (
    recipient bytea not null,
    sent_at timestamptz not null default now(),
    owner_id uuid not null references author_registry.declarations(request_id) on delete cascade,
    purpose text not null
);
create index quota_recipient on author_registry.mail_quota (recipient, sent_at);
create index quota_owner on author_registry.mail_quota (owner_id);
alter table author_registry.mail_quota enable row level security;
alter table author_registry.links enable row level security;
revoke all on author_registry.links, author_registry.mail_quota from public, anon, authenticated, service_role;

create function author_registry.reserve_mail(id uuid, address text, kind text)
returns boolean language plpgsql set search_path = '' as $$
declare
    mailbox text := lower(btrim(address));
    recipient_hash bytea;
begin
    -- Do not let Gmail aliases multiply the per-mailbox limit.
    if split_part(mailbox, '@', 2) in ('gmail.com', 'googlemail.com') then
        mailbox := replace(split_part(split_part(mailbox, '@', 1), '+', 1), '.', '') || '@gmail.com';
    end if;
    recipient_hash := sha256(convert_to(mailbox, 'UTF8'));
    perform pg_advisory_xact_lock(hashtextextended(mailbox, 1));
    if (select count(*) from author_registry.mail_quota
        where recipient = recipient_hash and sent_at > now() - interval '1 hour') >= 5
      or (kind = 'transfer' and (select count(*) from author_registry.mail_quota
        where owner_id = id and purpose = kind and sent_at > now() - interval '1 hour') >= 3)
      or (kind = 'recover' and exists (select from author_registry.mail_quota
        where owner_id = id and purpose = kind and sent_at > now() - interval '1 minute')) then
        return false;
    end if;
    insert into author_registry.mail_quota (recipient, owner_id, purpose) values (recipient_hash, id, kind);
    return true;
end;
$$;

create function author_registry.require_form(data jsonb) returns void
language plpgsql set search_path = '' as $$
begin
    if data->'consent' is distinct from 'true'::jsonb or data->'termsAccepted' is distinct from 'true'::jsonb
      or data->>'termsVersion' is distinct from '2026-12-25'
      or coalesce(data->>'email','') !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
      or length(data->>'email') > 254 then
        raise sqlstate 'PT422' using message = 'Invalid form';
    end if;
end;
$$;

-- Every operation locks the declaration before consuming a link. Recheck after
-- waiting for a competing transaction (including an email transfer or deletion).
create function author_registry.lock_link(key_hash text, kind text)
returns author_registry.links language plpgsql set search_path = '' as $$
declare
    ticket author_registry.links;
begin
    perform 1 from author_registry.declarations d join author_registry.links l on d.request_id = l.owner_id
        where l.digest = key_hash and l.purpose = kind for update of d;
    select * into ticket from author_registry.links
        where digest = key_hash and purpose = kind and expires_at > clock_timestamp();
    if not found then
        raise sqlstate 'PT410' using message = 'Link unavailable';
    end if;
    return ticket;
end;
$$;

create function author_registry.apply_form(id uuid, data jsonb)
returns void language plpgsql set search_path = '' as $$
begin
    perform author_registry.require_form(data);
    update author_registry.declarations set
        author = data->>'author', title = data->>'title', email = data->>'email',
        category = data->>'category', method = data->>'method', description = data->>'description',
        link = data->>'link', terms_version = data->>'termsVersion', accepted_at = now()
    where request_id = id;
exception when check_violation or not_null_violation then
    raise sqlstate 'PT422' using message = 'Invalid declaration';
end;
$$;

create function public.za_submit(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    data jsonb := p_input->'form';
    id uuid := (data->>'requestId')::uuid;
    d author_registry.declarations;
begin
    perform author_registry.require_form(data);
    perform pg_advisory_xact_lock(hashtextextended(id::text, 0));
    select * into d from author_registry.declarations where request_id = id;
    if found then
        if row(d.author, d.email, d.title, d.category, d.description, d.link, d.method) is distinct from
           row(data->>'author', data->>'email', data->>'title', data->>'category', data->>'description', data->>'link', data->>'method') then
            raise sqlstate 'PT409' using message = 'Submission key already used';
        end if;
        return jsonb_build_object('send',false);
    end if;
    insert into author_registry.declarations
        (request_id, author, email, title, category, description, link, method, consent, accepted_at, terms_version)
    values (id, data->>'author', data->>'email', data->>'title', data->>'category', data->>'description',
        data->>'link', data->>'method', true, now(), data->>'termsVersion') returning * into d;
    if not author_registry.reserve_mail(id, d.email, 'submit') then
        raise sqlstate 'PT429' using message = 'Delivery quota reached';
    end if;
    insert into author_registry.links (digest, owner_id, purpose, expires_at, next_edit)
        values (p_input->>'verify', id, 'activate', now() + interval '24 hours', p_input->>'edit');
    return jsonb_build_object('send',true,'code',d.code);
exception when check_violation or not_null_violation or invalid_text_representation then
    raise sqlstate 'PT422' using message = 'Invalid submission';
end;
$$;

create function public.za_confirm(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    kind text := p_input->>'purpose';
    t author_registry.links;
    result text;
begin
    if kind not in ('activate','transfer') then
        raise sqlstate 'PT410' using message = 'Link unavailable';
    end if;
    t := author_registry.lock_link(p_input->>'digest', kind);
    if kind = 'transfer' then
        perform author_registry.apply_form(t.owner_id, t.changes);
    end if;
    update author_registry.declarations set published_at = coalesce(published_at, now()), verified_at = now()
        where request_id = t.owner_id returning code into result;
    delete from author_registry.links where owner_id = t.owner_id;
    insert into author_registry.links (digest, owner_id, purpose, expires_at)
        values (t.next_edit, t.owner_id, 'edit', now() + interval '24 hours');
    return jsonb_build_object('code',result);
end;
$$;

create function public.za_recover(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    d author_registry.declarations;
begin
    select * into d from author_registry.declarations where published_at is not null
        and code = p_input->>'code' and lower(email) = lower(p_input->>'email') for update;
    if not found then return '{}'::jsonb; end if;
    if not author_registry.reserve_mail(d.request_id, d.email, 'recover') then return '{}'::jsonb; end if;
    insert into author_registry.links (digest, owner_id, purpose, expires_at)
        values (p_input->>'edit', d.request_id, 'edit', now() + interval '30 minutes');
    return jsonb_build_object('email',d.email,'code',d.code);
end;
$$;

create function public.za_open(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    t author_registry.links := author_registry.lock_link(p_input->>'digest', 'edit');
    d author_registry.declarations;
begin
    select * into strict d from author_registry.declarations where request_id = t.owner_id and published_at is not null;
    delete from author_registry.links where owner_id = t.owner_id and purpose in ('edit', 'session');
    insert into author_registry.links (digest, owner_id, purpose, expires_at)
        values (p_input->>'session', t.owner_id, 'session', now() + interval '20 minutes');
    return jsonb_build_object('author', d.author, 'email', d.email, 'code', d.code,
        'title', d.title, 'category', d.category, 'description', d.description, 'link', d.link, 'method', d.method);
end;
$$;

create function public.za_save(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    t author_registry.links := author_registry.lock_link(p_input->>'digest', 'session');
    d author_registry.declarations;
    data jsonb := p_input->'form';
begin
    perform author_registry.require_form(data);
    select * into strict d from author_registry.declarations where request_id = t.owner_id;
    delete from author_registry.links where owner_id = t.owner_id and purpose = 'transfer';
    if d.email is distinct from data->>'email' then
        if not author_registry.reserve_mail(t.owner_id, data->>'email', 'transfer') then
            raise sqlstate 'PT429' using message = 'Delivery quota reached';
        end if;
        insert into author_registry.links (digest, owner_id, purpose, expires_at, next_edit, changes)
            values (p_input->>'verify', t.owner_id, 'transfer', now() + interval '24 hours', p_input->>'edit', data);
        return jsonb_build_object('send',true,'code',d.code);
    end if;
    perform author_registry.apply_form(t.owner_id, data);
    delete from author_registry.links where owner_id = t.owner_id;
    return jsonb_build_object('send',false,'code',d.code);
end;
$$;

create function public.za_delete(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    t author_registry.links := author_registry.lock_link(p_input->>'digest', 'session');
begin
    delete from author_registry.declarations where request_id = t.owner_id and code = p_input->>'code';
    if not found then raise sqlstate 'PT422' using message = 'Confirmation code mismatch'; end if;
    return jsonb_build_object('deleted',true);
end;
$$;

-- Compensate a failed delivery only if the matching ticket is still unused.
create function public.za_discard(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    t author_registry.links;
begin
    t := author_registry.lock_link(p_input->>'digest', p_input->>'purpose');
    if t.purpose = 'activate' then
        delete from author_registry.declarations where request_id = t.owner_id and published_at is null;
    elsif t.purpose in ('transfer','edit') then
        delete from author_registry.links where digest = t.digest;
    end if;
    return '{}'::jsonb;
end;
$$;

create function author_registry.cleanup() returns void
language plpgsql set search_path = '' as $$
begin
    delete from author_registry.declarations where published_at is null and submitted_at <= now() - interval '24 hours';
    delete from author_registry.links where expires_at <= now();
    delete from author_registry.mail_quota where sent_at <= now() - interval '1 hour';
end;
$$;

create or replace function public.za_search(
    p_query text default '', p_category text default '', p_page integer default 1, p_code text default ''
) returns jsonb
language sql stable security definer set search_path = ''
as $$
    with matching as not materialized (
        select code, published_at, author, title, category, description, link, method
        from author_registry.declarations
        where published_at is not null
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


revoke all on all functions in schema author_registry from public, anon, authenticated, service_role;
revoke all on function public.za_submit(jsonb),
    public.za_confirm(jsonb),
    public.za_open(jsonb),
    public.za_save(jsonb),
    public.za_recover(jsonb),
    public.za_delete(jsonb),
    public.za_discard(jsonb)
    from public, anon, authenticated;
grant execute on function public.za_submit(jsonb),
    public.za_confirm(jsonb),
    public.za_open(jsonb),
    public.za_save(jsonb),
    public.za_recover(jsonb),
    public.za_delete(jsonb),
    public.za_discard(jsonb)
    to service_role;
notify pgrst, 'reload schema';
commit;
