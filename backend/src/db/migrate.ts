import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'
import { config } from '../config.js'

// Run from the backend folder so the relative migrations path resolves
const pool = new pg.Pool({ connectionString: config.databaseUrl })

await migrate(drizzle(pool), { migrationsFolder: './drizzle' })
await pool.end()

console.log('Migrations applied')
