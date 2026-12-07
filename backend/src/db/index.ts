import { drizzle } from 'drizzle-orm/node-postgres'
import type { PgDatabase } from 'drizzle-orm/pg-core'
import pg from 'pg'
import * as schema from './schema.js'

// Shared type so routes work with the real pg driver and with PGlite in tests
export type Database = PgDatabase<any, typeof schema>

export function createDb(connectionString: string) {
  return drizzle(new pg.Pool({ connectionString }), { schema })
}
