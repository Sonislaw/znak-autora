import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

export async function testDatabase() {
  const db = await PGlite.create()
  const migration = new URL('../../supabase/migrations/20261224120000_author_registry.sql', import.meta.url)
  await db.exec('create role anon; create role authenticated; create role service_role;')
  await db.exec(await readFile(migration, 'utf8'))
  await db.exec(await readFile(new URL('../../supabase/migrations/20261225183000_email_ownership.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('../../supabase/migrations/20261225191500_remove_edit_link_requests.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('../../supabase/migrations/20261225193000_persistent_private_editing.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('../../supabase/migrations/20261225194400_website_category.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('../../supabase/migrations/20261225215000_registry_support.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('../../supabase/migrations/20261226090000_expand_declaration_categories.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('../../supabase/migrations/20261226100000_public_sitemap.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('../../supabase/migrations/20261227110000_sitemap_dates.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('../../supabase/migrations/20261227120000_registry_admin.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('../../supabase/migrations/20261227150000_partners.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('../../supabase/migrations/20261228130000_embedded_marks.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('../../supabase/migrations/20261229100000_formatted_descriptions.sql', import.meta.url), 'utf8'))
  return db
}
