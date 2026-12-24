-- Run once in the Znak Autora Supabase project. All changes are transactional.
begin;

create schema if not exists author_registry;
revoke all on schema author_registry from public, anon, authenticated;

create table author_registry.declarations (
    request_id uuid primary key,
    code text not null unique default ('ZA-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 12))),
    published_at timestamptz not null default now(),
    author text not null check (length(btrim(author)) between 1 and 120),
    email text not null check (length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
    title text not null check (length(btrim(title)) between 1 and 180),
    category text not null check (category in ('literatura', 'fotografia', 'grafika', 'sztuki-wizualne', 'muzyka', 'film', 'inne')),
    description text not null check (length(description) <= 1000),
    link text not null check (length(link) <= 2048 and (link = '' or link ~ '^https?://[^/@[:space:]]+([/?#][^[:space:]]*)?$')),
    method text not null check (method in ('human', 'assisted', 'collaboration')),
    consent boolean not null check (consent)
);

alter table author_registry.declarations enable row level security;
revoke all on author_registry.declarations from public, anon, authenticated;
create index declarations_recent on author_registry.declarations (published_at desc, code);
create index declarations_category on author_registry.declarations (category, published_at desc, code);
create index declarations_email on author_registry.declarations (lower(email), published_at desc);

-- Only the Worker can publish. The public search omits contact details and request IDs.
create function public.za_publish(
    p_request_id uuid, p_author text, p_email text, p_title text, p_category text,
    p_description text, p_link text, p_method text, p_consent boolean
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
    existing author_registry.declarations;
    new_code text;
begin
    if p_consent is not true then
        raise sqlstate 'PT422' using message = 'Consent required';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
    select * into existing from author_registry.declarations where request_id = p_request_id;
    if found then
        if row(existing.author, existing.email, existing.title, existing.category, existing.description, existing.link, existing.method)
            is distinct from row(p_author, p_email, p_title, p_category, p_description, p_link, p_method) then
            raise sqlstate 'PT409' using message = 'Publication key already used';
        end if;
        return existing.code;
    end if;

    perform pg_advisory_xact_lock(hashtextextended(lower(p_email), 1));
    if (select count(*) from author_registry.declarations
        where lower(email) = lower(p_email) and published_at > now() - interval '5 minutes') >= 10 then
        raise sqlstate 'PT429' using message = 'Too many publications';
    end if;
    insert into author_registry.declarations
        (request_id, author, email, title, category, description, link, method, consent)
    values
        (p_request_id, p_author, p_email, p_title, p_category, p_description, p_link, p_method, p_consent)
    returning code into new_code;
    return new_code;
exception when check_violation or not_null_violation then
    raise sqlstate 'PT422' using message = 'Invalid declaration';
end;
$$;

create function public.za_search(
    p_query text default '', p_category text default '', p_page integer default 1, p_code text default ''
) returns jsonb
language sql stable security definer set search_path = ''
as $$
    with matching as not materialized (
        select code, published_at, author, title, category, description, link, method
        from author_registry.declarations
        where (p_code = '' or code = p_code)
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

revoke all on function public.za_publish(uuid, text, text, text, text, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.za_search(text, text, integer, text) from public, anon, authenticated;
grant execute on function public.za_publish(uuid, text, text, text, text, text, text, text, boolean) to service_role;
grant execute on function public.za_search(text, text, integer, text) to anon, service_role;
notify pgrst, 'reload schema';
commit;
