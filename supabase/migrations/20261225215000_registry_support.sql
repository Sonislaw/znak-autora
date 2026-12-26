begin;

alter table author_registry.declarations
    drop constraint declarations_description_check,
    add constraint declarations_description_check check (length(description) <= 3000);

-- A new random seed lets the Worker reproduce both original URLs for pending
-- submissions only. The HMAC key stays outside the database. Existing tickets
-- remain valid, and publishing deletes the seed along with the activation hash.
alter table author_registry.links add column delivery_seed text
    check (delivery_seed is null or (purpose = 'activate' and delivery_seed ~ '^[0-9a-f]{64}$'));

create or replace function public.za_submit(p_input jsonb) returns jsonb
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
    insert into author_registry.links (digest, owner_id, purpose, expires_at, next_edit, delivery_seed)
        values (p_input->>'verify', id, 'activate', now() + interval '24 hours', p_input->>'edit', p_input->>'seed');
    return jsonb_build_object('send',true,'code',d.code);
exception when check_violation or not_null_violation or invalid_text_representation then
    raise sqlstate 'PT422' using message = 'Invalid submission';
end;
$$;

create or replace function public.za_confirm(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    ticket author_registry.links;
    result text;
begin
    if p_input->>'purpose' is distinct from 'activate' then
        raise sqlstate 'PT410' using message = 'Link unavailable';
    end if;
    ticket := author_registry.lock_link(p_input->>'digest', 'activate');
    update author_registry.declarations set published_at = now(), verified_at = now()
        where request_id = ticket.owner_id and published_at is null returning code into result;
    if not found then raise sqlstate 'PT410' using message = 'Link unavailable'; end if;
    update author_registry.links set digest = ticket.next_edit, purpose = 'edit',
        delivery_seed = null, next_edit = null, expires_at = 'infinity' where digest = ticket.digest;
    return jsonb_build_object('code',result);
end;
$$;

create function public.za_resend(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    pending record;
begin
    -- Lock in the same order as confirmation. Never accept a recipient from the client.
    select d.request_id, d.email, d.code, l.digest, l.next_edit, l.delivery_seed, l.expires_at
    into pending from author_registry.declarations d
    join author_registry.links l on l.owner_id = d.request_id
    where d.request_id = (p_input->>'requestId')::uuid and d.published_at is null
      and l.purpose = 'activate' and l.delivery_seed is not null
    for update of d;
    if not found or pending.expires_at <= clock_timestamp() then
        raise sqlstate 'PT410' using message = 'Submission unavailable';
    end if;
    if exists (select from author_registry.mail_quota where owner_id = pending.request_id
        and purpose = 'resend' and sent_at > now() - interval '1 minute') then
        raise sqlstate 'PT429' using message = 'Try later';
    end if;
    if not author_registry.reserve_mail(pending.request_id, pending.email, 'resend') then
        raise sqlstate 'PT429' using message = 'Delivery quota reached';
    end if;
    return jsonb_build_object('email',pending.email,'code',pending.code,'seed',pending.delivery_seed,
                              'verify',pending.digest,'edit',pending.next_edit);
end;
$$;

-- Complaints are private correspondence. A report remains available for review
-- even if the declaration is later withdrawn or an email notification fails.
create table author_registry.reports (
    id uuid primary key default gen_random_uuid(),
    request_id uuid not null unique,
    code text not null check (code ~ '^ZA-[A-F0-9]{12}$'),
    name text not null check (length(name) <= 150),
    email text not null check (email = '' or (length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
    details text not null check (length(btrim(details)) between 5 and 3000),
    good_faith boolean not null check (good_faith),
    received_at timestamptz not null default now()
);
create index reports_received on author_registry.reports (received_at desc);
alter table author_registry.reports enable row level security;
revoke all on author_registry.reports from public, anon, authenticated, service_role;

create function public.za_report(p_input jsonb) returns jsonb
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
        where code = p_input->>'code' and published_at is not null for key share;
    if not found then raise sqlstate 'PT410' using message = 'Declaration unavailable'; end if;
    insert into author_registry.reports (request_id, code, name, email, details, good_faith)
        values (request_key, p_input->>'code', p_input->>'name', p_input->>'email', p_input->>'details', true)
        returning id into identifier;
    return jsonb_build_object('id',identifier,'notify',true);
exception when check_violation or not_null_violation or invalid_text_representation then
    raise sqlstate 'PT422' using message = 'Invalid report';
end;
$$;

revoke all on function public.za_resend(jsonb), public.za_report(jsonb) from public, anon, authenticated;
grant execute on function public.za_resend(jsonb), public.za_report(jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
