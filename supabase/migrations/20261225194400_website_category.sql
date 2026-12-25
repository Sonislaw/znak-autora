-- Keep the allowed values in sync with the public registry and declaration form.
alter table author_registry.declarations
    drop constraint declarations_category_check,
    add constraint declarations_category_check check (
        category in ('literatura', 'fotografia', 'grafika', 'sztuki-wizualne',
                     'muzyka', 'film', 'strona-internetowa', 'inne')
    );
