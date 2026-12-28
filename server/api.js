import crypto from 'node:crypto'
import Busboy from 'busboy'
import XLSX from 'xlsx'
import PDFDocument from 'pdfkit'
import QRCode from 'qrcode'
import { getPool, ensureSchema } from './db.js'
import { auth } from './auth.js'
import { fromNodeHeaders } from 'better-auth/node'

const statuses = new Set(['Pendente', 'Em análise', 'Correção solicitada', 'Aprovado', 'Aguardando pagamento', 'Ativo', 'Suspenso', 'Inativo', 'Recusado'])
const maxFileSize = 5 * 1024 * 1024
const maxJsonBodySize = 1024 * 1024
const editableMemberFields = ['phone', 'whatsapp', 'cep', 'addressLine', 'city', 'state', 'sportNickname', 'vaquejadaRole']
const sensitiveMemberFields = ['fullName', 'cpf', 'rg', 'birthDate', 'category']

function send(res, status, payload, headers = {}) {
  res.statusCode = status
  Object.entries({ 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', ...headers }).forEach(([key, value]) => res.setHeader(key, value))
  res.end(typeof payload === 'string' ? payload : JSON.stringify(payload))
}

function error(res, status, message, details) {
  send(res, status, { error: message, ...(details ? { details } : {}) })
}

function sendBinary(res, status, payload, headers = {}) {
  res.statusCode = status
  Object.entries({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', ...headers }).forEach(([key, value]) => res.setHeader(key, value))
  res.end(payload)
}

async function currentMember(req) {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) })
  if (!session?.user?.id) return null
  const database = getPool()
  const [rows] = await database.query(`SELECT
      ma.user_id, a.id, a.application_id, a.registration_number, a.full_name, a.cpf,
      a.photo_storage_key, a.email, a.phone, a.city, a.state, a.category, a.status,
      a.validity_date, a.created_at, ap.rg, ap.birth_date, ap.whatsapp, ap.cep,
      ap.address_line, ap.sport_nickname, ap.vaquejada_role
    FROM member_accounts ma
    INNER JOIN associates a ON a.id = ma.associate_id
    INNER JOIN association_applications ap ON ap.id = a.application_id
    WHERE ma.user_id = ? LIMIT 1`, [session.user.id])
  if (!rows[0]) return null
  return { session, user: session.user, member: rows[0] }
}

async function requireMember(req, res) {
  const context = await currentMember(req)
  if (!context) {
    error(res, 401, 'É necessário entrar na área do associado.')
    return null
  }
  return context
}

function normalizeCpf(value = '') {
  return String(value).replace(/\D/g, '').slice(0, 11)
}

function isValidCpf(value = '') {
  const cpf = normalizeCpf(value)
  if (cpf.length !== 11 || /^([0-9])\1+$/.test(cpf)) return false
  let sum = 0
  for (let index = 0; index < 9; index += 1) sum += Number(cpf[index]) * (10 - index)
  let digit = (sum * 10) % 11
  if (digit === 10) digit = 0
  if (digit !== Number(cpf[9])) return false
  sum = 0
  for (let index = 0; index < 10; index += 1) sum += Number(cpf[index]) * (11 - index)
  digit = (sum * 10) % 11
  if (digit === 10) digit = 0
  return digit === Number(cpf[10])
}

function slug(value = 'arquivo') {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'arquivo'
}

function createProtocol() {
  return `ABR-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

async function createNotification(database, { userId = null, associateId = null, type, title, body, actionUrl = null, dedupeKey = null }) {
  if (!userId && !associateId) return
  await database.query(`INSERT IGNORE INTO member_notifications
    (user_id, associate_id, notification_type, title, body, action_url, dedupe_key)
    VALUES (?, ?, ?, ?, ?, ?, ?)`, [userId, associateId, type, title, body, actionUrl, dedupeKey])
}

async function notifyAudience(database, audience, notification) {
  if (audience === 'Diretoria') {
    const [admins] = await database.query('SELECT user_id FROM admin_accounts WHERE active = TRUE')
    for (const admin of admins) await createNotification(database, { ...notification, userId: admin.user_id, dedupeKey: notification.dedupeKey ? `${notification.dedupeKey}:${admin.user_id}` : null })
    return
  }
  let query = `SELECT DISTINCT a.id FROM associates a WHERE a.status = 'Ativo'`
  const values = []
  if (audience?.startsWith('Categoria:')) { query += ' AND a.category = ?'; values.push(audience.slice(10).trim()) }
  if (audience === 'Inadimplentes') { query += ` AND EXISTS (SELECT 1 FROM member_payments mp WHERE mp.associate_id = a.id AND mp.status IN ('Pendente', 'Vencido'))` }
  const [associates] = await database.query(query, values)
  for (const associate of associates) await createNotification(database, { ...notification, associateId: associate.id, dedupeKey: notification.dedupeKey ? `${notification.dedupeKey}:${associate.id}` : null })
}

function parseJson(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    let size = 0
    req.on('data', chunk => {
      size += chunk.length
      if (size > maxJsonBodySize) {
        req.destroy()
        reject(Object.assign(new Error('Payload JSON excede o limite permitido.'), { statusCode: 413 }))
        return
      }
      body += chunk
    })
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}) } catch { reject(new Error('JSON inválido.')) }
    })
    req.on('error', reject)
  })
}

function mutationOriginAllowed(req) {
  const configured = String(process.env.BETTER_AUTH_URL || '').trim()
  if (!configured) return true
  const origin = String(req.headers.origin || '').trim()
  if (!origin) return true
  return origin === configured
}

function parseMultipart(req) {
  return new Promise((resolve, reject) => {
    const fields = {}
    const files = []
    const parser = Busboy({ headers: req.headers, limits: { fileSize: maxFileSize, files: 10, fields: 40 } })
    parser.on('field', (name, value) => { fields[name] = value })
    parser.on('file', (fieldName, stream, info) => {
      const chunks = []
      let tooLarge = false
      stream.on('data', chunk => chunks.push(chunk))
      stream.on('limit', () => { tooLarge = true })
      stream.on('end', () => {
        if (tooLarge) return reject(new Error(`O arquivo ${info.filename} excede o limite de 5 MB.`))
        if (info.filename) files.push({ fieldName, filename: info.filename, mimeType: info.mimeType, buffer: Buffer.concat(chunks) })
      })
    })
    parser.on('error', reject)
    parser.on('finish', () => resolve({ fields, files }))
    req.pipe(parser)
  })
}

async function uploadPrivateFile(file, prefix) {
  if (!process.env.MANUS_API_URL || !process.env.MANUS_API_KEY) throw new Error('O armazenamento protegido não está disponível neste ambiente.')
  const key = `private/abrave/${prefix}/${crypto.randomUUID()}-${slug(file.filename)}`
  const base = process.env.MANUS_API_URL.replace(/\/$/, '')
  const presignResponse = await fetch(`${base}/v1/storage/presign/put?path=${encodeURIComponent(key)}`, { headers: { Authorization: `Bearer ${process.env.MANUS_API_KEY}` } })
  const presign = await presignResponse.json()
  if (!presignResponse.ok || !presign.url) throw new Error(presign.error || 'Não foi possível preparar o armazenamento protegido.')
  const uploadResponse = await fetch(presign.url, { method: 'PUT', headers: { 'Content-Type': file.mimeType || 'application/octet-stream' }, body: file.buffer })
  if (!uploadResponse.ok) throw new Error('Não foi possível concluir o upload protegido.')
  return key
}

function requiredFields(data) {
  return ['fullName', 'birthDate', 'phone', 'email', 'cep', 'addressLine', 'city', 'state', 'vaquejadaRole', 'category'].filter(field => !String(data[field] || '').trim())
}

async function readApplication(id) {
  const database = getPool()
  const [rows] = await database.query('SELECT * FROM association_applications WHERE id = ?', [id])
  if (!rows[0]) return null
  const [documents] = await database.query('SELECT id, document_type, file_name, content_type, status, created_at FROM association_documents WHERE application_id = ? ORDER BY created_at DESC', [id])
  const [events] = await database.query('SELECT id, from_status, to_status, note, actor_label, created_at FROM association_status_events WHERE application_id = ? ORDER BY created_at DESC', [id])
  return { ...rows[0], documents, events }
}

async function createApplication(req, res) {
  const contentType = req.headers['content-type'] || ''
  const parsed = contentType.includes('multipart/form-data') ? await parseMultipart(req) : { fields: await parseJson(req), files: [] }
  const data = parsed.fields
  data.cpf = normalizeCpf(data.cpf)
  data.state = String(data.state || '').toUpperCase().slice(0, 2)
  const missing = requiredFields(data)
  if (missing.length) return error(res, 422, 'Preencha todos os campos obrigatórios.', { fields: missing })
  if (!isValidCpf(data.cpf)) return error(res, 422, 'CPF inválido.', { field: 'cpf' })
  if (!/^\S+@\S+\.\S+$/.test(data.email)) return error(res, 422, 'E-mail inválido.', { field: 'email' })
  if (!/^[A-Z]{2}$/.test(data.state)) return error(res, 422, 'Estado inválido.', { field: 'state' })
  if (!['on', 'true', '1'].includes(String(data.termsAccepted || '').toLowerCase())) return error(res, 422, 'O aceite do estatuto e da política de privacidade é obrigatório.', { field: 'termsAccepted' })

  const database = getPool()
  const [duplicate] = await database.query('SELECT id, protocol, status FROM association_applications WHERE cpf = ? LIMIT 1', [data.cpf])
  if (duplicate[0]) return error(res, 409, 'Já existe uma solicitação com este CPF.', { protocol: duplicate[0].protocol, status: duplicate[0].status })
  const [activeDuplicate] = await database.query('SELECT id, registration_number, status FROM associates WHERE cpf = ? LIMIT 1', [data.cpf])
  if (activeDuplicate[0]) return error(res, 409, 'Este CPF já possui matrícula cadastrada.', { registrationNumber: activeDuplicate[0].registration_number, status: activeDuplicate[0].status })

  const protocol = createProtocol()
  const photo = parsed.files.find(file => file.fieldName === 'photo')
  const documents = parsed.files.filter(file => file.fieldName === 'documents')
  const photoKey = photo ? await uploadPrivateFile(photo, `applications/${protocol}/photo`) : null
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const [result] = await connection.query(`INSERT INTO association_applications
      (protocol, full_name, cpf, rg, birth_date, photo_storage_key, phone, whatsapp, email, cep, address_line, city, state, sport_nickname, vaquejada_role, category, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendente')`, [protocol, data.fullName.trim(), data.cpf, data.rg || null, data.birthDate, photoKey, data.phone.trim(), data.whatsapp || null, data.email.trim().toLowerCase(), data.cep.trim(), data.addressLine.trim(), data.city.trim(), data.state, data.sportNickname || null, data.vaquejadaRole.trim(), data.category.trim()])
    const applicationId = result.insertId
    await connection.query('INSERT INTO association_status_events (application_id, from_status, to_status, note, actor_label) VALUES (?, NULL, ?, ?, ?)', [applicationId, 'Pendente', 'Solicitação recebida pelo portal', 'Sistema ABRAVE'])
    for (const file of documents) {
      const key = await uploadPrivateFile(file, `applications/${protocol}/documents`)
      await connection.query('INSERT INTO association_documents (application_id, document_type, file_name, storage_key, content_type) VALUES (?, ?, ?, ?, ?)', [applicationId, file.fieldName, file.filename, key, file.mimeType || null])
    }
    await connection.commit()
    await notifyAudience(database, 'Diretoria', { type: 'cadastro_recebido', title: 'Novo cadastro recebido', body: `A solicitação ${protocol} aguarda análise da diretoria.`, actionUrl: `/admin/filiacoes`, dedupeKey: `application-received:${applicationId}` })
    return send(res, 201, { id: applicationId, protocol, status: 'Pendente', message: 'Solicitação recebida. A diretoria poderá iniciar a análise pelo painel.' })
  } catch (requestError) {
    await connection.rollback()
    throw requestError
  } finally {
    connection.release()
  }
}

async function listApplications(req, res) {
  const url = new URL(req.url, 'http://abrave.local')
  const search = String(url.searchParams.get('search') || '').trim()
  const status = String(url.searchParams.get('status') || '').trim()
  const values = []
  const filters = []
  if (search) { filters.push('(full_name LIKE ? OR protocol LIKE ? OR cpf LIKE ?)'); values.push(`%${search}%`, `%${search}%`, `%${normalizeCpf(search)}%`) }
  if (status && statuses.has(status)) { filters.push('status = ?'); values.push(status) }
  const database = getPool()
  const [rows] = await database.query(`SELECT id, protocol, full_name, cpf, email, phone, city, state, category, status, submitted_at, updated_at FROM association_applications ${filters.length ? `WHERE ${filters.join(' AND ')}` : ''} ORDER BY submitted_at DESC LIMIT 100`, values)
  send(res, 200, { items: rows })
}

async function updateApplicationStatus(req, res, id) {
  const body = await parseJson(req)
  const nextStatus = String(body.status || '')
  if (!statuses.has(nextStatus)) return error(res, 422, 'Status inválido.')
  const database = getPool()
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const [rows] = await connection.query('SELECT * FROM association_applications WHERE id = ? FOR UPDATE', [id])
    const application = rows[0]
    if (!application) { await connection.rollback(); return error(res, 404, 'Solicitação não encontrada.') }
    if (nextStatus === 'Ativo') {
      const [existing] = await connection.query('SELECT id, registration_number FROM associates WHERE application_id = ? LIMIT 1', [id])
      if (!existing[0]) {
        const registration = `ABR-${new Date().getFullYear()}-${String(application.id).padStart(5, '0')}`
        await connection.query(`INSERT INTO associates (application_id, registration_number, full_name, cpf, photo_storage_key, email, phone, city, state, category, status, validity_date)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Ativo', DATE_ADD(CURDATE(), INTERVAL 1 YEAR))`, [id, registration, application.full_name, application.cpf, application.photo_storage_key, application.email, application.phone, application.city, application.state, application.category])
      }
    }
    await connection.query('UPDATE association_applications SET status = ?, review_notes = ? WHERE id = ?', [nextStatus, body.note || null, id])
    await connection.query('INSERT INTO association_status_events (application_id, from_status, to_status, note, actor_label) VALUES (?, ?, ?, ?, ?)', [id, application.status, nextStatus, body.note || null, body.actorLabel || 'Diretoria ABRAVE'])
    await connection.commit()
    const [memberAccount] = await database.query('SELECT ma.associate_id FROM member_accounts ma INNER JOIN associates a ON a.id = ma.associate_id WHERE a.application_id = ? LIMIT 1', [id])
    if (memberAccount[0]) {
      const notificationTypes = { 'Aprovado': 'cadastro_aprovado', 'Correção solicitada': 'correcao_solicitada', 'Ativo': 'cadastro_aprovado', 'Aguardando pagamento': 'cadastro_aprovado' }
      const type = notificationTypes[nextStatus]
      if (type) await createNotification(database, { associateId: memberAccount[0].associate_id, type, title: `Atualização do cadastro: ${nextStatus}`, body: body.note || `Sua solicitação foi atualizada para “${nextStatus}”.`, actionUrl: '/associado', dedupeKey: `application-status:${id}:${nextStatus}` })
    }
    const updated = await readApplication(id)
    send(res, 200, updated)
  } catch (requestError) {
    await connection.rollback()
    throw requestError
  } finally {
    connection.release()
  }
}

async function listAssociates(req, res) {
  const url = new URL(req.url, 'http://abrave.local')
  const search = String(url.searchParams.get('search') || '').trim()
  const status = String(url.searchParams.get('status') || '').trim()
  const values = []
  const filters = []
  if (search) { filters.push('(full_name LIKE ? OR registration_number LIKE ? OR cpf LIKE ?)'); values.push(`%${search}%`, `%${search}%`, `%${normalizeCpf(search)}%`) }
  if (status) { filters.push('status = ?'); values.push(status) }
  const database = getPool()
  const [rows] = await database.query(`SELECT id, application_id, registration_number, full_name, cpf, email, phone, city, state, category, status, validity_date, created_at FROM associates ${filters.length ? `WHERE ${filters.join(' AND ')}` : ''} ORDER BY created_at DESC LIMIT 200`, values)
  const [countRows] = await database.query('SELECT COUNT(*) AS total FROM associates WHERE status = "Ativo"')
  send(res, 200, { items: rows, activeTotal: Number(countRows[0]?.total || 0) })
}

async function updateAssociateStatus(req, res, id) {
  const body = await parseJson(req)
  const nextStatus = String(body.status || '')
  if (!['Ativo', 'Suspenso', 'Inativo'].includes(nextStatus)) return error(res, 422, 'Status de associado inválido.')
  const database = getPool()
  await database.query('UPDATE associates SET status = ? WHERE id = ?', [nextStatus, id])
  const [rows] = await database.query('SELECT * FROM associates WHERE id = ?', [id])
  if (!rows[0]) return error(res, 404, 'Associado não encontrado.')
  send(res, 200, rows[0])
}

async function getCard(req, res, id) {
  const adminContext = await currentAdmin(req)
  let authorizedAdmin = false
  if (adminContext) {
    const [permissions] = await getPool().query('SELECT permission FROM admin_permissions WHERE role = ? AND permission IN (?, "all") LIMIT 1', [adminContext.admin.role, 'associates.read'])
    authorizedAdmin = Boolean(permissions[0])
  }
  if (!authorizedAdmin) {
    const memberContext = await currentMember(req)
    if (!memberContext || Number(memberContext.member.id) !== Number(id)) return error(res, 403, 'Você não tem permissão para consultar esta carteirinha.')
  }
  const database = getPool()
  const [rows] = await database.query(`SELECT id, registration_number, full_name, photo_storage_key, category, city, state, status, validity_date FROM associates WHERE id = ?`, [id])
  if (!rows[0]) return error(res, 404, 'Carteirinha não encontrada.')
  send(res, 200, { card: rows[0] })
}

async function downloadDocument(req, res, id) {
  const database = getPool()
  const [rows] = await database.query('SELECT application_id, storage_key, file_name, content_type FROM association_documents WHERE id = ?', [id])
  if (!rows[0]) return error(res, 404, 'Documento não encontrado.')
  const adminContext = await currentAdmin(req)
  let authorizedAdmin = false
  if (adminContext) {
    const [permissions] = await getPool().query('SELECT permission FROM admin_permissions WHERE role = ? AND permission IN (?, "all") LIMIT 1', [adminContext.admin.role, 'associates.read'])
    authorizedAdmin = Boolean(permissions[0])
  }
  if (!authorizedAdmin) {
    const context = await currentMember(req)
    if (!context || Number(context.member.application_id) !== Number(rows[0].application_id)) return error(res, 403, 'Você não tem permissão para consultar este documento.')
  }
  if (!process.env.MANUS_API_URL || !process.env.MANUS_API_KEY) return error(res, 503, 'O armazenamento protegido não está disponível.')
  const base = process.env.MANUS_API_URL.replace(/\/$/, '')
  const response = await fetch(`${base}/v1/storage/presign/get?path=${encodeURIComponent(rows[0].storage_key)}&expires=300`, { headers: { Authorization: `Bearer ${process.env.MANUS_API_KEY}` } })
  const payload = await response.json()
  if (!response.ok || !payload.url) return error(res, 502, payload.error || 'Não foi possível emitir o acesso temporário.')
  send(res, 200, { url: payload.url, fileName: rows[0].file_name, contentType: rows[0].content_type })
}

async function exportAssociates(req, res) {
  const database = getPool()
  const [rows] = await database.query('SELECT registration_number, full_name, cpf, email, phone, city, state, category, status, validity_date FROM associates ORDER BY created_at DESC')
  const escape = value => `"${String(value ?? '').replaceAll('"', '""')}"`
  const csv = ['Matrícula,Nome,CPF,E-mail,Telefone,Cidade,Estado,Categoria,Situação,Validade', ...rows.map(row => [row.registration_number, row.full_name, row.cpf, row.email, row.phone, row.city, row.state, row.category, row.status, row.validity_date].map(escape).join(','))].join('\n')
  send(res, 200, csv, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="associados-abrave.csv"' })
}

async function createMemberAccount(req, res) {
  const body = await parseJson(req)
  const email = String(body.email || '').trim().toLowerCase()
  const cpf = normalizeCpf(body.cpf)
  const password = String(body.password || '')
  if (!email || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8 || password.length > 128 || cpf.length !== 11) return error(res, 422, 'Informe CPF, e-mail e uma senha entre 8 e 128 caracteres.')
  const database = getPool()
  const [rows] = await database.query(`SELECT a.id, a.full_name, a.email, a.status
    FROM associates a WHERE a.cpf = ? AND a.email = ? LIMIT 1`, [cpf, email])
  const associate = rows[0]
  if (!associate || associate.status !== 'Ativo') return error(res, 403, 'O primeiro acesso está disponível somente para associados ativos com e-mail confirmado no cadastro.')
  const [existing] = await database.query('SELECT user_id FROM member_accounts WHERE associate_id = ? LIMIT 1', [associate.id])
  if (existing[0]) return error(res, 409, 'Este associado já possui acesso. Use a recuperação de senha se necessário.')
  const created = await auth.api.signUpEmail({ headers: fromNodeHeaders(req.headers), body: { name: associate.full_name, email, password, rememberMe: true } })
  const userId = created?.user?.id
  if (!userId) return error(res, 502, 'Não foi possível criar o acesso neste momento.')
  try {
    await database.query('INSERT INTO member_accounts (user_id, associate_id) VALUES (?, ?)', [userId, associate.id])
  } catch (requestError) {
    if (requestError?.code === 'ER_DUP_ENTRY') return error(res, 409, 'Este associado já possui acesso.')
    throw requestError
  }
  send(res, 201, { ok: true, message: 'Acesso criado. Entre com seu e-mail e senha.' })
}

async function getMemberDashboard(req, res) {
  const context = await requireMember(req, res)
  if (!context) return
  const database = getPool()
  const [payments] = await database.query(`SELECT id, reference, description, amount, due_date, paid_at, status, method
    FROM member_payments WHERE associate_id = ? ORDER BY COALESCE(due_date, created_at) DESC LIMIT 8`, [context.member.id])
  const [notices] = await database.query(`SELECT id, title, body, published_at FROM member_notices
    WHERE published_at IS NOT NULL AND (audience = 'Associados' OR audience = 'Todos')
    ORDER BY published_at DESC LIMIT 5`)
  const [notifications] = await database.query(`SELECT id, notification_type, title, body, action_url, read_at, created_at
    FROM member_notifications WHERE associate_id = ? ORDER BY created_at DESC LIMIT 30`, [context.member.id])
  const [requests] = await database.query(`SELECT id, requested_fields, note, status, created_at, reviewed_at
    FROM member_profile_requests WHERE associate_id = ? ORDER BY created_at DESC LIMIT 5`, [context.member.id])
  const [documentCount] = await database.query('SELECT COUNT(*) AS total FROM association_documents WHERE application_id = ?', [context.member.application_id])
  const [pendingPayment] = await database.query(`SELECT id, reference, description, amount, due_date, status
    FROM member_payments WHERE associate_id = ? AND status = 'Pendente' ORDER BY due_date ASC LIMIT 1`, [context.member.id])
  send(res, 200, {
    member: context.member,
    account: { id: context.user.id, name: context.user.name, email: context.user.email },
    payments,
    notices,
    notifications,
    requests: requests.map(item => ({ ...item, requested_fields: typeof item.requested_fields === 'string' ? JSON.parse(item.requested_fields) : item.requested_fields })),
    documentCount: Number(documentCount[0]?.total || 0),
    nextPayment: pendingPayment[0] || null,
  })
}

async function markMemberNotificationRead(req, res, id) {
  const context = await requireMember(req, res)
  if (!context) return
  const database = getPool()
  const [result] = await database.query('UPDATE member_notifications SET read_at = COALESCE(read_at, NOW()) WHERE id = ? AND associate_id = ?', [id, context.member.id])
  if (!result.affectedRows) return error(res, 404, 'Notificação não encontrada.')
  send(res, 200, { ok: true })
}

async function updateMemberProfile(req, res) {
  const context = await requireMember(req, res)
  if (!context) return
  const body = await parseJson(req)
  const updates = Object.fromEntries(editableMemberFields.filter(field => body[field] !== undefined).map(field => [field, String(body[field] || '').trim()]))
  if (updates.state) updates.state = updates.state.toUpperCase().slice(0, 2)
  if (updates.state && !/^[A-Z]{2}$/.test(updates.state)) return error(res, 422, 'Estado inválido.')
  if (updates.email !== undefined) return error(res, 422, 'A alteração de e-mail deve ser solicitada pela administração.')
  const sensitive = Object.fromEntries(sensitiveMemberFields.filter(field => body[field] !== undefined && String(body[field]).trim()).map(field => [field, body[field]]))
  if (!Object.keys(updates).length && !Object.keys(sensitive).length) return error(res, 422, 'Nenhuma alteração foi informada.')
  const database = getPool()
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const applicationColumns = { phone: 'phone', whatsapp: 'whatsapp', cep: 'cep', addressLine: 'address_line', city: 'city', state: 'state', sportNickname: 'sport_nickname', vaquejadaRole: 'vaquejada_role' }
    for (const [field, value] of Object.entries(updates)) {
      const column = applicationColumns[field]
      if (column) await connection.query(`UPDATE association_applications SET ${column} = ? WHERE id = ?`, [value || null, context.member.application_id])
    }
    if (updates.phone !== undefined || updates.city !== undefined || updates.state !== undefined) {
      const pairs = [['phone', updates.phone], ['city', updates.city], ['state', updates.state]].filter(([, value]) => value !== undefined)
      if (pairs.length) await connection.query(`UPDATE associates SET ${pairs.map(([column]) => `${column} = ?`).join(', ')} WHERE id = ?`, [...pairs.map(([, value]) => value), context.member.id])
    }
    let requestId = null
    if (Object.keys(sensitive).length) {
      const [result] = await connection.query(`INSERT INTO member_profile_requests (user_id, associate_id, requested_fields, note)
        VALUES (?, ?, ?, ?)`, [context.user.id, context.member.id, JSON.stringify(sensitive), 'Alteração sensível enviada pelo associado para validação administrativa.'])
      requestId = result.insertId
    }
    await connection.commit()
    send(res, 200, { ok: true, requestId, message: requestId ? 'Dados permitidos atualizados. A alteração sensível foi encaminhada para validação.' : 'Dados atualizados com sucesso.' })
  } catch (requestError) {
    await connection.rollback()
    throw requestError
  } finally {
    connection.release()
  }
}

async function listMemberDocuments(req, res) {
  const context = await requireMember(req, res)
  if (!context) return
  const database = getPool()
  const [rows] = await database.query(`SELECT d.id, d.document_type, d.file_name, d.content_type, d.status, d.created_at
    FROM association_documents d WHERE d.application_id = ? ORDER BY d.created_at DESC`, [context.member.application_id])
  send(res, 200, { items: rows })
}

async function listMemberRequests(req, res) {
  const context = await requireMember(req, res)
  if (!context) return
  const database = getPool()
  const [rows] = await database.query(`SELECT id, requested_fields, note, status, created_at, reviewed_at
    FROM member_profile_requests WHERE associate_id = ? ORDER BY created_at DESC`, [context.member.id])
  send(res, 200, { items: rows.map(item => ({ ...item, requested_fields: typeof item.requested_fields === 'string' ? JSON.parse(item.requested_fields) : item.requested_fields })) })
}

async function createMemberRequest(req, res) {
  const context = await requireMember(req, res)
  if (!context) return
  const body = await parseJson(req)
  const subject = String(body.subject || '').trim()
  const message = String(body.message || '').trim()
  if (!subject || !message) return error(res, 422, 'Informe assunto e mensagem.')
  const database = getPool()
  const [result] = await database.query(`INSERT INTO member_profile_requests (user_id, associate_id, requested_fields, note)
    VALUES (?, ?, ?, ?)`, [context.user.id, context.member.id, JSON.stringify({ subject, message }), 'Solicitação enviada pelo portal do associado.'])
  send(res, 201, { id: result.insertId, status: 'Pendente', message: 'Solicitação enviada para a equipe ABRAVE.' })
}

async function getMemberCard(req, res) {
  const context = await requireMember(req, res)
  if (!context) return
  send(res, 200, { card: context.member })
}

const adminRoles = ['Superadministrador', 'Presidente', 'Vice-presidente', 'Tesoureiro', 'Secretário', 'Diretor']

async function currentAdmin(req) {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) })
  if (!session?.user?.id) return null
  const database = getPool()
  const [rows] = await database.query(`SELECT aa.user_id, aa.role, aa.active, u.name, u.email
    FROM admin_accounts aa INNER JOIN user u ON u.id = aa.user_id
    WHERE aa.user_id = ? AND aa.active = TRUE LIMIT 1`, [session.user.id])
  return rows[0] ? { session, user: session.user, admin: rows[0] } : null
}

async function requireAdmin(req, res, permission = null) {
  const context = await currentAdmin(req)
  if (!context) {
    error(res, 403, 'Acesso restrito à diretoria autorizada.')
    return null
  }
  if (permission) {
    const database = getPool()
    const [rows] = await database.query('SELECT permission FROM admin_permissions WHERE role = ? AND permission IN (?, "all") LIMIT 1', [context.admin.role, permission])
    if (!rows[0]) {
      error(res, 403, 'Seu perfil não possui permissão para esta operação.')
      return null
    }
  }
  return context
}

async function auditAdmin(context, action, entityType, entityId = null, metadata = null) {
  const database = getPool()
  await database.query(`INSERT INTO admin_audit_log (user_id, role, action, entity_type, entity_id, metadata)
    VALUES (?, ?, ?, ?, ?, ?)`, [context.user.id, context.admin.role, action, entityType, entityId ? String(entityId) : null, metadata ? JSON.stringify(metadata) : null])
}

async function getAdminMe(req, res) {
  const context = await requireAdmin(req, res)
  if (!context) return
  send(res, 200, { admin: context.admin, account: { id: context.user.id, name: context.user.name, email: context.user.email } })
}

async function getAdminDashboard(req, res) {
  const context = await requireAdmin(req, res)
  if (!context) return
  const database = getPool()
  const [[active], [pending], [suspended], [pendingPayments], [confirmedPayments], [finance], [upcoming], [recent]] = await Promise.all([
    database.query('SELECT COUNT(*) AS total FROM associates WHERE status = "Ativo"'),
    database.query('SELECT COUNT(*) AS total FROM association_applications WHERE status IN ("Pendente", "Em análise", "Correção solicitada")'),
    database.query('SELECT COUNT(*) AS total FROM associates WHERE status = "Suspenso"'),
    database.query('SELECT COUNT(*) AS total FROM member_payments WHERE status = "Pendente"'),
    database.query('SELECT COUNT(*) AS total FROM member_payments WHERE status IN ("Pago", "Confirmado")'),
    database.query(`SELECT
      COALESCE(SUM(CASE WHEN entry_type = 'receita' AND status = 'Confirmado' THEN amount ELSE 0 END), 0) AS revenue,
      COALESCE(SUM(CASE WHEN entry_type = 'despesa' AND status = 'Confirmado' THEN amount ELSE 0 END), 0) AS expenses
      FROM finance_entries`),
    database.query(`SELECT id, title, starts_at FROM admin_content_items WHERE content_type = 'evento' AND status = 'Publicado' AND starts_at >= NOW() ORDER BY starts_at ASC LIMIT 5`),
    database.query(`SELECT id, entry_type, description, amount, occurred_on, status FROM finance_entries ORDER BY occurred_on DESC, id DESC LIMIT 8`),
  ])
  const revenue = Number(finance[0]?.revenue || 0)
  const expenses = Number(finance[0]?.expenses || 0)
  send(res, 200, { metrics: { activeAssociates: Number(active[0]?.total || 0), pendingApplications: Number(pending[0]?.total || 0), suspendedAssociates: Number(suspended[0]?.total || 0), pendingPayments: Number(pendingPayments[0]?.total || 0), confirmedPayments: Number(confirmedPayments[0]?.total || 0), revenue, expenses, balance: revenue - expenses }, upcomingEvents: upcoming, recentFinance: recent })
}

async function listAdminAssociates(req, res) {
  const context = await requireAdmin(req, res, 'associates.read')
  if (!context) return
  const url = new URL(req.url, 'http://abrave.local')
  const search = String(url.searchParams.get('search') || '').trim()
  const status = String(url.searchParams.get('status') || '').trim()
  const page = Math.max(1, Number(url.searchParams.get('page') || 1))
  const limit = Math.min(50, Math.max(10, Number(url.searchParams.get('limit') || 20)))
  const values = []
  const filters = []
  if (search) { filters.push('(a.full_name LIKE ? OR a.registration_number LIKE ? OR a.cpf LIKE ? OR a.email LIKE ?)'); values.push(`%${search}%`, `%${search}%`, `%${normalizeCpf(search)}%`, `%${search}%`) }
  if (status) { filters.push('a.status = ?'); values.push(status) }
  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : ''
  const database = getPool()
  const [rows] = await database.query(`SELECT a.id, a.registration_number, a.full_name, a.cpf, a.email, a.phone, a.city, a.state, a.category, a.status, a.validity_date, a.created_at FROM associates a ${where} ORDER BY a.created_at DESC LIMIT ? OFFSET ?`, [...values, limit, (page - 1) * limit])
  const [count] = await database.query(`SELECT COUNT(*) AS total FROM associates a ${where}`, values)
  send(res, 200, { items: rows, pagination: { page, limit, total: Number(count[0]?.total || 0), pages: Math.ceil(Number(count[0]?.total || 0) / limit) } })
}

async function listAdminApplications(req, res) {
  const context = await requireAdmin(req, res, 'associates.read')
  if (!context) return
  return listApplications(req, res)
}

async function updateAdminApplicationStatus(req, res, id) {
  const context = await requireAdmin(req, res, 'associates.write')
  if (!context) return
  await updateApplicationStatus(req, res, id)
  await auditAdmin(context, 'application.status.update', 'association_application', id)
}

async function updateAdminAssociateStatus(req, res, id) {
  const context = await requireAdmin(req, res, 'associates.write')
  if (!context) return
  const body = await parseJson(req)
  const nextStatus = String(body.status || '')
  if (!['Ativo', 'Suspenso', 'Inativo'].includes(nextStatus)) return error(res, 422, 'Status de associado inválido.')
  const database = getPool()
  await database.query('UPDATE associates SET status = ? WHERE id = ?', [nextStatus, id])
  const [rows] = await database.query('SELECT * FROM associates WHERE id = ?', [id])
  if (!rows[0]) return error(res, 404, 'Associado não encontrado.')
  await auditAdmin(context, 'associate.status.update', 'associate', id, { status: nextStatus })
  send(res, 200, rows[0])
}

function financeFilters(url) {
  const year = Number(url.searchParams.get('year') || new Date().getFullYear())
  const values = [Number.isFinite(year) && year >= 2000 && year <= 2200 ? year : new Date().getFullYear()]
  const filters = ['fe.exercise_year = ?']
  const type = String(url.searchParams.get('entryType') || '').toLowerCase()
  const status = String(url.searchParams.get('status') || '').trim()
  const category = String(url.searchParams.get('category') || '').trim()
  const accountId = Number(url.searchParams.get('accountId') || 0)
  const from = String(url.searchParams.get('from') || '').trim()
  const to = String(url.searchParams.get('to') || '').trim()
  if (['receita', 'despesa'].includes(type)) { filters.push('fe.entry_type = ?'); values.push(type) }
  if (status) { filters.push('fe.status = ?'); values.push(status) }
  if (category) { filters.push('(fc.name = ? OR fe.category = ?)'); values.push(category, category) }
  if (accountId > 0) { filters.push('fe.account_id = ?'); values.push(accountId) }
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) { filters.push('fe.occurred_on >= ?'); values.push(from) }
  if (/^\d{4}-\d{2}-\d{2}$/.test(to)) { filters.push('fe.occurred_on <= ?'); values.push(to) }
  return { year: values[0], where: `WHERE ${filters.join(' AND ')}`, values }
}

async function listFinanceAccounts(req, res) {
  const context = await requireAdmin(req, res, 'finance.read')
  if (!context) return
  const database = getPool()
  const [rows] = await database.query('SELECT id, name, bank_name, account_number, account_type, opening_balance, opening_balance_date, exercise_year, active FROM finance_accounts ORDER BY active DESC, name')
  send(res, 200, { items: rows })
}

async function createFinanceAccount(req, res) {
  const context = await requireAdmin(req, res, 'finance.write')
  if (!context) return
  const body = await parseJson(req)
  const name = String(body.name || '').trim()
  const exerciseYear = Number(body.exerciseYear || new Date().getFullYear())
  const openingBalance = Number(body.openingBalance || 0)
  if (!name || !Number.isInteger(exerciseYear) || exerciseYear < 2000 || exerciseYear > 2200 || !Number.isFinite(openingBalance)) return error(res, 422, 'Informe nome, exercício e saldo inicial válidos.')
  const database = getPool()
  const [result] = await database.query(`INSERT INTO finance_accounts (name, bank_name, account_number, account_type, opening_balance, opening_balance_date, exercise_year, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [name, body.bankName || null, body.accountNumber || null, body.accountType || 'Conta corrente', openingBalance, body.openingBalanceDate || null, exerciseYear, context.user.id])
  await auditAdmin(context, 'finance.account.create', 'finance_account', result.insertId, { name, exerciseYear })
  send(res, 201, { id: result.insertId, message: 'Conta financeira criada.' })
}

async function listFinanceCategories(req, res) {
  const context = await requireAdmin(req, res, 'finance.read')
  if (!context) return
  const database = getPool()
  const [rows] = await database.query('SELECT id, name, entry_type, active FROM finance_categories WHERE active = TRUE ORDER BY entry_type, name')
  send(res, 200, { items: rows })
}

async function listFinanceApprovalRules(req, res) {
  const context = await requireAdmin(req, res, 'finance.read')
  if (!context) return
  const database = getPool()
  const [rows] = await database.query('SELECT id, name, entry_type, minimum_amount, required_approvals, approver_permission, active, created_at FROM finance_approval_rules ORDER BY minimum_amount, name')
  send(res, 200, { items: rows })
}

async function createFinanceApprovalRule(req, res) {
  const context = await requireAdmin(req, res, 'finance.write')
  if (!context) return
  const body = await parseJson(req)
  const name = String(body.name || '').trim()
  const entryType = String(body.entryType || 'despesa').toLowerCase()
  const minimumAmount = Number(body.minimumAmount)
  const requiredApprovals = Number(body.requiredApprovals || 1)
  if (!name || !['receita', 'despesa'].includes(entryType) || !Number.isFinite(minimumAmount) || minimumAmount < 0 || !Number.isInteger(requiredApprovals) || requiredApprovals < 1 || requiredApprovals > 5) return error(res, 422, 'Informe regra, tipo, valor mínimo e número de aprovações válidos.')
  const database = getPool()
  const [result] = await database.query(`INSERT INTO finance_approval_rules (name, entry_type, minimum_amount, required_approvals, approver_permission, active)
    VALUES (?, ?, ?, ?, ?, ?)`, [name, entryType, minimumAmount, requiredApprovals, body.approverPermission || 'finance.write', body.active !== false])
  await auditAdmin(context, 'finance.approval_rule.create', 'finance_approval_rule', result.insertId, { name, entryType, minimumAmount, requiredApprovals })
  send(res, 201, { id: result.insertId, message: 'Regra de aprovação criada.' })
}

async function financeSummary(req, res) {
  const context = await requireAdmin(req, res, 'finance.read')
  if (!context) return
  const url = new URL(req.url, 'http://abrave.local')
  const { year, where, values } = financeFilters(url)
  const database = getPool()
  const [[totals], [monthly], [byCategory], [accounts], [pendingPayments]] = await Promise.all([
    database.query(`SELECT
      COALESCE(SUM(CASE WHEN fe.entry_type = 'receita' AND fe.status = 'Confirmado' AND fe.approval_status = 'Aprovado' THEN fe.amount ELSE 0 END), 0) AS revenue,
      COALESCE(SUM(CASE WHEN fe.entry_type = 'despesa' AND fe.status = 'Confirmado' AND fe.approval_status = 'Aprovado' THEN fe.amount ELSE 0 END), 0) AS expenses,
      COALESCE(SUM(CASE WHEN fe.status IN ('Pendente', 'Previsto') OR fe.approval_status = 'Pendente' THEN fe.amount ELSE 0 END), 0) AS pending,
      COALESCE(SUM(CASE WHEN fe.entry_type = 'receita' AND fe.status = 'Cancelado' THEN fe.amount ELSE 0 END), 0) AS canceled_revenue,
      COALESCE(SUM(CASE WHEN fe.entry_type = 'despesa' AND fe.status = 'Cancelado' THEN fe.amount ELSE 0 END), 0) AS canceled_expenses
      FROM finance_entries fe LEFT JOIN finance_categories fc ON fc.id = fe.category_id ${where}`, values),
    database.query(`SELECT DATE_FORMAT(fe.occurred_on, '%Y-%m') AS month,
      COALESCE(SUM(CASE WHEN fe.entry_type = 'receita' AND fe.status = 'Confirmado' AND fe.approval_status = 'Aprovado' THEN fe.amount ELSE 0 END), 0) AS revenue,
      COALESCE(SUM(CASE WHEN fe.entry_type = 'despesa' AND fe.status = 'Confirmado' AND fe.approval_status = 'Aprovado' THEN fe.amount ELSE 0 END), 0) AS expenses
      FROM finance_entries fe LEFT JOIN finance_categories fc ON fc.id = fe.category_id ${where} GROUP BY DATE_FORMAT(fe.occurred_on, '%Y-%m') ORDER BY month`, values),
    database.query(`SELECT COALESCE(fc.name, fe.category) AS category, fe.entry_type,
      COALESCE(SUM(CASE WHEN fe.status = 'Confirmado' AND fe.approval_status = 'Aprovado' THEN fe.amount ELSE 0 END), 0) AS total
      FROM finance_entries fe LEFT JOIN finance_categories fc ON fc.id = fe.category_id ${where} GROUP BY COALESCE(fc.name, fe.category), fe.entry_type ORDER BY total DESC`, values),
    database.query('SELECT id, name, opening_balance, exercise_year FROM finance_accounts WHERE active = TRUE ORDER BY name'),
    database.query("SELECT COALESCE(SUM(amount), 0) AS total FROM member_payments WHERE status = 'Pendente'")
  ])
  const openingBalance = accounts.filter(item => Number(item.exercise_year) === year).reduce((sum, item) => sum + Number(item.opening_balance || 0), 0)
  const revenue = Number(totals[0]?.revenue || 0)
  const expenses = Number(totals[0]?.expenses || 0)
  send(res, 200, { year, totals: { revenue, expenses, balance: openingBalance + revenue - expenses, openingBalance, pending: Number(totals[0]?.pending || 0), receivables: Number(pendingPayments[0]?.total || 0), canceledRevenue: Number(totals[0]?.canceled_revenue || 0), canceledExpenses: Number(totals[0]?.canceled_expenses || 0) }, monthly, byCategory, accounts })
}

async function listAdminFinance(req, res) {
  const context = await requireAdmin(req, res, 'finance.read')
  if (!context) return
  const url = new URL(req.url, 'http://abrave.local')
  const page = Math.max(1, Number(url.searchParams.get('page') || 1))
  const limit = Math.min(50, Math.max(10, Number(url.searchParams.get('limit') || 20)))
  const { where, values } = financeFilters(url)
  const database = getPool()
  const [rows] = await database.query(`SELECT fe.id, fe.entry_type, COALESCE(fc.name, fe.category) AS category, fe.description, fe.amount, fe.occurred_on, fe.planned_date, fe.status, fe.approval_status, fe.payment_method, fe.payer_name, fe.beneficiary, fe.reference, fe.bank_reference, fe.reconciled_at, fe.canceled_at, fe.created_at, fa.name AS account_name
    FROM finance_entries fe LEFT JOIN finance_categories fc ON fc.id = fe.category_id LEFT JOIN finance_accounts fa ON fa.id = fe.account_id ${where} ORDER BY fe.occurred_on DESC, fe.id DESC LIMIT ? OFFSET ?`, [...values, limit, (page - 1) * limit])
  const [count] = await database.query(`SELECT COUNT(*) AS total FROM finance_entries fe LEFT JOIN finance_categories fc ON fc.id = fe.category_id ${where}`, values)
  send(res, 200, { items: rows, pagination: { page, limit, total: Number(count[0]?.total || 0) } })
}

async function createAdminFinance(req, res) {
  const context = await requireAdmin(req, res, 'finance.write')
  if (!context) return
  const body = await parseJson(req)
  const type = String(body.entryType || '').toLowerCase()
  const category = String(body.category || '').trim()
  const description = String(body.description || '').trim()
  const amount = Number(body.amount)
  const occurredOn = String(body.occurredOn || '').trim()
  if (!['receita', 'despesa'].includes(type) || !category || !description || !Number.isFinite(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(occurredOn)) return error(res, 422, 'Informe tipo, categoria, descrição, valor positivo e data válida.')
  const database = getPool()
  const exerciseYear = Number(body.exerciseYear || occurredOn.slice(0, 4))
  const [rules] = await database.query('SELECT id, minimum_amount, required_approvals FROM finance_approval_rules WHERE active = TRUE AND entry_type = ? AND minimum_amount <= ? ORDER BY minimum_amount DESC LIMIT 1', [type, amount])
  const requiresApproval = type === 'despesa' && rules[0]
  const status = requiresApproval ? 'Pendente' : (body.status || 'Confirmado')
  const approvalStatus = requiresApproval ? 'Pendente' : (status === 'Confirmado' ? 'Aprovado' : 'Não requerido')
  if (!['Previsto', 'Pendente', 'Confirmado', 'Cancelado'].includes(status)) return error(res, 422, 'Situação financeira inválida.')
  const [result] = await database.query(`INSERT INTO finance_entries (entry_type, category, description, amount, occurred_on, status, reference, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [type, category, description, amount, occurredOn, status, body.reference || null, context.user.id])
  await database.query(`UPDATE finance_entries SET account_id = ?, category_id = ?, exercise_year = ?, planned_date = ?, payer_associate_id = ?, payer_name = ?, beneficiary = ?, payment_method = ?, bank_reference = ?, approval_status = ?, approved_by = ?, approved_at = ? WHERE id = ?`, [body.accountId || null, body.categoryId || null, exerciseYear, body.plannedDate || null, body.payerAssociateId || null, body.payerName || null, body.beneficiary || null, body.paymentMethod || null, body.bankReference || null, approvalStatus, approvalStatus === 'Aprovado' ? context.user.id : null, approvalStatus === 'Aprovado' ? new Date() : null, result.insertId])
  await auditAdmin(context, 'finance.entry.create', 'finance_entry', result.insertId, { entryType: type, amount, status, approvalStatus })
  send(res, 201, { id: result.insertId, status, approvalStatus, message: requiresApproval ? 'Despesa registrada e enviada para aprovação.' : 'Lançamento financeiro registrado.' })
}

async function approveFinanceEntry(req, res, id) {
  const context = await requireAdmin(req, res, 'finance.write')
  if (!context) return
  const database = getPool()
  const [rows] = await database.query('SELECT id, status, approval_status FROM finance_entries WHERE id = ? LIMIT 1', [id])
  if (!rows[0]) return error(res, 404, 'Lançamento financeiro não encontrado.')
  if (rows[0].status === 'Cancelado') return error(res, 409, 'Lançamento cancelado não pode ser aprovado.')
  const body = await parseJson(req)
  await database.query(`UPDATE finance_entries SET status = 'Confirmado', approval_status = 'Aprovado', approved_by = ?, approved_at = NOW() WHERE id = ?`, [context.user.id, id])
  await database.query('INSERT INTO finance_entry_approvals (entry_id, user_id, decision, note) VALUES (?, ?, ?, ?)', [id, context.user.id, 'Aprovado', body.note || null])
  await auditAdmin(context, 'finance.entry.approve', 'finance_entry', id, { note: body.note || null })
  send(res, 200, { ok: true, message: 'Lançamento aprovado.' })
}

async function cancelFinanceEntry(req, res, id) {
  const context = await requireAdmin(req, res, 'finance.write')
  if (!context) return
  const body = await parseJson(req)
  const reason = String(body.reason || '').trim()
  if (!reason) return error(res, 422, 'Informe o motivo do cancelamento.')
  const database = getPool()
  const [rows] = await database.query('SELECT id, status FROM finance_entries WHERE id = ? LIMIT 1', [id])
  if (!rows[0]) return error(res, 404, 'Lançamento financeiro não encontrado.')
  if (rows[0].status === 'Cancelado') return error(res, 409, 'Lançamento já está cancelado.')
  await database.query(`UPDATE finance_entries SET status = 'Cancelado', canceled_by = ?, canceled_at = NOW(), cancellation_reason = ? WHERE id = ?`, [context.user.id, reason, id])
  await auditAdmin(context, 'finance.entry.cancel', 'finance_entry', id, { reason })
  send(res, 200, { ok: true, message: 'Lançamento cancelado logicamente.' })
}

async function reconcileFinanceEntry(req, res, id) {
  const context = await requireAdmin(req, res, 'finance.write')
  if (!context) return
  const body = await parseJson(req)
  const accountId = Number(body.accountId)
  const statementAmount = Number(body.statementAmount)
  const statementDate = String(body.statementDate || '').trim()
  if (!accountId || !Number.isFinite(statementAmount) || !/^\d{4}-\d{2}-\d{2}$/.test(statementDate)) return error(res, 422, 'Informe conta, valor conciliado e data do extrato.')
  const database = getPool()
  const [entries] = await database.query('SELECT id, amount, status FROM finance_entries WHERE id = ? LIMIT 1', [id])
  if (!entries[0]) return error(res, 404, 'Lançamento financeiro não encontrado.')
  if (entries[0].status !== 'Confirmado') return error(res, 409, 'Somente lançamentos confirmados podem ser conciliados.')
  if (Math.abs(Number(entries[0].amount) - statementAmount) > 0.005) return error(res, 422, 'O valor do extrato não confere com o lançamento.')
  try {
    await database.query(`INSERT INTO finance_reconciliations (entry_id, account_id, statement_date, statement_reference, statement_amount, note, reconciled_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)`, [id, accountId, statementDate, body.statementReference || null, statementAmount, body.note || null, context.user.id])
    await database.query('UPDATE finance_entries SET reconciled_at = NOW(), account_id = ? WHERE id = ?', [accountId, id])
  } catch (requestError) {
    if (requestError?.code === 'ER_DUP_ENTRY') return error(res, 409, 'Este lançamento já foi conciliado.')
    throw requestError
  }
  await auditAdmin(context, 'finance.entry.reconcile', 'finance_entry', id, { accountId, statementDate, statementAmount })
  send(res, 200, { ok: true, message: 'Lançamento conciliado.' })
}

async function uploadFinanceAttachment(req, res, id) {
  const context = await requireAdmin(req, res, 'finance.write')
  if (!context) return
  const database = getPool()
  const [entries] = await database.query('SELECT id FROM finance_entries WHERE id = ? LIMIT 1', [id])
  if (!entries[0]) return error(res, 404, 'Lançamento financeiro não encontrado.')
  const { files } = await parseMultipart(req)
  const file = files[0]
  if (!file) return error(res, 422, 'Envie um comprovante.')
  const key = await uploadPrivateFile(file, `finance/${id}`)
  await database.query('UPDATE finance_entries SET attachment_storage_key = ? WHERE id = ?', [key, id])
  await auditAdmin(context, 'finance.attachment.upload', 'finance_entry', id, { fileName: file.filename })
  send(res, 200, { ok: true, fileName: file.filename })
}

async function financeReport(req, res) {
  const context = await requireAdmin(req, res, 'finance.read')
  if (!context) return
  const url = new URL(req.url, 'http://abrave.local')
  const format = String(url.searchParams.get('format') || 'xlsx').toLowerCase()
  const { year, where, values } = financeFilters(url)
  const database = getPool()
  const [rows] = await database.query(`SELECT fe.entry_type AS tipo, COALESCE(fc.name, fe.category) AS categoria, fe.description AS descricao, fe.amount AS valor, fe.occurred_on AS data, fe.status AS situacao, fe.approval_status AS aprovacao, fe.payment_method AS forma_recebimento, fe.payer_name AS pagador, fe.beneficiary AS beneficiario, fe.reference AS referencia, fe.reconciled_at AS conciliado_em
    FROM finance_entries fe LEFT JOIN finance_categories fc ON fc.id = fe.category_id ${where} ORDER BY fe.occurred_on, fe.id`, values)
  const [totals] = await database.query(`SELECT COALESCE(SUM(CASE WHEN fe.entry_type = 'receita' AND fe.status = 'Confirmado' AND fe.approval_status = 'Aprovado' THEN fe.amount ELSE 0 END), 0) AS receitas,
    COALESCE(SUM(CASE WHEN fe.entry_type = 'despesa' AND fe.status = 'Confirmado' AND fe.approval_status = 'Aprovado' THEN fe.amount ELSE 0 END), 0) AS despesas FROM finance_entries fe LEFT JOIN finance_categories fc ON fc.id = fe.category_id ${where}`, values)
  await auditAdmin(context, 'finance.report.export', 'finance_report', year, { format, count: rows.length })
  const revenue = Number(totals[0]?.receitas || 0)
  const expenses = Number(totals[0]?.despesas || 0)
  const filename = `relatorio-financeiro-${year}`
  if (format === 'csv') {
    const escape = value => `"${String(value ?? '').replaceAll('"', '""')}"`
    const csv = ['Tipo,Categoria,Descrição,Valor,Data,Situação,Aprovação,Forma,Pagador,Beneficiário,Referência,Conciliado em', ...rows.map(row => Object.values(row).map(escape).join(','))].join('\n')
    return sendBinary(res, 200, `\ufeff${csv}`, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${filename}.csv"` })
  }
  if (format === 'pdf') {
    const document = new PDFDocument({ margin: 42, size: 'A4', layout: 'landscape' })
    const chunks = []
    document.on('data', chunk => chunks.push(chunk))
    const finished = new Promise((resolve, reject) => { document.on('end', resolve); document.on('error', reject) })
    document.fontSize(16).fillColor('#135B44').text(`ABRAVE — Relatório financeiro ${year}`)
    document.moveDown(0.5).fontSize(10).fillColor('#000000').text(`Receitas confirmadas: R$ ${revenue.toFixed(2)}    Despesas confirmadas: R$ ${expenses.toFixed(2)}    Saldo do período: R$ ${(revenue - expenses).toFixed(2)}`)
    document.moveDown().fontSize(8)
    rows.forEach(row => document.text(`${row.data || ''} | ${row.tipo} | ${row.categoria || ''} | ${row.descricao} | R$ ${Number(row.valor || 0).toFixed(2)} | ${row.situacao} | ${row.aprovacao}`))
    document.end()
    await finished
    return sendBinary(res, 200, Buffer.concat(chunks), { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${filename}.pdf"` })
  }
  const workbook = XLSX.utils.book_new()
  const summary = [['ABRAVE — Relatório financeiro', year], [], ['Indicador', 'Valor'], ['Receitas confirmadas', revenue], ['Despesas confirmadas', expenses], ['Saldo do período', revenue - expenses]]
  const worksheet = XLSX.utils.aoa_to_sheet(summary)
  const entriesSheet = XLSX.utils.json_to_sheet(rows)
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Resumo')
  XLSX.utils.book_append_sheet(workbook, entriesSheet, 'Movimentações')
  const workbookBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' })
  return sendBinary(res, 200, workbookBuffer, { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${filename}.xlsx"` })
}

async function listAdminContent(req, res) {
  const context = await requireAdmin(req, res, 'content.manage')
  if (!context) return
  const url = new URL(req.url, 'http://abrave.local')
  const type = String(url.searchParams.get('type') || '').trim()
  const database = getPool()
  const [rows] = await database.query(`SELECT id, content_type, title, body, category, image_url, video_url, location, event_status, registration_url, regulation_url, status, starts_at, scheduled_at, published_at, created_at FROM admin_content_items ${type ? 'WHERE content_type = ?' : ''} ORDER BY created_at DESC LIMIT 100`, type ? [type] : [])
  send(res, 200, { items: rows })
}

async function listPublicContent(req, res) {
  const url = new URL(req.url, 'http://abrave.local')
  const type = String(url.searchParams.get('type') || '').trim()
  const database = getPool()
  const values = type ? [type] : []
  const [rows] = await database.query(`SELECT id, content_type, title, body, category, image_url, video_url, location, event_status, registration_url, regulation_url, starts_at, published_at
    FROM admin_content_items WHERE status = 'Publicado' AND (scheduled_at IS NULL OR scheduled_at <= NOW()) ${type ? 'AND content_type = ?' : ''} ORDER BY COALESCE(starts_at, published_at) DESC LIMIT 100`, values)
  send(res, 200, { items: rows })
}

async function createAdminContent(req, res) {
  const context = await requireAdmin(req, res, 'content.manage')
  if (!context) return
  const body = await parseJson(req)
  const contentType = String(body.contentType || '').trim()
  const title = String(body.title || '').trim()
  if (!['noticia', 'evento', 'documento'].includes(contentType) || !title) return error(res, 422, 'Informe tipo e título válidos.')
  const database = getPool()
  const status = body.status || 'Rascunho'
  const publishedAt = status === 'Publicado' ? (body.publishedAt || new Date()) : null
  const [result] = await database.query(`INSERT INTO admin_content_items (content_type, title, body, category, image_url, video_url, location, event_status, registration_url, regulation_url, status, starts_at, scheduled_at, published_at, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [contentType, title, body.body || null, body.category || null, body.imageUrl || null, body.videoUrl || null, body.location || null, body.eventStatus || null, body.registrationUrl || null, body.regulationUrl || null, status, body.startsAt || null, body.scheduledAt || null, publishedAt, context.user.id])
  if (status === 'Publicado' && (contentType === 'noticia' || contentType === 'evento')) {
    await database.query(`INSERT INTO member_notices (title, body, audience, published_at)
      VALUES (?, ?, 'Todos', ?)`, [title, body.body || '', publishedAt])
    await notifyAudience(database, 'Todos', { type: contentType === 'evento' ? 'novo_evento' : 'nova_noticia', title, body: body.body || '', actionUrl: `/${contentType === 'evento' ? 'eventos' : 'noticias'}/${result.insertId}`, dedupeKey: `content:${result.insertId}` })
  }
  await auditAdmin(context, 'content.create', contentType, result.insertId, { title, status })
  send(res, 201, { id: result.insertId, message: 'Conteúdo criado.' })
}

async function updateAdminContent(req, res, id) {
  const context = await requireAdmin(req, res, 'content.manage')
  if (!context) return
  const body = await parseJson(req)
  const database = getPool()
  const status = body.status || 'Rascunho'
  const publishedAt = status === 'Publicado' ? (body.publishedAt || new Date()) : null
  const [result] = await database.query(`UPDATE admin_content_items SET title = ?, body = ?, category = ?, image_url = ?, video_url = ?, location = ?, event_status = ?, registration_url = ?, regulation_url = ?, status = ?, starts_at = ?, scheduled_at = ?, published_at = ? WHERE id = ?`, [String(body.title || '').trim(), body.body || null, body.category || null, body.imageUrl || null, body.videoUrl || null, body.location || null, body.eventStatus || null, body.registrationUrl || null, body.regulationUrl || null, status, body.startsAt || null, body.scheduledAt || null, publishedAt, id])
  if (!result.affectedRows) return error(res, 404, 'Conteúdo não encontrado.')
  await auditAdmin(context, 'content.update', 'content', id, { status })
  send(res, 200, { ok: true })
}

async function createAdminCommunication(req, res) {
  const context = await requireAdmin(req, res, 'content.manage')
  if (!context) return
  const body = await parseJson(req)
  const title = String(body.title || '').trim()
  const message = String(body.body || '').trim()
  let audience = String(body.audience || 'Todos').trim()
  if (audience === 'Categoria') audience = `Categoria:${String(body.category || '').trim()}`
  if (!title || !message || !['Todos', 'Inadimplentes', 'Diretoria'].includes(audience) && !audience.startsWith('Categoria:')) return error(res, 422, 'Informe título, corpo e audiência válidos.')
  const database = getPool()
  const [result] = await database.query(`INSERT INTO member_notices (title, body, audience, published_at) VALUES (?, ?, ?, NOW())`, [title, message, audience])
  await notifyAudience(database, audience, { type: 'novo_comunicado', title, body: message, actionUrl: '/area-do-associado', dedupeKey: `notice:${result.insertId}` })
  await auditAdmin(context, 'communication.create', 'member_notice', result.insertId, { audience, title })
  send(res, 201, { id: result.insertId, audience, message: 'Comunicado enviado e registrado no histórico.' })
}

async function listMemberNotifications(req, res) {
  const context = await requireMember(req, res)
  if (!context) return
  const database = getPool()
  const [items] = await database.query(`SELECT id, notification_type, title, body, action_url, read_at, created_at FROM member_notifications WHERE associate_id = ? ORDER BY created_at DESC LIMIT 100`, [context.member.id])
  send(res, 200, { items })
}

async function listAdminUsers(req, res) {
  const context = await requireAdmin(req, res, 'users.manage')
  if (!context) return
  const database = getPool()
  const [rows] = await database.query('SELECT aa.user_id, u.name, u.email, aa.role, aa.active, aa.created_at FROM admin_accounts aa INNER JOIN user u ON u.id = aa.user_id ORDER BY aa.created_at DESC')
  send(res, 200, { items: rows, roles: adminRoles })
}

async function updateAdminUser(req, res, userId) {
  const context = await requireAdmin(req, res, 'users.manage')
  if (!context) return
  const body = await parseJson(req)
  if (!adminRoles.includes(body.role)) return error(res, 422, 'Perfil administrativo inválido.')
  const database = getPool()
  await database.query('UPDATE admin_accounts SET role = ?, active = ? WHERE user_id = ?', [body.role, body.active === false ? 0 : 1, userId])
  await auditAdmin(context, 'admin.user.update', 'admin_account', userId, { role: body.role, active: body.active !== false })
  send(res, 200, { ok: true })
}

async function listAdminAudit(req, res) {
  const context = await requireAdmin(req, res, 'audit.read')
  if (!context) return
  const database = getPool()
  const [rows] = await database.query(`SELECT al.id, al.action, al.entity_type, al.entity_id, al.role, al.metadata, al.created_at, u.name, u.email
    FROM admin_audit_log al LEFT JOIN user u ON u.id = al.user_id ORDER BY al.created_at DESC LIMIT 100`)
  send(res, 200, { items: rows })
}


function pixAmount(value) {
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0 ? Number(amount.toFixed(2)) : null
}

async function getPixConfig(database = getPool()) {
  const [rows] = await database.query('SELECT * FROM pix_provider_config WHERE id = 1 LIMIT 1')
  return rows[0]
}

function pixModeAvailable(config) {
  return config?.mode === 'test' && config?.provider === 'simulator'
}

function pixDueDate(days) {
  const due = new Date(Date.now() + Math.max(1, Number(days || 7)) * 86400000)
  return due.toISOString().slice(0, 10)
}

function pixReference(prefix = 'PIX') {
  return `ABR${prefix}${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(5).toString('hex').toUpperCase()}`.slice(0, 96)
}

function publicPixCharge(row) {
  return {
    id: row.id,
    associateId: row.associate_id,
    applicationId: row.application_id,
    memberPaymentId: row.member_payment_id,
    kind: row.kind,
    reference: row.reference,
    txid: row.txid,
    provider: row.provider,
    mode: row.mode,
    amount: Number(row.amount),
    dueDate: row.due_date,
    status: row.status,
    pixPayload: row.pix_payload,
    qrCodeDataUrl: row.qr_code_data_url,
    paidAt: row.paid_at,
    receiptId: row.receipt_id || null,
    createdAt: row.created_at,
  }
}

async function createPixChargeRecord({ connection, associateId = null, applicationId = null, kind = 'anuidade', amount, createdBy = null }) {
  const config = await getPixConfig(connection)
  if (!config || !pixModeAvailable(config)) throw new Error('O adapter PIX real não está habilitado. Configure um provedor institucional e autorização antes de sair do modo de testes.')
  const normalizedAmount = pixAmount(amount)
  if (!normalizedAmount) throw new Error('Valor PIX inválido.')
  const dueDate = pixDueDate(config.due_days)
  const reference = pixReference(kind === 'filiacao' ? 'FIL' : 'ANU')
  const txid = `ABR${crypto.randomBytes(13).toString('hex').toUpperCase()}`
  const pixPayload = `PIX.TESTE.ABRAVE|txid=${txid}|valor=${normalizedAmount.toFixed(2)}|vencimento=${dueDate}|referencia=${reference}`
  const qrCodeDataUrl = await QRCode.toDataURL(pixPayload, { errorCorrectionLevel: 'M', margin: 1, width: 320 })
  const [result] = await connection.query(`INSERT INTO pix_charges
    (associate_id, application_id, kind, reference, txid, provider, mode, amount, due_date, pix_payload, qr_code_data_url, status, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendente', ?)`, [associateId, applicationId, kind, reference, txid, config.provider, config.mode, normalizedAmount, dueDate, pixPayload, qrCodeDataUrl, createdBy])
  const [rows] = await connection.query('SELECT * FROM pix_charges WHERE id = ?', [result.insertId])
  return publicPixCharge(rows[0])
}

async function createMemberPixCharge(req, res) {
  const context = await requireMember(req, res)
  if (!context) return
  const database = getPool()
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const config = await getPixConfig(connection)
    const kind = String((await parseJson(req)).kind || 'anuidade') === 'filiacao' ? 'filiacao' : 'anuidade'
    const amount = kind === 'filiacao' ? Number(config.membership_amount) : Number(config.annual_amount)
    const charge = await createPixChargeRecord({ connection, associateId: context.member.id, kind, amount })
    const [payment] = await connection.query(`INSERT INTO member_payments
      (associate_id, reference, description, amount, due_date, status, method, pix_charge_id)
      VALUES (?, ?, ?, ?, ?, 'Pendente', 'PIX', ?)`, [context.member.id, charge.reference, kind === 'filiacao' ? 'Filiação ABRAVE' : 'Anuidade ABRAVE', amount, charge.dueDate, charge.id])
    await connection.query('UPDATE pix_charges SET member_payment_id = ? WHERE id = ?', [payment.insertId, charge.id])
    await connection.commit()
    const [rows] = await database.query(`SELECT pc.*, pr.id AS receipt_id FROM pix_charges pc LEFT JOIN pix_receipts pr ON pr.charge_id = pc.id WHERE pc.id = ?`, [charge.id])
    send(res, 201, { charge: publicPixCharge(rows[0]), message: 'Cobrança PIX de teste criada.' })
  } catch (requestError) {
    await connection.rollback()
    throw requestError
  } finally { connection.release() }
}

async function createApplicationPixCharge(req, res, id) {
  const body = await parseJson(req)
  const cpf = normalizeCpf(body.cpf)
  const protocol = String(body.protocol || '').trim()
  const database = getPool()
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const [applications] = await connection.query('SELECT * FROM association_applications WHERE id = ? AND cpf = ? AND protocol = ? FOR UPDATE', [id, cpf, protocol])
    const application = applications[0]
    if (!application) { await connection.rollback(); return error(res, 404, 'Solicitação não encontrada para os dados informados.') }
    if (['Recusado', 'Ativo'].includes(application.status)) { await connection.rollback(); return error(res, 409, 'Esta solicitação não pode receber nova cobrança.') }
    const [existing] = await connection.query(`SELECT pc.*, pr.id AS receipt_id FROM pix_charges pc LEFT JOIN pix_receipts pr ON pr.charge_id = pc.id
      WHERE pc.application_id = ? AND pc.status IN ('Pendente', 'Pago') ORDER BY pc.id DESC LIMIT 1`, [id])
    if (existing[0]) { await connection.commit(); return send(res, 200, { charge: publicPixCharge(existing[0]), message: 'A cobrança PIX já estava disponível.' }) }
    const config = await getPixConfig(connection)
    const charge = await createPixChargeRecord({ connection, applicationId: id, kind: 'filiacao', amount: Number(config.membership_amount) })
    await connection.query('UPDATE association_applications SET status = ? WHERE id = ?', ['Aguardando pagamento', id])
    await connection.query('INSERT INTO association_status_events (application_id, from_status, to_status, note, actor_label) VALUES (?, ?, ?, ?, ?)', [id, application.status, 'Aguardando pagamento', 'Cobrança PIX de teste criada no portal.', 'Sistema PIX ABRAVE'])
    await connection.commit()
    send(res, 201, { charge, protocol, message: 'Cobrança PIX de teste criada.' })
  } catch (requestError) { await connection.rollback(); throw requestError } finally { connection.release() }
}

async function activateApplicationForPix(connection, charge) {
  if (!charge.application_id) return charge.associate_id
  const [applications] = await connection.query('SELECT * FROM association_applications WHERE id = ? FOR UPDATE', [charge.application_id])
  const application = applications[0]
  if (!application) throw new Error('A solicitação vinculada à cobrança não existe.')
  const [existing] = await connection.query('SELECT id FROM associates WHERE application_id = ? LIMIT 1', [application.id])
  let associateId = existing[0]?.id
  if (!associateId) {
    const registration = `ABR-${new Date().getFullYear()}-${String(application.id).padStart(5, '0')}`
    const [result] = await connection.query(`INSERT INTO associates
      (application_id, registration_number, full_name, cpf, photo_storage_key, email, phone, city, state, category, status, validity_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Ativo', DATE_ADD(CURDATE(), INTERVAL 1 YEAR))`, [application.id, registration, application.full_name, application.cpf, application.photo_storage_key, application.email, application.phone, application.city, application.state, application.category])
    associateId = result.insertId
  } else {
    await connection.query("UPDATE associates SET status = 'Ativo' WHERE id = ?", [associateId])
  }
  if (application.status !== 'Ativo') {
    await connection.query("UPDATE association_applications SET status = 'Ativo' WHERE id = ?", [application.id])
    await connection.query('INSERT INTO association_status_events (application_id, from_status, to_status, note, actor_label) VALUES (?, ?, ?, ?, ?)', [application.id, application.status, 'Ativo', 'Pagamento PIX confirmado pelo webhook.', 'Sistema PIX ABRAVE'])
  }
  return associateId
}

async function processPixPayment(event) {
  const database = getPool()
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const [charges] = await connection.query('SELECT * FROM pix_charges WHERE txid = ? FOR UPDATE', [String(event.txid || '').trim()])
    const charge = charges[0]
    if (!charge) throw Object.assign(new Error('Cobrança PIX não encontrada.'), { statusCode: 404, code: 'charge_not_found' })
    const amount = pixAmount(event.amount)
    if (amount === null || Math.abs(amount - Number(charge.amount)) > 0.005) throw Object.assign(new Error('O valor recebido não confere com a cobrança.'), { statusCode: 422, code: 'amount_mismatch' })
    if (charge.status === 'Pago') {
      await connection.commit()
      return { idempotent: true, chargeId: charge.id }
    }
    if (!['Pendente', 'Vencido'].includes(charge.status)) throw Object.assign(new Error('A cobrança não está disponível para confirmação.'), { statusCode: 409, code: 'invalid_charge_status' })
    const associateId = await activateApplicationForPix(connection, charge)
    let memberPaymentId = charge.member_payment_id
    if (!memberPaymentId && associateId) {
      const [payments] = await connection.query('SELECT id FROM member_payments WHERE pix_charge_id = ? LIMIT 1', [charge.id])
      if (payments[0]) memberPaymentId = payments[0].id
      else {
        const [payment] = await connection.query(`INSERT INTO member_payments
          (associate_id, reference, description, amount, due_date, paid_at, status, method, pix_charge_id)
          VALUES (?, ?, ?, ?, ?, NOW(), 'Pago', 'PIX', ?)`, [associateId, charge.reference, charge.kind === 'filiacao' ? 'Filiação ABRAVE' : 'Anuidade ABRAVE', charge.amount, charge.due_date, charge.id])
        memberPaymentId = payment.insertId
      }
    } else if (memberPaymentId) {
      await connection.query("UPDATE member_payments SET status = 'Pago', paid_at = NOW(), method = 'PIX' WHERE id = ?", [memberPaymentId])
    }
    const providerTransactionId = String(event.providerTransactionId || `SIM-${charge.txid}`)
    const endToEndId = String(event.endToEndId || `E2E-${charge.txid}`)
    const rawHash = crypto.createHash('sha256').update(JSON.stringify(event)).digest('hex')
    const [transaction] = await connection.query(`INSERT INTO pix_transactions
      (charge_id, provider_transaction_id, end_to_end_id, amount, status, paid_at, raw_event_hash)
      VALUES (?, ?, ?, ?, 'Confirmado', NOW(), ?)`, [charge.id, providerTransactionId, endToEndId, amount, rawHash])
    const categoryName = charge.kind === 'filiacao' ? 'Novas filiações' : 'Anuidades'
    await connection.query('INSERT IGNORE INTO finance_categories (name, entry_type) VALUES (?, "receita")', [categoryName])
    const [categories] = await connection.query('SELECT id FROM finance_categories WHERE name = ? AND entry_type = "receita" LIMIT 1', [categoryName])
    const [associateRows] = associateId ? await connection.query('SELECT full_name FROM associates WHERE id = ?', [associateId]) : [[]]
    const payerName = associateRows[0]?.full_name || null
    const [finance] = await connection.query(`INSERT INTO finance_entries
      (entry_type, category, description, amount, occurred_on, status, reference, created_by, category_id, exercise_year, payer_associate_id, payer_name, payment_method, bank_reference, approval_status, approved_at, pix_charge_id, pix_transaction_id)
      VALUES ('receita', ?, ?, ?, CURDATE(), 'Confirmado', ?, NULL, ?, YEAR(CURDATE()), ?, ?, 'PIX', ?, 'Aprovado', NOW(), ?, ?)`, [categoryName, charge.kind === 'filiacao' ? 'Filiação ABRAVE via PIX' : 'Anuidade ABRAVE via PIX', amount, charge.reference, categories[0]?.id || null, associateId || null, payerName, endToEndId, charge.id, transaction.insertId])
    const receiptNumber = `REC-${new Date().getFullYear()}-${String(charge.id).padStart(7, '0')}`
    const snapshot = { receiptNumber, chargeId: charge.id, reference: charge.reference, txid: charge.txid, amount, kind: charge.kind, associateId: associateId || null, payerName, paidAt: new Date().toISOString(), endToEndId }
    const [receipt] = await connection.query('INSERT INTO pix_receipts (charge_id, receipt_number, snapshot) VALUES (?, ?, ?)', [charge.id, receiptNumber, JSON.stringify(snapshot)])
    await connection.query(`UPDATE pix_charges SET associate_id = ?, member_payment_id = ?, status = 'Pago', paid_at = NOW(), error_code = NULL, error_message = NULL WHERE id = ?`, [associateId || null, memberPaymentId || null, charge.id])
    await connection.commit()
    if (associateId) await createNotification(database, { associateId, type: 'pagamento_confirmado', title: 'Pagamento PIX confirmado', body: `O pagamento de ${charge.kind === 'filiacao' ? 'filiação' : 'anuidade'} foi confirmado.`, actionUrl: '/associado/anuidades', dedupeKey: `pix-payment:${charge.id}` })
    return { idempotent: false, chargeId: charge.id, transactionId: transaction.insertId, financeEntryId: finance.insertId, receiptId: receipt.insertId, associateId }
  } catch (requestError) { await connection.rollback(); throw requestError } finally { connection.release() }
}

function pixWebhookAuthorized(req) {
  const configured = process.env.PIX_WEBHOOK_TOKEN
  if (configured) {
    const received = Buffer.from(String(req.headers['x-pix-webhook-token'] || ''))
    const expected = Buffer.from(String(configured))
    if (received.length !== expected.length) return false
    return crypto.timingSafeEqual(received, expected)
  }
  return String(req.headers['x-pix-test-token'] || '') === 'abrave-pix-test-only'
}

async function registerAndProcessPixWebhook(req, res, event, provider = 'simulator') {
  const database = getPool()
  const eventKey = String(event.eventId || event.id || '').trim()
  if (!eventKey || !event.txid) return error(res, 422, 'Evento PIX exige identificador e txid.')
  const [existing] = await database.query('SELECT id, status FROM pix_webhook_events WHERE provider = ? AND event_key = ? LIMIT 1', [provider, eventKey])
  if (existing[0]) return send(res, 200, { ok: true, duplicate: true, eventId: eventKey, status: existing[0].status })
  let eventId
  try {
    const [result] = await database.query(`INSERT INTO pix_webhook_events
      (provider, event_key, event_type, charge_txid, signature_valid, payload, status) VALUES (?, ?, ?, ?, TRUE, ?, 'Recebido')`, [provider, eventKey, event.eventType || 'pix.received', event.txid, JSON.stringify(event)])
    eventId = result.insertId
  } catch (requestError) {
    if (requestError?.code === 'ER_DUP_ENTRY') return send(res, 200, { ok: true, duplicate: true, eventId: eventKey })
    throw requestError
  }
  try {
    const result = await processPixPayment(event)
    await database.query("UPDATE pix_webhook_events SET status = 'Processado', processed_at = NOW() WHERE id = ?", [eventId])
    return send(res, 200, { ok: true, eventId: eventKey, ...result })
  } catch (requestError) {
    await database.query("UPDATE pix_webhook_events SET status = 'Falhou', error_message = ?, processed_at = NOW() WHERE id = ?", [requestError.message, eventId])
    await database.query('INSERT INTO pix_charge_failures (charge_id, stage, error_code, message, retryable) SELECT id, ?, ?, ?, TRUE FROM pix_charges WHERE txid = ? LIMIT 1', ['webhook.process', requestError.code || 'processing_error', requestError.message, event.txid])
    return error(res, requestError.statusCode || 422, requestError.message)
  }
}

async function receivePixWebhook(req, res) {
  if (!pixWebhookAuthorized(req)) return error(res, 401, 'Webhook PIX não autorizado.')
  const event = await parseJson(req)
  if (String(event.status || 'Confirmado') !== 'Confirmado') return send(res, 202, { ok: true, ignored: true, message: 'Evento recebido sem confirmação de pagamento.' })
  return registerAndProcessPixWebhook(req, res, event)
}

async function listMemberPixCharges(req, res) {
  const context = await requireMember(req, res)
  if (!context) return
  const database = getPool()
  const [rows] = await database.query(`SELECT pc.*, pr.id AS receipt_id FROM pix_charges pc LEFT JOIN pix_receipts pr ON pr.charge_id = pc.id
    WHERE pc.associate_id = ? ORDER BY pc.created_at DESC LIMIT 50`, [context.member.id])
  send(res, 200, { items: rows.map(publicPixCharge) })
}

async function getMemberPixCharge(req, res, id) {
  const context = await requireMember(req, res)
  if (!context) return
  const database = getPool()
  const [rows] = await database.query(`SELECT pc.*, pr.id AS receipt_id FROM pix_charges pc LEFT JOIN pix_receipts pr ON pr.charge_id = pc.id
    WHERE pc.id = ? AND pc.associate_id = ? LIMIT 1`, [id, context.member.id])
  if (!rows[0]) return error(res, 404, 'Cobrança PIX não encontrada.')
  send(res, 200, { charge: publicPixCharge(rows[0]) })
}

async function listAdminPixCharges(req, res) {
  const context = await requireAdmin(req, res, 'finance.read')
  if (!context) return
  const url = new URL(req.url, 'http://abrave.local')
  const status = String(url.searchParams.get('status') || '').trim()
  const associateId = Number(url.searchParams.get('associateId') || 0)
  const provider = String(url.searchParams.get('provider') || '').trim()
  const filters = []
  const values = []
  if (status) { filters.push('pc.status = ?'); values.push(status) }
  if (associateId) { filters.push('pc.associate_id = ?'); values.push(associateId) }
  if (provider) { filters.push('pc.provider = ?'); values.push(provider) }
  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : ''
  const database = getPool()
  const [rows] = await database.query(`SELECT pc.*, a.full_name, a.registration_number, pr.id AS receipt_id
    FROM pix_charges pc LEFT JOIN associates a ON a.id = pc.associate_id LEFT JOIN pix_receipts pr ON pr.charge_id = pc.id
    ${where} ORDER BY pc.created_at DESC LIMIT 200`, values)
  send(res, 200, { items: rows.map(row => ({ ...publicPixCharge(row), fullName: row.full_name, registrationNumber: row.registration_number })), config: await getPixConfig(database) })
}

async function getAdminPixConfig(req, res) {
  const context = await requireAdmin(req, res, 'finance.read')
  if (!context) return
  const config = await getPixConfig()
  send(res, 200, { config: { ...config, credentials_configured: Boolean(config.credentials_configured), production_authorized: Boolean(config.production_authorized), testMode: pixModeAvailable(config) } })
}

async function updateAdminPixConfig(req, res) {
  const context = await requireAdmin(req, res, 'finance.write')
  if (!context) return
  const body = await parseJson(req)
  const database = getPool()
  const current = await getPixConfig(database)
  const mode = String(body.mode || current.mode)
  const provider = String(body.provider || current.provider)
  if (!['test', 'real'].includes(mode)) return error(res, 422, 'Modo PIX inválido.')
  if (mode === 'real' && !(process.env.PIX_ALLOW_REAL === 'true' && process.env.PIX_PROVIDER_API_URL && process.env.PIX_PROVIDER_CLIENT_ID && process.env.PIX_PROVIDER_CLIENT_SECRET)) return error(res, 409, 'Produção não pode ser ativada: faltam autorização explícita e credenciais institucionais seguras.')
  const membershipAmount = pixAmount(body.membershipAmount ?? current.membership_amount)
  const annualAmount = pixAmount(body.annualAmount ?? current.annual_amount)
  const dueDays = Math.min(90, Math.max(1, Number(body.dueDays ?? current.due_days)))
  if (!membershipAmount || !annualAmount || !Number.isInteger(dueDays)) return error(res, 422, 'Valores e prazo PIX inválidos.')
  await database.query(`UPDATE pix_provider_config SET provider = ?, mode = ?, receiver_name = ?, receiver_key_hint = ?, membership_amount = ?, annual_amount = ?, due_days = ?, credentials_configured = ?, production_authorized = ?, credential_reference = ?, updated_by = ? WHERE id = 1`, [provider, mode, body.receiverName ?? current.receiver_name, body.receiverKeyHint ?? current.receiver_key_hint, membershipAmount, annualAmount, dueDays, Boolean(body.credentialsConfigured), mode === 'real', body.credentialReference ?? current.credential_reference, context.user.id])
  await auditAdmin(context, 'pix.config.update', 'pix_provider_config', 1, { provider, mode, membershipAmount, annualAmount, dueDays })
  send(res, 200, { ok: true, message: 'Configuração PIX atualizada.', config: await getPixConfig(database) })
}

async function simulatePixConfirmation(req, res, id) {
  const context = await requireAdmin(req, res, 'finance.write')
  if (!context) return
  const database = getPool()
  const [rows] = await database.query('SELECT * FROM pix_charges WHERE id = ? LIMIT 1', [id])
  if (!rows[0]) return error(res, 404, 'Cobrança PIX não encontrada.')
  if (!pixModeAvailable(await getPixConfig(database)) || rows[0].mode !== 'test') return error(res, 409, 'O simulador só pode confirmar cobranças em modo de testes.')
  const event = { eventId: `SIM-EVENT-${rows[0].txid}`, eventType: 'pix.received', txid: rows[0].txid, amount: Number(rows[0].amount), status: 'Confirmado', providerTransactionId: `SIM-TX-${rows[0].txid}`, endToEndId: `SIM-E2E-${rows[0].txid}` }
  const fakeRequest = { headers: { 'x-pix-test-token': 'abrave-pix-test-only' } }
  const response = { statusCode: 200, headers: {}, setHeader(key, value) { this.headers[key] = value }, end(value) { this.body = value } }
  await registerAndProcessPixWebhook(fakeRequest, response, event)
  const payload = JSON.parse(response.body)
  if (response.statusCode >= 400) return error(res, response.statusCode, payload.error)
  await auditAdmin(context, 'pix.charge.simulate_confirm', 'pix_charge', id, payload)
  send(res, 200, { ...payload, message: 'Confirmação PIX de teste processada.' })
}

async function reconcilePixCharge(req, res, id) {
  const context = await requireAdmin(req, res, 'finance.write')
  if (!context) return
  const body = await parseJson(req)
  const amount = pixAmount(body.confirmedAmount)
  if (!amount) return error(res, 422, 'Informe o valor conferido.')
  const database = getPool()
  const [charges] = await database.query('SELECT id, amount, status FROM pix_charges WHERE id = ? LIMIT 1', [id])
  if (!charges[0]) return error(res, 404, 'Cobrança PIX não encontrada.')
  if (charges[0].status !== 'Pago' || Math.abs(Number(charges[0].amount) - amount) > 0.005) return error(res, 422, 'A cobrança não está paga ou o valor não confere.')
  try { await database.query('INSERT INTO pix_conferences (charge_id, note, statement_reference, confirmed_amount, confirmed_by) VALUES (?, ?, ?, ?, ?)', [id, body.note || null, body.statementReference || null, amount, context.user.id]) }
  catch (requestError) { if (requestError?.code === 'ER_DUP_ENTRY') return error(res, 409, 'Esta cobrança já foi conferida.'); throw requestError }
  await database.query('UPDATE pix_charges SET reconciled_by = ?, reconciled_at = NOW(), reconciliation_note = ? WHERE id = ?', [context.user.id, body.note || null, id])
  await auditAdmin(context, 'pix.charge.reconcile', 'pix_charge', id, { amount, statementReference: body.statementReference || null })
  send(res, 200, { ok: true, message: 'Cobrança PIX conferida.' })
}

async function refundPixCharge(req, res, id) {
  const context = await requireAdmin(req, res, 'finance.write')
  if (!context) return
  const body = await parseJson(req)
  const database = getPool()
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const [charges] = await connection.query('SELECT * FROM pix_charges WHERE id = ? FOR UPDATE', [id])
    const charge = charges[0]
    if (!charge) { await connection.rollback(); return error(res, 404, 'Cobrança PIX não encontrada.') }
    if (charge.status !== 'Pago') { await connection.rollback(); return error(res, 409, 'Somente cobranças pagas podem ser devolvidas.') }
    const amount = pixAmount(body.amount ?? charge.amount)
    const reason = String(body.reason || '').trim()
    if (!amount || amount > Number(charge.amount) || !reason) { await connection.rollback(); return error(res, 422, 'Informe valor válido e motivo do estorno.') }
    const [transactions] = await connection.query('SELECT id, end_to_end_id FROM pix_transactions WHERE charge_id = ? LIMIT 1', [id])
    const [refund] = await connection.query(`INSERT INTO pix_refunds (charge_id, transaction_id, amount, refund_type, status, reason, provider_reference, requested_by, processed_at)
      VALUES (?, ?, ?, ?, 'Confirmado', ?, ?, ?, NOW())`, [id, transactions[0]?.id || null, amount, body.refundType === 'estorno' ? 'estorno' : 'devolucao', reason, `SIM-REFUND-${charge.txid}`, context.user.id])
    await connection.query("UPDATE pix_charges SET status = 'Estornado' WHERE id = ?", [id])
    await connection.query('INSERT IGNORE INTO finance_categories (name, entry_type) VALUES ("Estornos PIX", "despesa")')
    const [categories] = await connection.query('SELECT id FROM finance_categories WHERE name = "Estornos PIX" AND entry_type = "despesa" LIMIT 1')
    const [finance] = await connection.query(`INSERT INTO finance_entries
      (entry_type, category, description, amount, occurred_on, status, reference, created_by, category_id, exercise_year, payer_associate_id, payment_method, bank_reference, approval_status)
      VALUES ('despesa', 'Estornos PIX', 'Devolução de cobrança PIX', ?, CURDATE(), 'Confirmado', ?, ?, ?, YEAR(CURDATE()), ?, 'PIX', ?, 'Aprovado')`, [amount, `REF-${charge.reference}`, context.user.id, categories[0]?.id || null, charge.associate_id || null, `REFUND-${charge.txid}`])
    await connection.query('UPDATE finance_entries SET pix_refund_id = ? WHERE id = ?', [refund.insertId, finance.insertId])
    await connection.commit()
    await auditAdmin(context, 'pix.charge.refund', 'pix_charge', id, { amount, reason, refundId: refund.insertId })
    send(res, 200, { ok: true, refundId: refund.insertId, financeEntryId: finance.insertId, message: 'Devolução/estorno registrado sem apagar o histórico.' })
  } catch (requestError) { await connection.rollback(); throw requestError } finally { connection.release() }
}

async function downloadPixReceipt(req, res, id) {
  const database = getPool()
  const [rows] = await database.query(`SELECT pr.id, pr.receipt_number, pr.snapshot, pc.associate_id FROM pix_receipts pr INNER JOIN pix_charges pc ON pc.id = pr.charge_id WHERE pr.id = ? LIMIT 1`, [id])
  if (!rows[0]) return error(res, 404, 'Recibo PIX não encontrado.')
  const admin = await currentAdmin(req)
  if (!admin) {
    const member = await currentMember(req)
    if (!member || Number(member.member.id) !== Number(rows[0].associate_id)) return error(res, 403, 'Você não tem permissão para consultar este recibo.')
  }
  const snapshot = typeof rows[0].snapshot === 'string' ? JSON.parse(rows[0].snapshot) : rows[0].snapshot
  const document = new PDFDocument({ margin: 48, size: 'A4' })
  const chunks = []
  document.on('data', chunk => chunks.push(chunk))
  const finished = new Promise((resolve, reject) => { document.on('end', resolve); document.on('error', reject) })
  document.fillColor('#135B44').fontSize(18).text('ABRAVE — Recibo de pagamento PIX')
  document.moveDown().fillColor('#111111').fontSize(11)
  document.text(`Recibo: ${rows[0].receipt_number}`)
  document.text(`Referência: ${snapshot.reference}`)
  document.text(`TXID: ${snapshot.txid}`)
  document.text(`Tipo: ${snapshot.kind === 'filiacao' ? 'Filiação' : 'Anuidade'}`)
  document.text(`Pagador: ${snapshot.payerName || 'Associado ABRAVE'}`)
  document.text(`Valor: R$ ${Number(snapshot.amount).toFixed(2).replace('.', ',')}`)
  document.text(`Identificador da transação: ${snapshot.endToEndId}`)
  document.text('Status: confirmado pelo webhook do provedor em ambiente de testes')
  document.end()
  await finished
  sendBinary(res, 200, Buffer.concat(chunks), { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${rows[0].receipt_number}.pdf"` })
}

function transparencyPeriodValues(year, month) {
  const normalizedYear = Number(year)
  const normalizedMonth = Number(month)
  if (!Number.isInteger(normalizedYear) || normalizedYear < 2020 || normalizedYear > 2100 || !Number.isInteger(normalizedMonth) || normalizedMonth < 1 || normalizedMonth > 12) return null
  const start = `${normalizedYear}-${String(normalizedMonth).padStart(2, '0')}-01`
  const endDate = new Date(Date.UTC(normalizedYear, normalizedMonth, 0))
  const end = `${normalizedYear}-${String(normalizedMonth).padStart(2, '0')}-${String(endDate.getUTCDate()).padStart(2, '0')}`
  return { year: normalizedYear, month: normalizedMonth, start, end }
}

function transparencySnapshotValue(value) {
  return Number(Number(value || 0).toFixed(2))
}

async function buildTransparencySnapshot(database, period) {
  const [totals] = await database.query(`SELECT
      COALESCE(SUM(CASE WHEN entry_type = 'receita' THEN amount ELSE 0 END), 0) AS revenue,
      COALESCE(SUM(CASE WHEN entry_type = 'despesa' THEN amount ELSE 0 END), 0) AS expenses,
      COUNT(*) AS entries
    FROM finance_entries
    WHERE occurred_on BETWEEN ? AND ? AND status = 'Confirmado' AND approval_status = 'Aprovado'`, [period.start, period.end])
  const [categories] = await database.query(`SELECT entry_type AS entryType, category, SUM(amount) AS amount, COUNT(*) AS entries
    FROM finance_entries
    WHERE occurred_on BETWEEN ? AND ? AND status = 'Confirmado' AND approval_status = 'Aprovado'
    GROUP BY entry_type, category ORDER BY entry_type, amount DESC`, [period.start, period.end])
  const revenue = transparencySnapshotValue(totals[0]?.revenue)
  const expenses = transparencySnapshotValue(totals[0]?.expenses)
  return { year: period.year, month: period.month, periodStart: period.start, periodEnd: period.end, revenue, expenses, balance: transparencySnapshotValue(revenue - expenses), entries: Number(totals[0]?.entries || 0), categories: categories.map(row => ({ entryType: row.entryType, category: row.category, amount: transparencySnapshotValue(row.amount), entries: Number(row.entries || 0) })) }
}

function parseTransparencySnapshot(value) {
  if (!value) return null
  if (typeof value === 'object') return value
  try { return JSON.parse(value) } catch { return null }
}

function publicTransparencyPeriod(row) {
  const snapshot = parseTransparencySnapshot(row.snapshot) || {}
  return { id: row.id, year: Number(row.period_year), month: Number(row.period_month), status: row.status, periodStart: row.period_start, periodEnd: row.period_end, publishedAt: row.published_at, revenue: transparencySnapshotValue(snapshot.revenue), expenses: transparencySnapshotValue(snapshot.expenses), balance: transparencySnapshotValue(snapshot.balance), entries: Number(snapshot.entries || 0), categories: Array.isArray(snapshot.categories) ? snapshot.categories : [] }
}

async function listPublicTransparency(req, res) {
  const url = new URL(req.url, 'http://abrave.local')
  const year = url.searchParams.get('year')
  const month = url.searchParams.get('month')
  const filters = ['tp.status = \'Publicado\'']
  const values = []
  if (year) { filters.push('tp.period_year = ?'); values.push(Number(year)) }
  if (month) { filters.push('tp.period_month = ?'); values.push(Number(month)) }
  const database = getPool()
  const [periodRows] = await database.query(`SELECT tp.* FROM transparency_periods tp WHERE ${filters.join(' AND ')} ORDER BY tp.period_year DESC, tp.period_month DESC`, values)
  const [documents] = await database.query(`SELECT id, period_id, title, document_type, published_at FROM transparency_documents WHERE status = 'Publicado' ORDER BY published_at DESC`)
  const [institutional] = await database.query(`SELECT id, title, content_type AS document_type, published_at FROM admin_content_items WHERE content_type = 'documento' AND status = 'Publicado' ORDER BY published_at DESC`)
  send(res, 200, { periods: periodRows.map(publicTransparencyPeriod), documents: [...documents, ...institutional].map(item => ({ id: item.id, periodId: item.period_id || null, title: item.title, documentType: item.document_type, publishedAt: item.published_at })) })
}

async function downloadPublicTransparencyReport(req, res, id) {
  const database = getPool()
  const [rows] = await database.query(`SELECT * FROM transparency_periods WHERE id = ? AND status = 'Publicado' LIMIT 1`, [id])
  if (!rows[0]) return error(res, 404, 'Demonstrativo público não encontrado.')
  const period = publicTransparencyPeriod(rows[0])
  const document = new PDFDocument({ margin: 48, size: 'A4' })
  const chunks = []
  document.on('data', chunk => chunks.push(chunk))
  const finished = new Promise((resolve, reject) => { document.on('end', resolve); document.on('error', reject) })
  document.fillColor('#135B44').fontSize(18).text('ABRAVE — Demonstrativo público de transparência')
  document.moveDown().fillColor('#111111').fontSize(11).text(`Competência: ${String(period.month).padStart(2, '0')}/${period.year}`)
  document.text(`Período: ${period.periodStart} a ${period.periodEnd}`)
  document.text(`Publicado em: ${period.publishedAt ? new Date(period.publishedAt).toLocaleDateString('pt-BR') : '—'}`)
  document.moveDown().fontSize(13).text(`Receitas confirmadas: R$ ${period.revenue.toFixed(2).replace('.', ',')}`)
  document.text(`Despesas confirmadas: R$ ${period.expenses.toFixed(2).replace('.', ',')}`)
  document.text(`Saldo consolidado: R$ ${period.balance.toFixed(2).replace('.', ',')}`)
  document.moveDown().fontSize(12).text('Movimentações por categoria')
  period.categories.forEach(item => document.fontSize(10).text(`${item.entryType === 'receita' ? 'Receita' : 'Despesa'} · ${item.category} · R$ ${Number(item.amount).toFixed(2).replace('.', ',')}`))
  document.moveDown().fontSize(8).fillColor('#555555').text('Relatório consolidado. Não contém CPF, dados bancários, senhas ou informações pessoais de pagadores.')
  document.end()
  await finished
  sendBinary(res, 200, Buffer.concat(chunks), { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="abrave-transparencia-${period.year}-${String(period.month).padStart(2, '0')}.pdf"` })
}

async function listAdminTransparency(req, res) {
  const context = await requireAdmin(req, res, 'finance.read')
  if (!context) return
  const database = getPool()
  const [rows] = await database.query('SELECT * FROM transparency_periods ORDER BY period_year DESC, period_month DESC')
  send(res, 200, { items: rows.map(publicTransparencyPeriod), raw: rows.map(row => ({ id: row.id, status: row.status, closedAt: row.closed_at, reviewedAt: row.reviewed_at, approvedAt: row.approved_at, publishedAt: row.published_at })) })
}

async function closeTransparencyPeriod(req, res) {
  const context = await requireAdmin(req, res, 'finance.write')
  if (!context) return
  const body = await parseJson(req)
  const period = transparencyPeriodValues(body.year, body.month)
  if (!period) return error(res, 422, 'Informe ano e mês válidos.')
  const database = getPool()
  const snapshot = await buildTransparencySnapshot(database, period)
  const [existing] = await database.query('SELECT id, status FROM transparency_periods WHERE period_year = ? AND period_month = ? LIMIT 1', [period.year, period.month])
  if (existing[0]?.status === 'Publicado') return error(res, 409, 'Período já publicado não pode ser reaberto sem procedimento administrativo.')
  let id = existing[0]?.id
  if (id) await database.query(`UPDATE transparency_periods SET status = 'Fechado', period_start = ?, period_end = ?, snapshot = ?, closed_by = ?, closed_at = NOW(), reviewed_by = NULL, reviewed_at = NULL, approved_by = NULL, approved_at = NULL, published_at = NULL WHERE id = ?`, [period.start, period.end, JSON.stringify(snapshot), context.user.id, id])
  else { const [result] = await database.query(`INSERT INTO transparency_periods (period_year, period_month, status, period_start, period_end, snapshot, closed_by, closed_at) VALUES (?, ?, 'Fechado', ?, ?, ?, ?, NOW())`, [period.year, period.month, period.start, period.end, JSON.stringify(snapshot), context.user.id]); id = result.insertId }
  await auditAdmin(context, 'transparency.period.close', 'transparency_period', id, snapshot)
  send(res, 200, { id, period: publicTransparencyPeriod({ id, period_year: period.year, period_month: period.month, status: 'Fechado', period_start: period.start, period_end: period.end, snapshot: JSON.stringify(snapshot) }), message: 'Período fechado com snapshot financeiro.' })
}

async function transitionTransparencyPeriod(req, res, id, target) {
  const permission = target === 'Publicado' ? 'finance.write' : 'finance.write'
  const context = await requireAdmin(req, res, permission)
  if (!context) return
  const database = getPool()
  const [rows] = await database.query('SELECT * FROM transparency_periods WHERE id = ? LIMIT 1', [id])
  const row = rows[0]
  if (!row) return error(res, 404, 'Período de transparência não encontrado.')
  const allowed = { 'Em revisão': ['Fechado'], Aprovado: ['Em revisão'], Publicado: ['Aprovado'] }
  if (!allowed[target].includes(row.status)) return error(res, 409, `O período precisa estar em ${allowed[target].join(' ou ')} para avançar.`)
  const actorField = target === 'Em revisão' ? 'reviewed_by' : target === 'Aprovado' ? 'approved_by' : null
  const timeField = target === 'Em revisão' ? 'reviewed_at' : target === 'Aprovado' ? 'approved_at' : 'published_at'
  if (target === 'Publicado') {
    await database.query(`UPDATE transparency_periods SET status = ?, published_at = NOW() WHERE id = ?`, [target, id])
    const [documents] = await database.query('SELECT id FROM transparency_documents WHERE period_id = ? LIMIT 1', [id])
    if (documents[0]) await database.query(`UPDATE transparency_documents SET status = 'Publicado', approved_by = ?, approved_at = COALESCE(approved_at, ?), published_at = NOW() WHERE id = ?`, [row.approved_by || context.user.id, row.approved_at || new Date(), documents[0].id])
    else await database.query(`INSERT INTO transparency_documents (period_id, title, document_type, status, approved_by, approved_at, published_at, created_by) VALUES (?, ?, 'Prestação de contas mensal', 'Publicado', ?, ?, NOW(), ?)`, [id, `Demonstrativo financeiro ${String(row.period_month).padStart(2, '0')}/${row.period_year}`, row.approved_by || context.user.id, row.approved_at || new Date(), context.user.id])
  } else await database.query(`UPDATE transparency_periods SET status = ?, ${actorField} = ?, ${timeField} = NOW() WHERE id = ?`, [target, context.user.id, id])
  await auditAdmin(context, `transparency.period.${target === 'Em revisão' ? 'review' : target === 'Aprovado' ? 'approve' : 'publish'}`, 'transparency_period', id, { status: target })
  send(res, 200, { ok: true, message: `Período ${target.toLowerCase()} com sucesso.` })
}

export function createAssociationApi() {
  return async (req, res, next) => {
    if (!req.url.startsWith('/')) return next()
    try {
      await ensureSchema()
      const path = new URL(req.url, 'http://abrave.local').pathname
      if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method) && path !== '/webhooks/pix' && !mutationOriginAllowed(req)) return error(res, 403, 'Origem da requisição não autorizada.')
      if (req.method === 'GET' && path === '/health') return send(res, 200, { ok: true, module: 'associados' })
      if (req.method === 'GET' && path === '/transparency') return await listPublicTransparency(req, res)
      const publicTransparencyReportMatch = path.match(/^\/transparency\/reports\/(\d+)\.pdf$/)
      if (publicTransparencyReportMatch && req.method === 'GET') return await downloadPublicTransparencyReport(req, res, publicTransparencyReportMatch[1])
      if (req.method === 'POST' && path === '/webhooks/pix') return await receivePixWebhook(req, res)
      if (req.method === 'POST' && path === '/member/account') return await createMemberAccount(req, res)
      if (req.method === 'GET' && path === '/member/me') return await getMemberDashboard(req, res)
      if (req.method === 'GET' && path === '/member/notifications') return await listMemberNotifications(req, res)
      const memberNotificationMatch = path.match(/^\/member\/notifications\/(\d+)\/read$/)
      if (memberNotificationMatch && req.method === 'PATCH') return await markMemberNotificationRead(req, res, memberNotificationMatch[1])
      if (req.method === 'GET' && path === '/member/pix/charges') return await listMemberPixCharges(req, res)
      if (req.method === 'POST' && path === '/member/pix/charges') return await createMemberPixCharge(req, res)
      const memberPixChargeMatch = path.match(/^\/member\/pix\/charges\/(\d+)$/)
      if (memberPixChargeMatch && req.method === 'GET') return await getMemberPixCharge(req, res, memberPixChargeMatch[1])
      if (req.method === 'PATCH' && path === '/member/profile') return await updateMemberProfile(req, res)
      if (req.method === 'GET' && path === '/member/card') return await getMemberCard(req, res)
      if (req.method === 'GET' && path === '/member/documents') return await listMemberDocuments(req, res)
      if (req.method === 'GET' && path === '/member/requests') return await listMemberRequests(req, res)
      if (req.method === 'POST' && path === '/member/requests') return await createMemberRequest(req, res)
      if (req.method === 'GET' && path === '/admin/me') return await getAdminMe(req, res)
      if (req.method === 'GET' && path === '/admin/dashboard') return await getAdminDashboard(req, res)
      if (req.method === 'GET' && path === '/admin/associates') return await listAdminAssociates(req, res)
      if (req.method === 'GET' && path === '/admin/applications') return await listAdminApplications(req, res)
      const adminApplicationStatusMatch = path.match(/^\/admin\/applications\/(\d+)\/status$/)
      if (adminApplicationStatusMatch && req.method === 'PATCH') return await updateAdminApplicationStatus(req, res, adminApplicationStatusMatch[1])
      const adminAssociateStatusMatch = path.match(/^\/admin\/associates\/(\d+)\/status$/)
      if (adminAssociateStatusMatch && req.method === 'PATCH') return await updateAdminAssociateStatus(req, res, adminAssociateStatusMatch[1])
      if (req.method === 'GET' && path === '/admin/finance/accounts') return await listFinanceAccounts(req, res)
      if (req.method === 'POST' && path === '/admin/finance/accounts') return await createFinanceAccount(req, res)
      if (req.method === 'GET' && path === '/admin/finance/categories') return await listFinanceCategories(req, res)
      if (req.method === 'GET' && path === '/admin/finance/approval-rules') return await listFinanceApprovalRules(req, res)
      if (req.method === 'POST' && path === '/admin/finance/approval-rules') return await createFinanceApprovalRule(req, res)
      if (req.method === 'GET' && path === '/admin/finance/summary') return await financeSummary(req, res)
      if (req.method === 'GET' && path === '/admin/finance/report') return await financeReport(req, res)
      if (req.method === 'GET' && path === '/admin/finance') return await listAdminFinance(req, res)
      if (req.method === 'POST' && path === '/admin/finance') return await createAdminFinance(req, res)
      if (req.method === 'GET' && path === '/admin/transparency/periods') return await listAdminTransparency(req, res)
      if (req.method === 'POST' && path === '/admin/transparency/periods/close') return await closeTransparencyPeriod(req, res)
      const transparencyReviewMatch = path.match(/^\/admin\/transparency\/periods\/(\d+)\/review$/)
      if (transparencyReviewMatch && req.method === 'POST') return await transitionTransparencyPeriod(req, res, transparencyReviewMatch[1], 'Em revisão')
      const transparencyApproveMatch = path.match(/^\/admin\/transparency\/periods\/(\d+)\/approve$/)
      if (transparencyApproveMatch && req.method === 'POST') return await transitionTransparencyPeriod(req, res, transparencyApproveMatch[1], 'Aprovado')
      const transparencyPublishMatch = path.match(/^\/admin\/transparency\/periods\/(\d+)\/publish$/)
      if (transparencyPublishMatch && req.method === 'POST') return await transitionTransparencyPeriod(req, res, transparencyPublishMatch[1], 'Publicado')
      if (req.method === 'GET' && path === '/admin/pix/config') return await getAdminPixConfig(req, res)
      if (req.method === 'PATCH' && path === '/admin/pix/config') return await updateAdminPixConfig(req, res)
      if (req.method === 'GET' && path === '/admin/pix/charges') return await listAdminPixCharges(req, res)
      const adminPixSimulateMatch = path.match(/^\/admin\/pix\/charges\/(\d+)\/simulate-confirm$/)
      if (adminPixSimulateMatch && req.method === 'POST') return await simulatePixConfirmation(req, res, adminPixSimulateMatch[1])
      const adminPixReconcileMatch = path.match(/^\/admin\/pix\/charges\/(\d+)\/reconcile$/)
      if (adminPixReconcileMatch && req.method === 'POST') return await reconcilePixCharge(req, res, adminPixReconcileMatch[1])
      const adminPixRefundMatch = path.match(/^\/admin\/pix\/charges\/(\d+)\/refund$/)
      if (adminPixRefundMatch && req.method === 'POST') return await refundPixCharge(req, res, adminPixRefundMatch[1])
      const financeApproveMatch = path.match(/^\/admin\/finance\/(\d+)\/approve$/)
      if (financeApproveMatch && req.method === 'PATCH') return await approveFinanceEntry(req, res, financeApproveMatch[1])
      const financeCancelMatch = path.match(/^\/admin\/finance\/(\d+)\/cancel$/)
      if (financeCancelMatch && req.method === 'PATCH') return await cancelFinanceEntry(req, res, financeCancelMatch[1])
      const financeReconcileMatch = path.match(/^\/admin\/finance\/(\d+)\/reconcile$/)
      if (financeReconcileMatch && req.method === 'POST') return await reconcileFinanceEntry(req, res, financeReconcileMatch[1])
      const financeAttachmentMatch = path.match(/^\/admin\/finance\/(\d+)\/attachment$/)
      if (financeAttachmentMatch && req.method === 'POST') return await uploadFinanceAttachment(req, res, financeAttachmentMatch[1])
      if (req.method === 'GET' && path === '/admin/content') return await listAdminContent(req, res)
      if (req.method === 'POST' && path === '/admin/content') return await createAdminContent(req, res)
      const adminContentMatch = path.match(/^\/admin\/content\/(\d+)$/)
      if (adminContentMatch && req.method === 'PATCH') return await updateAdminContent(req, res, adminContentMatch[1])
      if (req.method === 'POST' && path === '/admin/communications') return await createAdminCommunication(req, res)
      if (req.method === 'GET' && path === '/content/public') return await listPublicContent(req, res)
      if (req.method === 'GET' && path === '/admin/users') return await listAdminUsers(req, res)
      const adminUserMatch = path.match(/^\/admin\/users\/([a-zA-Z0-9-]+)$/)
      if (adminUserMatch && req.method === 'PATCH') return await updateAdminUser(req, res, adminUserMatch[1])
      if (req.method === 'GET' && path === '/admin/audit') return await listAdminAudit(req, res)
      if (req.method === 'POST' && path === '/association-applications') return await createApplication(req, res)
      const applicationPixChargeMatch = path.match(/^\/association-applications\/(\d+)\/pix-charge$/)
      if (applicationPixChargeMatch && req.method === 'POST') return await createApplicationPixCharge(req, res, applicationPixChargeMatch[1])
      if (req.method === 'GET' && path === '/association-applications') { const context = await requireAdmin(req, res, 'associates.read'); return context ? await listApplications(req, res) : undefined }
      const applicationMatch = path.match(/^\/association-applications\/(\d+)$/)
      if (applicationMatch && req.method === 'GET') { const context = await requireAdmin(req, res, 'associates.read'); if (!context) return; const item = await readApplication(applicationMatch[1]); return item ? send(res, 200, item) : error(res, 404, 'Solicitação não encontrada.') }
      const statusMatch = path.match(/^\/association-applications\/(\d+)\/status$/)
      if (statusMatch && req.method === 'PATCH') { const context = await requireAdmin(req, res, 'associates.write'); return context ? await updateApplicationStatus(req, res, statusMatch[1]) : undefined }
      if (req.method === 'GET' && path === '/associates/export.csv') { const context = await requireAdmin(req, res, 'associates.read'); return context ? await exportAssociates(req, res) : undefined }
      if (req.method === 'GET' && path === '/associates') { const context = await requireAdmin(req, res, 'associates.read'); return context ? await listAssociates(req, res) : undefined }
      const associateStatusMatch = path.match(/^\/associates\/(\d+)\/status$/)
      if (associateStatusMatch && req.method === 'PATCH') { const context = await requireAdmin(req, res, 'associates.write'); return context ? await updateAssociateStatus(req, res, associateStatusMatch[1]) : undefined }
      const cardMatch = path.match(/^\/associates\/(\d+)\/card$/)
      if (cardMatch && req.method === 'GET') return await getCard(req, res, cardMatch[1])
      const documentMatch = path.match(/^\/documents\/(\d+)\/download$/)
      if (documentMatch && req.method === 'GET') return await downloadDocument(req, res, documentMatch[1])
      const pixReceiptMatch = path.match(/^\/pix\/receipts\/(\d+)\/download$/)
      if (pixReceiptMatch && req.method === 'GET') return await downloadPixReceipt(req, res, pixReceiptMatch[1])
      return next()
    } catch (requestError) {
      console.error('[ABRAVE] association API error:', requestError.message)
      const statusCode = Number.isInteger(requestError.statusCode) && requestError.statusCode >= 400 && requestError.statusCode < 500 ? requestError.statusCode : 500
      return error(res, statusCode, statusCode === 500 ? 'Erro interno do módulo de associados.' : requestError.message)
    }
  }
}
