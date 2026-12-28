import mysql from 'mysql2/promise'

const base = process.env.MANUS_WEBDEV_TEST_BASE_URL
if (!base) throw new Error('MANUS_WEBDEV_TEST_BASE_URL não foi definido.')
const database = await mysql.createConnection(process.env.DATABASE_URL)
const suffix = Date.now()
const adminJar = new Map()
const memberJar = new Map()

async function request(path, options = {}, jar = adminJar) {
  const headers = { 'Content-Type': 'application/json', Origin: base, ...(options.headers || {}) }
  if (jar.size) headers.Cookie = [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ')
  const response = await fetch(`${base}${path}`, { ...options, headers })
  for (const value of response.headers.getSetCookie?.() || []) {
    const [pair] = value.split(';'); const index = pair.indexOf('=')
    if (index > 0) jar.set(pair.slice(0, index), pair.slice(index + 1))
  }
  const text = await response.text(); let payload = null
  try { payload = text ? JSON.parse(text) : null } catch { payload = text }
  return { response, payload }
}

const adminEmail = `etapa10.admin.${suffix}@example.com`
const memberEmail = `etapa10.member.${suffix}@example.com`
const password = 'SenhaAdmin123'
let result = await request('/api/auth/sign-up/email', { method: 'POST', body: JSON.stringify({ name: 'Admin Etapa 10', email: adminEmail, password }) })
if (!result.response.ok) throw new Error(`Admin de teste não foi criado: ${JSON.stringify(result.payload)}`)
const [adminUsers] = await database.execute('SELECT id FROM `user` WHERE email = ?', [adminEmail])
await database.execute('INSERT INTO admin_accounts (user_id, role, active) VALUES (?, ?, TRUE)', [adminUsers[0].id, 'Superadministrador'])
await request('/api/auth/sign-in/email', { method: 'POST', body: JSON.stringify({ email: adminEmail, password, rememberMe: true }) })

result = await request('/api/admin/content', { method: 'POST', body: JSON.stringify({ contentType: 'evento', title: `Evento Etapa 10 ${suffix}`, body: 'Descrição oficial de teste', startsAt: '2030-06-20T10:00', location: 'Monteiro - PB', eventStatus: 'Confirmado', status: 'Publicado', registrationUrl: 'https://example.com/inscricao' }) })
if (result.response.status !== 201) throw new Error(`Criação de evento falhou: ${JSON.stringify(result.payload)}`)
const eventId = result.payload.id
result = await request('/api/content/public?type=evento', {}, adminJar)
if (!result.payload.items.some(item => item.id === eventId)) throw new Error('Evento publicado não apareceu no portal público.')

result = await request('/api/admin/content', { method: 'POST', body: JSON.stringify({ contentType: 'noticia', title: `Notícia Etapa 10 ${suffix}`, body: 'Texto oficial de teste', category: 'Institucional', videoUrl: 'https://example.com/video', status: 'Rascunho' }) })
if (result.response.status !== 201) throw new Error(`Criação de notícia falhou: ${JSON.stringify(result.payload)}`)
const newsId = result.payload.id
result = await request(`/api/admin/content/${newsId}`, { method: 'PATCH', body: JSON.stringify({ title: `Notícia Etapa 10 ${suffix}`, body: 'Texto publicado', category: 'Institucional', videoUrl: 'https://example.com/video', status: 'Publicado' }) })
if (!result.response.ok) throw new Error(`Publicação da notícia falhou: ${JSON.stringify(result.payload)}`)

const [application] = await database.execute(`INSERT INTO association_applications (protocol, full_name, cpf, birth_date, phone, email, cep, address_line, city, state, vaquejada_role, category, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendente')`, [`ABR-ET10-${suffix}`, 'Associado Etapa 10', `5299822${String(suffix).slice(-4)}`, '1990-01-01', '(83) 99999-0000', memberEmail, '58500000', 'Rua de teste, 10', 'Monteiro', 'PB', 'Vaqueiro', 'Associado efetivo'])
const [associate] = await database.execute(`INSERT INTO associates (application_id, registration_number, full_name, cpf, email, phone, city, state, category, status, validity_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Ativo', DATE_ADD(CURDATE(), INTERVAL 1 YEAR))`, [application.insertId, `ABR-ET10-${suffix}`, 'Associado Etapa 10', `5299822${String(suffix).slice(-4)}`, memberEmail, '(83) 99999-0000', 'Monteiro', 'PB', 'Associado efetivo'])
result = await request('/api/auth/sign-up/email', { method: 'POST', body: JSON.stringify({ name: 'Associado Etapa 10', email: memberEmail, password: 'SenhaMembro123' }), }, memberJar)
const [memberUsers] = await database.execute('SELECT id FROM `user` WHERE email = ?', [memberEmail])
await database.execute('INSERT INTO member_accounts (user_id, associate_id) VALUES (?, ?)', [memberUsers[0].id, associate.insertId])
await request('/api/auth/sign-in/email', { method: 'POST', body: JSON.stringify({ email: memberEmail, password: 'SenhaMembro123', rememberMe: true }) }, memberJar)
result = await request('/api/admin/communications', { method: 'POST', body: JSON.stringify({ title: `Comunicado Etapa 10 ${suffix}`, body: 'Mensagem privada de teste', audience: 'Todos' }) })
if (result.response.status !== 201) throw new Error(`Comunicado falhou: ${JSON.stringify(result.payload)}`)
result = await request('/api/member/me', {}, memberJar)
if (!result.payload.notifications?.some(item => item.title.includes(`Comunicado Etapa 10 ${suffix}`))) throw new Error('Notificação não foi entregue ao associado correto.')
const notification = result.payload.notifications.find(item => item.title.includes(`Comunicado Etapa 10 ${suffix}`))
result = await request(`/api/member/notifications/${notification.id}/read`, { method: 'PATCH' }, memberJar)
if (!result.response.ok) throw new Error('Marcação de notificação como lida falhou.')
const [isolated] = await database.execute('SELECT COUNT(*) AS total FROM member_notifications WHERE associate_id = ? AND title LIKE ?', [associate.insertId, `%Comunicado Etapa 10 ${suffix}%`])
if (Number(isolated[0].total) !== 1) throw new Error('A notificação não possui isolamento por associado.')
await database.end()
console.log(JSON.stringify({ ok: true, checks: ['evento-publicado', 'noticia-com-video', 'comunicado-segmentado', 'entrega-individual', 'isolamento', 'marcacao-como-lida'] }))
