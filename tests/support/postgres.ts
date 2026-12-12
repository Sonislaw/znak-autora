import { readdir, readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

export async function makeTestDatabase(db = new PGlite()) {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
  `)
  const directory = new URL('../../supabase/migrations/', import.meta.url)
  const migrations = (await readdir(directory)).filter(name => /^\d{14}_[a-z_]+\.sql$/.test(name)).sort()
  for (const migration of migrations) await db.exec(await readFile(new URL(migration, directory), 'utf8'))
  return db
}
