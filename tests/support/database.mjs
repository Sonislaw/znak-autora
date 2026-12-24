import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

export async function testDatabase() {
  const db = await PGlite.create()
  const migration = new URL('../../supabase/migrations/20261224120000_author_registry.sql', import.meta.url)
  await db.exec('create role anon; create role authenticated; create role service_role;')
  await db.exec(await readFile(migration, 'utf8'))
  return db
}
