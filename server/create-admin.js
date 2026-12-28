import 'dotenv/config'
import { auth } from './auth.js'
import { getPool, ensureSchema } from './db.js'

const [, , emailArg, passwordArg, roleArg = 'Superadministrador'] = process.argv
const email = String(emailArg || '').trim().toLowerCase()
const password = String(passwordArg || '')
const roles = new Set(['Superadministrador', 'Presidente', 'Vice-presidente', 'Tesoureiro', 'Secretário', 'Diretor'])

if (!email || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8 || !roles.has(roleArg)) {
  console.error('Uso: node server/create-admin.js email senha "Superadministrador|Presidente|Vice-presidente|Tesoureiro|Secretário|Diretor"')
  process.exit(1)
}

await ensureSchema()
const database = getPool()
const created = await auth.api.signUpEmail({
  headers: new Headers({ origin: process.env.BETTER_AUTH_URL || 'http://localhost:3000' }),
  body: { name: email.split('@')[0], email, password, rememberMe: false },
})
if (!created?.user?.id) throw new Error('Não foi possível criar o usuário administrativo.')
await database.query('INSERT INTO admin_accounts (user_id, role, active) VALUES (?, ?, TRUE)', [created.user.id, roleArg])
console.log(JSON.stringify({ ok: true, email, role: roleArg }))
await database.end()
