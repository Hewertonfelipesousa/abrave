import fs from 'node:fs/promises'
import path from 'node:path'
import mysql from 'mysql2/promise'

let pool
let schemaPromise

const migrationSentinels = {
  '001_associates.sql': 'association_applications',
  '002_better_auth.sql': 'user',
  '003_member_area.sql': 'member_accounts',
  '004_admin_panel.sql': 'admin_accounts',
  '005_finance_complete.sql': 'finance_accounts',
  '006_pix_payments.sql': 'pix_provider_config',
  '007_transparency.sql': 'transparency_periods',
  '008_communication.sql': 'member_notifications',
}

export function getPool() {
  if (pool) return pool
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL não está disponível neste ambiente.')
  pool = mysql.createPool({
    uri: process.env.DATABASE_URL,
    waitForConnections: true,
    connectionLimit: 8,
    maxIdle: 4,
    idleTimeout: 240000,
    enableKeepAlive: true,
    charset: 'utf8mb4',
  })
  return pool
}

export async function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const database = getPool()
      const migrationDirectory = path.join(process.cwd(), 'server/migrations')
      const migrations = (await fs.readdir(migrationDirectory)).filter(file => /^\d+_.+\.sql$/.test(file)).sort()
      await database.query(`CREATE TABLE IF NOT EXISTS abrave_schema_migrations (
        filename VARCHAR(180) NOT NULL PRIMARY KEY,
        applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
      for (const migration of migrations) {
        const [applied] = await database.query('SELECT filename FROM abrave_schema_migrations WHERE filename = ? LIMIT 1', [migration])
        if (applied[0]) continue
        const sentinel = migrationSentinels[migration]
        if (sentinel) {
          const [existing] = await database.query('SHOW TABLES LIKE ?', [sentinel])
          if (existing[0]) {
            await database.query('INSERT INTO abrave_schema_migrations (filename) VALUES (?)', [migration])
            continue
          }
        }
        const sql = await fs.readFile(path.join(migrationDirectory, migration), 'utf8')
        const statements = sql.split(';').map(statement => statement.trim()).filter(Boolean)
        for (const statement of statements) await database.query(statement)
        await database.query('INSERT INTO abrave_schema_migrations (filename) VALUES (?)', [migration])
      }
    })().catch(error => {
      schemaPromise = null
      throw error
    })
  }
  return schemaPromise
}
