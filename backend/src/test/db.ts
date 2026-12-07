import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import type { Database } from '../db/index.js'
import * as schema from '../db/schema.js'

// In-process Postgres for tests, so no server or Docker is needed.
// Run tests from the backend folder so the migrations path resolves.
export async function createTestDb(): Promise<Database> {
  const db = drizzle(new PGlite(), { schema })
  await migrate(db, { migrationsFolder: './drizzle' })
  return db
}
