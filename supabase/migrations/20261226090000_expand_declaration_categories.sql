-- Expand the existing constraint in place. All previous identifiers stay valid.
alter table author_registry.declarations
    drop constraint declarations_category_check,
    add constraint declarations_category_check check (
        category in (
            'literatura', 'dziennikarstwo', 'copywriting', 'fotografia',
            'grafika', 'sztuki-wizualne', 'muzyka', 'podcast',
            'film', 'oprogramowanie', 'gra', 'design',
            'rekodzielo', 'strona-internetowa', 'inne'
        )
    );
