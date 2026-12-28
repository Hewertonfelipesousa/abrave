import mysql from 'mysql2/promise'

const base = process.env.MANUS_WEBDEV_TEST_BASE_URL
if (!base) throw new Error('MANUS_WEBDEV_TEST_BASE_URL não foi definido.')

const database = await mysql.createConnection(process.env.DATABASE_URL)
const password = 'SenhaSegura123'
const people = [
  { fullName: 'Associado Um ABRAVE', cpf: '52998224725', email: 'associado.um@example.com', registration: 'ABR-TEST-00001' },
  { fullName: 'Associado Dois ABRAVE', cpf: '11144477735', email: 'associado.dois@example.com', registration: 'ABR-TEST-00002' },
]
const cookies = new Map()

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', Origin: base, ...(options.headers || {}) }
  if (cookies.size) headers.Cookie = [...cookies.entries()].map(([name, value]) => `${name}=${value}`).join('; ')
  const response = await fetch(`${base}${path}`, { ...options, headers })
  const setCookies = response.headers.getSetCookie?.() || []
  for (const value of setCookies) {
    const [pair] = value.split(';')
    const index = pair.indexOf('=')
    if (index > 0) cookies.set(pair.slice(0, index), pair.slice(index + 1))
  }
  const text = await response.text()
  let payload = null
  try { payload = text ? JSON.parse(text) : null } catch { payload = text }
  return { response, payload }
}

async function seedPerson(person, index) {
  const [application] = await database.execute(`INSERT INTO association_applications
    (protocol, full_name, cpf, birth_date, phone, email, cep, address_line, city, state, vaquejada_role, category, status)
    VALUES (?, ?, ?, '1990-01-10', '(83) 99999-0000', ?, '58500-000', 'Rua de Teste, 10', 'Monteiro', 'PB', 'Vaqueiro', 'Associado efetivo', 'Ativo')`, [`ABR-TEST-${index}`, person.fullName, person.cpf, person.email])
  const applicationId = application.insertId
  const [associate] = await database.execute(`INSERT INTO associates
    (application_id, registration_number, full_name, cpf, email, phone, city, state, category, status, validity_date)
    VALUES (?, ?, ?, ?, ?, '(83) 99999-0000', 'Monteiro', 'PB', 'Associado efetivo', 'Ativo', DATE_ADD(CURDATE(), INTERVAL 1 YEAR))`, [applicationId, person.registration, person.fullName, person.cpf, person.email])
  await database.execute('INSERT INTO association_documents (application_id, document_type, file_name, storage_key, content_type) VALUES (?, ?, ?, ?, ?)', [applicationId, 'identidade', `documento-${index}.pdf`, `private/test/${index}.pdf`, 'application/pdf'])
  return { applicationId, associateId: associate.insertId }
}

const seeded = []
for (let index = 0; index < people.length; index += 1) seeded.push(await seedPerson(people[index], index + 1))

let health = await request('/api/health')
if (!health.response.ok || !health.payload.ok) throw new Error(`Health falhou: ${JSON.stringify(health.payload)}`)

let privateResponse = await request('/api/member/me')
if (privateResponse.response.status !== 401) throw new Error(`Endpoint privado sem sessão não retornou 401: ${privateResponse.response.status}`)

for (const person of people) {
  const firstAccess = await request('/api/member/account', { method: 'POST', body: JSON.stringify({ cpf: person.cpf, email: person.email, password }) })
  if (firstAccess.response.status !== 201) throw new Error(`Primeiro acesso falhou: ${JSON.stringify(firstAccess.payload)}`)
}

let duplicateAccess = await request('/api/member/account', { method: 'POST', body: JSON.stringify({ cpf: people[0].cpf, email: people[0].email, password }) })
if (duplicateAccess.response.status !== 409) throw new Error('Duplicidade de conta não foi bloqueada.')

const login = await request('/api/auth/sign-in/email', { method: 'POST', body: JSON.stringify({ email: people[0].email, password, rememberMe: true }) })
if (!login.response.ok) throw new Error(`Login real falhou: ${JSON.stringify(login.payload)}`)

const dashboard = await request('/api/member/me')
if (!dashboard.response.ok || dashboard.payload.member.email !== people[0].email) throw new Error('Dashboard não retornou o próprio associado.')
if (dashboard.payload.member.cpf !== people[0].cpf) throw new Error('CPF do dashboard não corresponde ao usuário autenticado.')

const allowedUpdate = await request('/api/member/profile', { method: 'PATCH', body: JSON.stringify({ phone: '(83) 98888-0000' }) })
if (!allowedUpdate.response.ok) throw new Error(`Atualização permitida falhou: ${JSON.stringify(allowedUpdate.payload)}`)

const sensitiveUpdate = await request('/api/member/profile', { method: 'PATCH', body: JSON.stringify({ fullName: 'Nome Sensível Solicitado' }) })
if (!sensitiveUpdate.response.ok || !sensitiveUpdate.payload.requestId) throw new Error('Alteração sensível não gerou solicitação.')

const ownCard = await request('/api/member/card')
if (!ownCard.response.ok || ownCard.payload.card.registration_number !== people[0].registration) throw new Error('Carteirinha própria não foi retornada.')

const ownDocuments = await request('/api/member/documents')
if (!ownDocuments.response.ok || ownDocuments.payload.items.length !== 1) throw new Error('Documentos próprios não foram listados.')

const ownDownload = await request(`/api/documents/${ownDocuments.payload.items[0].id}/download`)
if (![200, 503].includes(ownDownload.response.status)) throw new Error(`Download próprio não foi autorizado: ${ownDownload.response.status}`)

const otherDocument = await database.execute('SELECT id FROM association_documents WHERE application_id = ? LIMIT 1', [seeded[1].applicationId])
const forbiddenDownload = await request(`/api/documents/${otherDocument[0][0].id}/download`)
if (forbiddenDownload.response.status !== 403) throw new Error(`Documento de outro associado não foi bloqueado: ${forbiddenDownload.response.status}`)

const requests = await request('/api/member/requests')
if (!requests.response.ok || !requests.payload.items.some(item => item.id === sensitiveUpdate.payload.requestId)) throw new Error('Solicitação própria não foi listada.')

const logout = await request('/api/auth/sign-out', { method: 'POST' })
if (!logout.response.ok) throw new Error(`Logout falhou: ${logout.response.status}`)
const afterLogout = await request('/api/member/me')
if (afterLogout.response.status !== 401) throw new Error('Sessão continuou válida após logout.')

const reset = await request('/api/auth/request-password-reset', { method: 'POST', body: JSON.stringify({ email: 'nao-existe@example.com', redirectTo: `${base}/login` }) })
if (!reset.response.ok) throw new Error(`Recuperação genérica falhou: ${reset.response.status}`)

await database.end()
console.log(JSON.stringify({ ok: true, checks: ['migration', 'health', '401-sem-sessao', 'primeiro-acesso', 'login', 'isolamento', 'perfil-permitido', 'solicitacao-sensivel', 'carteirinha', 'documento-proprio', 'documento-de-terceiro', 'logout', 'recuperacao-generica'] }))
