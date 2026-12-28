import mysql from 'mysql2/promise'

const base = process.env.MANUS_WEBDEV_TEST_BASE_URL
if (!base) throw new Error('MANUS_WEBDEV_TEST_BASE_URL não foi definido.')
const email = 'diretoria.teste@example.com'
const password = 'SenhaAdmin123'
const cookies = new Map()
const database = await mysql.createConnection(process.env.DATABASE_URL)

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

let response = await request('/api/admin/me')
if (response.response.status !== 403) throw new Error(`Admin sem sessão deveria retornar 403: ${response.response.status}`)
response = await request('/api/admin/dashboard')
if (response.response.status !== 403) throw new Error(`Dashboard sem sessão deveria retornar 403: ${response.response.status}`)

response = await request('/api/auth/sign-up/email', { method: 'POST', body: JSON.stringify({ name: 'Diretoria Teste', email, password }) })
if (!response.response.ok) throw new Error(`Criação do usuário Better Auth falhou: ${JSON.stringify(response.payload)}`)
const [users] = await database.execute('SELECT id FROM `user` WHERE email = ? LIMIT 1', [email])
if (!users[0]) throw new Error('Usuário Better Auth não foi persistido.')
await database.execute('INSERT INTO admin_accounts (user_id, role, active) VALUES (?, ?, TRUE)', [users[0].id, 'Superadministrador'])

response = await request('/api/auth/sign-in/email', { method: 'POST', body: JSON.stringify({ email, password, rememberMe: true }) })
if (!response.response.ok) throw new Error(`Login administrativo falhou: ${JSON.stringify(response.payload)}`)
response = await request('/api/admin/me')
if (!response.response.ok || response.payload.admin.role !== 'Superadministrador') throw new Error(`Perfil administrativo não foi resolvido: ${JSON.stringify(response.payload)}`)

response = await request('/api/admin/dashboard')
if (!response.response.ok || response.payload.metrics == null) throw new Error(`Dashboard administrativo falhou: ${JSON.stringify(response.payload)}`)

for (const entry of [
  { entryType: 'receita', category: 'Anuidades', description: 'Teste receita', amount: 250, occurredOn: '2026-12-20' },
  { entryType: 'despesa', category: 'Operação', description: 'Teste despesa', amount: 90, occurredOn: '2026-12-20' },
]) {
  response = await request('/api/admin/finance', { method: 'POST', body: JSON.stringify(entry) })
  if (response.response.status !== 201) throw new Error(`Lançamento financeiro falhou: ${JSON.stringify(response.payload)}`)
}
response = await request('/api/admin/finance/accounts', { method: 'POST', body: JSON.stringify({ name: 'Conta principal', bankName: 'Banco de teste', exerciseYear: 2026, openingBalance: 1000 }) })
if (response.response.status !== 201) throw new Error(`Conta financeira falhou: ${JSON.stringify(response.payload)}`)
const accountId = response.payload.id
response = await request('/api/admin/finance/accounts')
if (!response.response.ok || !response.payload.items.some(item => Number(item.id) === Number(accountId))) throw new Error('Conta financeira não apareceu na listagem.')
response = await request('/api/admin/finance', { method: 'POST', body: JSON.stringify({ entryType: 'despesa', category: 'Eventos', description: 'Despesa sujeita a aprovação', amount: 1500, occurredOn: '2026-12-21', accountId }) })
if (response.response.status !== 201 || response.payload.approvalStatus !== 'Pendente') throw new Error('Regra de aprovação de despesa não foi aplicada.')
const pendingExpenseId = response.payload.id
response = await request(`/api/admin/finance/${pendingExpenseId}/approve`, { method: 'PATCH', body: JSON.stringify({ note: 'Aprovada no teste' }) })
if (response.response.status !== 200) throw new Error(`Aprovação financeira falhou: ${JSON.stringify(response.payload)}`)
response = await request('/api/admin/finance', { method: 'POST', body: JSON.stringify({ entryType: 'despesa', category: 'Tarifas bancárias', description: 'Despesa a cancelar', amount: 30, occurredOn: '2026-12-21' }) })
const canceledExpenseId = response.payload.id
response = await request(`/api/admin/finance/${canceledExpenseId}/cancel`, { method: 'PATCH', body: JSON.stringify({ reason: 'Teste de cancelamento lógico' }) })
if (response.response.status !== 200) throw new Error('Cancelamento lógico falhou.')
response = await request(`/api/admin/finance/${accountId}/reconcile`, { method: 'POST', body: JSON.stringify({ accountId, statementDate: '2026-12-21', statementAmount: 90, statementReference: 'EXTRATO-TESTE' }) })
if (response.response.status === 200) throw new Error('Endpoint de conciliação aceitou identificador incorreto.')
const [financeRows] = await database.execute("SELECT id FROM finance_entries WHERE description = 'Teste despesa' LIMIT 1")
response = await request(`/api/admin/finance/${financeRows[0].id}/reconcile`, { method: 'POST', body: JSON.stringify({ accountId, statementDate: '2026-12-21', statementAmount: 90, statementReference: 'EXTRATO-TESTE' }) })
if (response.response.status !== 200) throw new Error(`Conciliação financeira falhou: ${JSON.stringify(response.payload)}`)

response = await request('/api/admin/finance/summary?year=2026')
if (!response.response.ok || Number(response.payload.totals.revenue) !== 250 || Number(response.payload.totals.expenses) !== 1590 || Number(response.payload.totals.balance) !== -340) throw new Error(`Resumo financeiro incorreto: ${JSON.stringify(response.payload)}`)
for (const format of ['csv', 'xlsx', 'pdf']) {
  response = await request(`/api/admin/finance/report?format=${format}&year=2026`)
  if (!response.response.ok || !response.response.headers.get('content-disposition')?.includes(`relatorio-financeiro-2026.${format}`)) throw new Error(`Relatório ${format} não foi exportado corretamente.`)
}
response = await request('/api/admin/content', { method: 'POST', body: JSON.stringify({ contentType: 'evento', title: 'Evento de teste', body: 'Conteúdo de teste', status: 'Publicado', startsAt: '2027-01-20T10:00:00' }) })
if (response.response.status !== 201) throw new Error(`Conteúdo administrativo falhou: ${JSON.stringify(response.payload)}`)
const [noticeRows] = await database.execute('SELECT title, audience, published_at FROM member_notices WHERE title = ? LIMIT 1', ['Evento de teste'])
if (!noticeRows[0] || noticeRows[0].audience !== 'Todos' || !noticeRows[0].published_at) throw new Error('Conteúdo publicado não foi integrado aos comunicados do associado.')

response = await request('/api/admin/dashboard')
if (Number(response.payload.metrics.revenue) !== 250 || Number(response.payload.metrics.expenses) !== 1590 || Number(response.payload.metrics.balance) !== -1340) throw new Error(`Indicadores financeiros incorretos: ${JSON.stringify(response.payload.metrics)}`)
if (!response.payload.upcomingEvents?.length) throw new Error('Evento publicado não apareceu no dashboard.')

response = await request('/api/admin/associates')
if (!response.response.ok || !response.payload.pagination) throw new Error('Listagem administrativa de associados falhou.')
response = await request('/api/associates')
if (!response.response.ok) throw new Error('Rota legada autorizada não respondeu para administrador.')
response = await request('/api/admin/audit')
if (!response.response.ok || response.payload.items.length < 3) throw new Error('Auditoria não registrou as operações administrativas.')

await request('/api/auth/sign-out', { method: 'POST' })
response = await request('/api/admin/me')
if (response.response.status !== 403) throw new Error('Logout não revogou o acesso administrativo.')

const regularEmail = 'associado.sem.admin@example.com'
response = await request('/api/auth/sign-up/email', { method: 'POST', body: JSON.stringify({ name: 'Usuário sem Admin', email: regularEmail, password }) })
if (!response.response.ok) throw new Error(`Criação do usuário sem perfil falhou: ${JSON.stringify(response.payload)}`)
response = await request('/api/auth/sign-in/email', { method: 'POST', body: JSON.stringify({ email: regularEmail, password, rememberMe: true }) })
if (!response.response.ok) throw new Error(`Login do usuário sem perfil falhou: ${JSON.stringify(response.payload)}`)
response = await request('/api/admin/me')
if (response.response.status !== 403) throw new Error('Usuário sem admin_accounts recebeu acesso administrativo.')
await request('/api/auth/sign-out', { method: 'POST' })

const treasurerEmail = 'tesoureiro.teste@example.com'
response = await request('/api/auth/sign-up/email', { method: 'POST', body: JSON.stringify({ name: 'Tesoureiro Teste', email: treasurerEmail, password }) })
if (!response.response.ok) throw new Error(`Criação do Tesoureiro falhou: ${JSON.stringify(response.payload)}`)
const [treasurerUsers] = await database.execute('SELECT id FROM `user` WHERE email = ? LIMIT 1', [treasurerEmail])
await database.execute('INSERT INTO admin_accounts (user_id, role, active) VALUES (?, ?, TRUE)', [treasurerUsers[0].id, 'Tesoureiro'])
response = await request('/api/auth/sign-in/email', { method: 'POST', body: JSON.stringify({ email: treasurerEmail, password, rememberMe: true }) })
if (!response.response.ok) throw new Error(`Login do Tesoureiro falhou: ${JSON.stringify(response.payload)}`)
response = await request('/api/admin/finance')
if (!response.response.ok) throw new Error('Tesoureiro não recebeu leitura financeira.')
response = await request('/api/admin/associates')
if (response.response.status !== 403) throw new Error('Tesoureiro recebeu gestão de associados sem permissão.')
response = await request('/api/admin/content', { method: 'POST', body: JSON.stringify({ contentType: 'noticia', title: 'Conteúdo não autorizado' }) })
if (response.response.status !== 403) throw new Error('Tesoureiro recebeu gestão de conteúdo sem permissão.')
await request('/api/auth/sign-out', { method: 'POST' })

await database.end()
console.log(JSON.stringify({ ok: true, checks: ['protecao-sem-sessao', 'admin-account', 'login', 'perfil', 'dashboard', 'financeiro', 'contas', 'aprovacao', 'cancelamento-logico', 'conciliacao', 'resumo', 'relatorios', 'conteudo', 'indicadores', 'rotas-legadas-protegidas', 'auditoria', 'logout', 'sem-admin-accounts', 'permissoes-tesoureiro'] }))
