begin;

create table author_registry.partners (
    id uuid primary key default gen_random_uuid(),
    name text not null check (length(btrim(name)) between 1 and 160 and name = btrim(name)),
    link text not null default '' check (length(link) <= 2048 and (link = '' or link ~ '^https?://[^/@[:space:]]+([/?#][^[:space:]]*)?$')),
    description text not null default '' check (length(description) <= 200),
    city text not null default '' check (length(city) <= 100),
    visible boolean not null default true,
    created_at timestamptz not null default now(),
    revision integer not null default 1
);
create index partners_by_age on author_registry.partners (created_at, id);

-- The date of the public directory must survive hiding or deleting its last row.
create table author_registry.partner_page (
    singleton boolean primary key default true check (singleton),
    modified_on date not null
);
alter table author_registry.partners enable row level security;
alter table author_registry.partner_page enable row level security;
revoke all on author_registry.partners, author_registry.partner_page from public, anon, authenticated, service_role;

create function public.za_partners(p_input jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('items', coalesce(jsonb_agg(
        jsonb_build_object('name', name, 'link', link, 'description', description, 'city', city)
        order by created_at, id), '[]'::jsonb))
    from author_registry.partners where visible;
$$;

create function public.za_admin_partners(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    operation text := p_input->>'action';
    fields jsonb := p_input->'form';
    previous author_registry.partners;
    changed author_registry.partners;
begin
    perform 1 from author_registry.admin_sessions
        where digest = p_input->>'session' and expires_at > clock_timestamp() for share;
    if not found then raise sqlstate 'PT401' using message = 'Authentication required'; end if;

    if operation in ('adminPartnerEdit', 'adminPartnerVisibility', 'adminPartnerDelete') then
        select * into previous from author_registry.partners where id = (p_input->>'id')::uuid for update;
        if not found then raise sqlstate 'PT410' using message = 'Partner unavailable'; end if;
        if previous.revision is distinct from (p_input->>'revision')::integer then
            raise sqlstate 'PT409' using message = 'Partner changed';
        end if;
    end if;

    case operation
        when 'adminPartnerCreate' then
            insert into author_registry.partners (name, link, description, city, visible)
                values (fields->>'name', fields->>'link', fields->>'description', fields->>'city', (fields->>'visible')::boolean)
                returning * into changed;
        when 'adminPartnerEdit' then
            update author_registry.partners set
                name = fields->>'name', link = fields->>'link', description = fields->>'description',
                city = fields->>'city', visible = (fields->>'visible')::boolean, revision = revision + 1
                where id = previous.id returning * into changed;
        when 'adminPartnerVisibility' then
            update author_registry.partners set visible = (p_input->>'visible')::boolean, revision = revision + 1
                where id = previous.id returning * into changed;
        when 'adminPartnerDelete' then
            if previous.name is distinct from p_input->>'confirmation' then
                raise sqlstate 'PT422' using message = 'Confirmation name mismatch';
            end if;
            delete from author_registry.partners where id = previous.id;
        when 'adminPartnerList' then null;
        else raise sqlstate 'PT422' using message = 'Unknown partner operation';
    end case;

    if (previous.visible or changed.visible) and
       row(previous.name, previous.link, previous.description, previous.city, previous.visible) is distinct from
       row(changed.name, changed.link, changed.description, changed.city, changed.visible) then
        insert into author_registry.partner_page (modified_on) values ((now() at time zone 'Europe/Warsaw')::date)
        on conflict (singleton) do update set modified_on = excluded.modified_on;
    end if;

    return jsonb_build_object('items', coalesce((
        select jsonb_agg(p order by p.created_at, p.id) from author_registry.partners p
    ), '[]'::jsonb));
exception when check_violation or not_null_violation or invalid_text_representation then
    raise sqlstate 'PT422' using message = 'Invalid partner data';
end;
$$;

revoke all on function public.za_partners(jsonb), public.za_admin_partners(jsonb) from public, anon, authenticated;
grant execute on function public.za_partners(jsonb), public.za_admin_partners(jsonb) to service_role;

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
        'partners', (select modified_on from author_registry.partner_page),
        'parts', (select jsonb_agg(modified order by part) from parts),
        'codes', coalesce(jsonb_agg(code order by published_at asc, code desc), '[]'::jsonb),
        'dates', coalesce(jsonb_object_agg(code, modified), '{}'::jsonb)
    ) from selected;
$$;

notify pgrst, 'reload schema';
commit;
