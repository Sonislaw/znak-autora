begin;

-- Keep the existing code list available while the Worker rolls over.
-- Publication sets the first date. Saving an edit updates accepted_at.
create or replace function public.za_sitemap(p_input jsonb) returns jsonb
language sql stable security definer set search_path = ''
as $$
    with published as (
        select code, published_at,
               (greatest(published_at, accepted_at) at time zone 'Europe/Warsaw')::date as modified
        from author_registry.declarations
        where published_at is not null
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

revoke all on function public.za_sitemap(jsonb) from public, anon, authenticated;
grant execute on function public.za_sitemap(jsonb) to service_role;

commit;
