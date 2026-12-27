begin;

-- Read only published identifiers. The Worker never needs names, emails or private links to build a sitemap.
create function public.za_sitemap(p_input jsonb) returns jsonb
language sql stable security definer set search_path = ''
as $$
    with selected as (
        select code, published_at
        from author_registry.declarations
        where published_at is not null
        order by published_at asc, code desc
        limit least(10000, greatest(1, (p_input->>'size')::integer))
        offset greatest(0, (p_input->>'offset')::bigint)
    )
    select jsonb_build_object(
        'total', (select count(*) from author_registry.declarations where published_at is not null),
        'codes', coalesce(jsonb_agg(code order by published_at asc, code desc), '[]'::jsonb)
    ) from selected;
$$;

revoke all on function public.za_sitemap(jsonb) from public, anon, authenticated;
grant execute on function public.za_sitemap(jsonb) to service_role;

commit;
