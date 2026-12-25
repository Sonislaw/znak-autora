-- Activation expires after 24 hours. An activated private edit link lives
-- exactly as long as its declaration and is never exchanged for a session.
begin;

delete from author_registry.links
    where purpose in ('session', 'transfer') or (purpose = 'edit' and expires_at <= now());
update author_registry.links set expires_at = 'infinity' where purpose = 'edit';

alter table author_registry.links
    drop column changes,
    add constraint links_lifetime check (
        (purpose = 'activate' and isfinite(expires_at)) or
        (purpose = 'edit' and expires_at = 'infinity'::timestamptz)
    );
create unique index links_one_per_declaration on author_registry.links (owner_id);

create or replace function author_registry.reserve_mail(id uuid, address text, kind text)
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
        where recipient = recipient_hash and sent_at > now() - interval '1 hour') >= 5 then
        return false;
    end if;
    insert into author_registry.mail_quota (recipient, owner_id, purpose) values (recipient_hash, id, kind);
    return true;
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
        next_edit = null, expires_at = 'infinity' where digest = ticket.digest;
    return jsonb_build_object('code',result);
end;
$$;

-- The editor never needs the private address, even for an authenticated read.
create or replace function public.za_open(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    result jsonb;
begin
    select jsonb_build_object('author', d.author, 'code', d.code, 'title', d.title,
        'category', d.category, 'description', d.description, 'link', d.link, 'method', d.method)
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
    where request_id = ticket.owner_id returning code into result;
    return jsonb_build_object('code',result);
exception when check_violation or not_null_violation then
    raise sqlstate 'PT422' using message = 'Invalid declaration';
end;
$$;

create or replace function public.za_delete(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    ticket author_registry.links := author_registry.lock_link(p_input->>'digest', 'edit');
begin
    delete from author_registry.declarations
        where request_id = ticket.owner_id and published_at is not null and code = p_input->>'code';
    if not found then raise sqlstate 'PT422' using message = 'Confirmation code mismatch'; end if;
    return jsonb_build_object('deleted',true);
end;
$$;

create or replace function public.za_discard(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    ticket author_registry.links := author_registry.lock_link(p_input->>'digest', 'activate');
begin
    delete from author_registry.declarations where request_id = ticket.owner_id and published_at is null;
    return '{}'::jsonb;
end;
$$;

drop function author_registry.apply_form(uuid, jsonb);
notify pgrst, 'reload schema';
commit;
