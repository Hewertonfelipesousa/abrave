import mysql from 'mysql2/promise'

const base = process.env.MANUS_WEBDEV_TEST_BASE_URL
if (!base) throw new Error('MANUS_WEBDEV_TEST_BASE_URL não foi definido.')
const cookies = new Map()
const database = await mysql.createConnection(process.env.DATABASE_URL)
const email = 'pix.diretoria.teste@example.com'
const password = 'SenhaAdmin123'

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

let result = await request('/api/auth/sign-up/email', { method: 'POST', body: JSON.stringify({ name: 'Diretoria PIX Teste', email, password }) })
if (!result.response.ok) throw new Error(`Usuário de teste não foi criado: ${JSON.stringify(result.payload)}`)
const [users] = await database.execute('SELECT id FROM `user` WHERE email = ? LIMIT 1', [email])
if (!users[0]) throw new Error('Usuário de teste não foi persistido.')
await database.execute('INSERT INTO admin_accounts (user_id, role, active) VALUES (?, ?, TRUE)', [users[0].id, 'Superadministrador'])
result = await request('/api/auth/sign-in/email', { method: 'POST', body: JSON.stringify({ email, password, rememberMe: true }) })
if (!result.response.ok) throw new Error(`Login de teste falhou: ${JSON.stringify(result.payload)}`)

const cpf = '52998224725'
const [application] = await database.execute(`INSERT INTO association_applications
  (protocol, full_name, cpf, birth_date, phone, email, cep, address_line, city, state, vaquejada_role, category, status)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendente')`, ['ABR-PIX-TESTE', 'Associado PIX Teste', cpf, '1990-01-01', '(83) 99999-9999', 'associado.pix@example.com', '58500000', 'Rua de teste, 10', 'Monteiro', 'PB', 'Vaqueiro', 'Associado efetivo'])

result = await request(`/api/association-applications/${application.insertId}/pix-charge`, { method: 'POST', body: JSON.stringify({ protocol: 'ABR-PIX-TESTE', cpf }) })
if (result.response.status !== 201 || !result.payload.charge?.txid || !result.payload.charge?.qrCodeDataUrl || !result.payload.charge?.pixPayload) throw new Error(`Cobrança PIX não foi gerada: ${JSON.stringify(result.payload)}`)
const charge = result.payload.charge

result = await request('/api/webhooks/pix', { method: 'POST', body: JSON.stringify({ eventId: 'invalid-event', txid: charge.txid, amount: charge.amount, status: 'Confirmado' }) })
if (result.response.status !== 401) throw new Error('Webhook sem autenticação foi aceito.')

const webhook = { eventId: 'pix-event-001', eventType: 'pix.received', txid: charge.txid, amount: charge.amount, status: 'Confirmado', providerTransactionId: 'provider-tx-001', endToEndId: 'E123456789' }
result = await request('/api/webhooks/pix', { method: 'POST', headers: { 'x-pix-test-token': 'abrave-pix-test-only' }, body: JSON.stringify(webhook) })
if (!result.response.ok || result.payload.idempotent || !result.payload.receiptId) throw new Error(`Webhook de confirmação falhou: ${JSON.stringify(result.payload)}`)
const receiptId = result.payload.receiptId

result = await request('/api/webhooks/pix', { method: 'POST', headers: { 'x-pix-test-token': 'abrave-pix-test-only' }, body: JSON.stringify(webhook) })
if (!result.response.ok || !result.payload.duplicate) throw new Error(`Replay de webhook não foi idempotente: ${JSON.stringify(result.payload)}`)

const [payments] = await database.execute('SELECT status, method FROM member_payments WHERE pix_charge_id = ?', [charge.id])
if (!payments[0] || payments[0].status !== 'Pago' || payments[0].method !== 'PIX') throw new Error('Baixa em member_payments não foi registrada corretamente.')
const [financeRows] = await database.execute('SELECT COUNT(*) AS total FROM finance_entries WHERE pix_charge_id = ?', [charge.id])
if (Number(financeRows[0].total) !== 1) throw new Error(`A receita PIX deveria existir uma única vez: ${financeRows[0].total}`)
const [associateRows] = await database.execute('SELECT status, registration_number FROM associates WHERE application_id = ?', [application.insertId])
if (!associateRows[0] || associateRows[0].status !== 'Ativo' || !associateRows[0].registration_number) throw new Error('Confirmação PIX não ativou a filiação.')

result = await request(`/api/pix/receipts/${receiptId}/download`)
if (!result.response.ok || result.response.headers.get('content-type') !== 'application/pdf') throw new Error('Download protegido do recibo falhou.')

result = await request(`/api/admin/pix/charges/${charge.id}/reconcile`, { method: 'POST', body: JSON.stringify({ confirmedAmount: charge.amount, note: 'Conferência de teste' }) })
if (!result.response.ok) throw new Error(`Conferência PIX falhou: ${JSON.stringify(result.payload)}`)
result = await request(`/api/admin/pix/charges/${charge.id}/refund`, { method: 'POST', body: JSON.stringify({ reason: 'Estorno de homologação' }) })
if (!result.response.ok || !result.payload.refundId) throw new Error(`Estorno PIX falhou: ${JSON.stringify(result.payload)}`)
const [refundRows] = await database.execute('SELECT status, amount FROM pix_refunds WHERE id = ?', [result.payload.refundId])
if (!refundRows[0] || refundRows[0].status !== 'Confirmado') throw new Error('Estorno não foi persistido.')

await database.end()
console.log(JSON.stringify({ ok: true, checks: ['cobranca-pix', 'qr-code', 'copia-e-cola', 'webhook-invalido', 'webhook-confirmado', 'webhook-idempotente', 'baixa-member-payments', 'receita-unica', 'ativacao-associado', 'recibo-protegido', 'conferencia', 'estorno'] }))
