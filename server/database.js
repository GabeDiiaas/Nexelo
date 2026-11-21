import 'dotenv/config'
import pg from 'pg'

const { Pool } = pg
const requiredVariables = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_SCHEMA', 'DB_USER', 'DB_PASSWORD']
const missingVariables = requiredVariables.filter((name) => !process.env[name])

if (missingVariables.length) {
  throw new Error(`Variáveis de ambiente ausentes: ${missingVariables.join(', ')}`)
}

const schema = process.env.DB_SCHEMA
if (!/^[a-z_][a-z0-9_]*$/i.test(schema)) {
  throw new Error('DB_SCHEMA contém caracteres inválidos')
}

export const qualifiedUsersTable = `"${schema}"."usuarios"`
export const qualifiedCompanyTable = `"${schema}"."empresa"`
export const qualifiedProfilesTable = `"${schema}"."funcoes"`

export const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  application_name: 'b3gestor-local-api',
})

export async function readOnlyQuery(text, values = []) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN READ ONLY')
    await client.query("SET LOCAL statement_timeout = '5s'")
    const result = await client.query(text, values)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function writeQuery(text, values = []) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query("SET LOCAL statement_timeout = '5s'")
    const result = await client.query(text, values)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
