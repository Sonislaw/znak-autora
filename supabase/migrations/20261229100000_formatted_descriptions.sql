begin;

-- Keep the existing plain text for search results, metadata, old clients and
-- the 3000 character constraint. Only individual entries need formatting.
alter table author_registry.declarations
    add column description_doc jsonb,
    add constraint declarations_description_doc_check check (
        description_doc is null or (
            jsonb_typeof(description_doc) = 'object'
            and (description_doc->>'type') is not distinct from 'doc'
            and jsonb_typeof(description_doc->'content') is not distinct from 'array'
            and octet_length(description_doc::text) <= 98304
        )
    );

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
        if row(d.author, d.email, d.title, d.category, d.description, d.description_doc, d.link, d.method) is distinct from
           row(data->>'author', data->>'email', data->>'title', data->>'category', data->>'description', data->'descriptionDoc', data->>'link', data->>'method') then
            raise sqlstate 'PT409' using message = 'Submission key already used';
        end if;
        return jsonb_build_object('send',false);
    end if;
    insert into author_registry.declarations
        (request_id, author, email, title, category, description, description_doc, link, method, consent, accepted_at, terms_version)
    values (id, data->>'author', data->>'email', data->>'title', data->>'category', data->>'description', data->'descriptionDoc',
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

create or replace function public.za_open(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    result jsonb;
begin
    select jsonb_build_object('author', d.author, 'code', d.code, 'title', d.title,
        'category', d.category, 'description', d.description, 'link', d.link, 'method', d.method)
        || case when d.description_doc is null then '{}'::jsonb else jsonb_build_object('descriptionDoc', d.description_doc) end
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
        method = data->>'method', description = data->>'description', description_doc = data->'descriptionDoc', link = data->>'link',
        terms_version = data->>'termsVersion', accepted_at = now()
    where request_id = ticket.owner_id returning code, hidden_at is not null into result, hidden;
    if hidden then return jsonb_build_object('code',result,'hidden',true); end if;
    return jsonb_build_object('code',result);
exception when check_violation or not_null_violation then
    raise sqlstate 'PT422' using message = 'Invalid declaration';
end;
$$;

create or replace function public.za_admin(p_input jsonb) returns jsonb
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
               (fields - array['title','author','description','descriptionDoc','link','category','method']) <> '{}'::jsonb then
                raise sqlstate 'PT422' using message = 'Invalid edit';
            end if;
            update author_registry.declarations set
                title = fields->>'title', author = fields->>'author', category = fields->>'category',
                description = fields->>'description', description_doc = fields->'descriptionDoc',
                link = fields->>'link', method = fields->>'method',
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
    ) || case when d.description_doc is null then '{}'::jsonb else jsonb_build_object('descriptionDoc', d.description_doc) end
    into result from author_registry.admin_entries e
        join author_registry.declarations d using (code) where e.code = target;
    if not found then raise sqlstate 'PT410' using message = 'Declaration unavailable'; end if;
    return result;
exception when check_violation or not_null_violation or invalid_text_representation then
    raise sqlstate 'PT422' using message = 'Invalid declaration';
end;
$$;

create or replace function public.za_search(
    p_query text default '', p_category text default '', p_page integer default 1, p_code text default ''
) returns jsonb
language sql stable security definer set search_path = ''
as $$
    with matching as not materialized (
        select code, published_at, author, title, category, description, link, method,
               case when p_code <> '' then description_doc end as "descriptionDoc"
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
        'items', coalesce((select jsonb_agg(jsonb_strip_nulls(to_jsonb(results)) order by published_at desc, code) from results), '[]'::jsonb)
    );
$$;

notify pgrst, 'reload schema';
commit;
