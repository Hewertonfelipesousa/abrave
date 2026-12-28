import mysql from 'mysql2/promise'

const base = process.env.MANUS_WEBDEV_TEST_BASE_URL
if (!base) throw new Error('MANUS_WEBDEV_TEST_BASE_URL não foi definido.')
const database = await mysql.createConnection(process.env.DATABASE_URL)
const cookies = new Map()
const email = 'transparencia.diretoria.teste@example.com'
const password = 'SenhaAdmin123'
const year = new Date().getFullYear()
const month = new Date().getMonth() + 1

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', Origin: base, ...(options.headers || {}) }
  if (cookies.size) headers.Cookie = [...cookies.entries()].map(([name, value]) => `${name}=${value}`).join('; ')
  const response = await fetch(`${base}${path}`, { ...options, headers })
  for (const value of response.headers.getSetCookie?.() || []) {
    const [pair] = value.split(';')
    const index = pair.indexOf('=')
    if (index > 0) cookies.set(pair.slice(0, index), pair.slice(index + 1))
  }
  const text = await response.text()
  let payload = null
  try { payload = text ? JSON.parse(text) : null } catch { payload = text }
  return { response, payload }
}

let result = await request('/api/auth/sign-up/email', { method: 'POST', body: JSON.stringify({ name: 'Diretoria Transparência Teste', email, password }) })
if (!result.response.ok) throw new Error(`Criação do usuário falhou: ${JSON.stringify(result.payload)}`)
const [users] = await database.execute('SELECT id FROM `user` WHERE email = ? LIMIT 1', [email])
if (!users[0]) throw new Error('Usuário administrativo não encontrado.')
await database.execute('INSERT INTO admin_accounts (user_id, role, active) VALUES (?, ?, TRUE)', [users[0].id, 'Superadministrador'])
result = await request('/api/auth/sign-in/email', { method: 'POST', body: JSON.stringify({ email, password, rememberMe: true }) })
if (!result.response.ok) throw new Error(`Login falhou: ${JSON.stringify(result.payload)}`)

const occurredOn = `${year}-${String(month).padStart(2, '0')}-10`
await database.execute(`INSERT INTO finance_entries (entry_type, category, description, amount, occurred_on, status, reference, created_by, exercise_year, approval_status)
  VALUES ('receita', 'Patrocínios', 'Receita pública de homologação', 1000.00, ?, 'Confirmado', 'TEST-TRANSP-REC', ?, ?, 'Aprovado'),
         ('despesa', 'Eventos', 'Despesa pública de homologação', 250.00, ?, 'Confirmado', 'TEST-TRANSP-DESP', ?, ?, 'Aprovado')`, [occurredOn, users[0].id, year, occurredOn, users[0].id, year])

result = await request('/api/admin/transparency/periods/close', { method: 'POST', body: JSON.stringify({ year, month }) })
if (!result.response.ok || result.payload.period.revenue !== 1000 || result.payload.period.expenses !== 250 || result.payload.period.balance !== 750) throw new Error(`Snapshot incorreto: ${JSON.stringify(result.payload)}`)
const periodId = result.payload.id
for (const action of ['review', 'approve', 'publish']) {
  result = await request(`/api/admin/transparency/periods/${periodId}/${action}`, { method: 'POST', body: '{}' })
  if (!result.response.ok) throw new Error(`Ação ${action} falhou: ${JSON.stringify(result.payload)}`)
}

result = await request(`/api/transparency?year=${year}&month=${month}`)
if (!result.response.ok || result.payload.periods.length !== 1) throw new Error(`Período não publicado: ${JSON.stringify(result.payload)}`)
const period = result.payload.periods[0]
if (period.revenue !== 1000 || period.expenses !== 250 || period.balance !== 750 || JSON.stringify(result.payload).includes('TEST-TRANSP')) throw new Error(`Dados públicos incorretos ou excessivos: ${JSON.stringify(result.payload)}`)
if (!result.payload.documents.some(item => item.periodId === periodId)) throw new Error('Documento público do período não foi criado.')

result = await request(`/api/transparency/reports/${periodId}.pdf`)
if (!result.response.ok || result.response.headers.get('content-type') !== 'application/pdf' || !String(result.payload).includes('PDF')) throw new Error('PDF público não foi entregue corretamente.')

await database.end()
console.log(JSON.stringify({ ok: true, checks: ['snapshot-financeiro', 'fechamento', 'revisao', 'aprovacao', 'publicacao', 'endpoint-publico-sem-dados-pessoais', 'documento-publico', 'pdf-publico'] }))
