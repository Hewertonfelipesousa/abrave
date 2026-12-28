const base = process.env.MANUS_WEBDEV_TEST_BASE_URL
if (!base) throw new Error('MANUS_WEBDEV_TEST_BASE_URL não foi definido.')

async function request(path, options = {}) {
  const response = await fetch(`${base}${path}`, { headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options })
  const payload = await response.json()
  return { response, payload }
}

const application = {
  fullName: 'Teste Associado ABRAVE',
  cpf: '52998224725',
  rg: '1234567',
  birthDate: '1990-01-10',
  phone: '(83) 99999-0000',
  whatsapp: '(83) 99999-0000',
  email: 'teste.associado@example.com',
  cep: '58500-000',
  addressLine: 'Rua de Teste, 10',
  city: 'Monteiro',
  state: 'PB',
  sportNickname: 'Teste',
  vaquejadaRole: 'Vaqueiro',
  category: 'Associado efetivo',
  termsAccepted: 'true',
}

const health = await request('/api/health')
if (!health.response.ok || !health.payload.ok) throw new Error('API health falhou.')

const invalidCpf = await request('/api/association-applications', { method: 'POST', body: JSON.stringify({ ...application, cpf: '11111111111' }) })
if (invalidCpf.response.status !== 422 || invalidCpf.payload.details?.field !== 'cpf') throw new Error(`CPF inválido aceito: ${JSON.stringify(invalidCpf.payload)}`)

const missingRequired = await request('/api/association-applications', { method: 'POST', body: JSON.stringify({ ...application, email: '' }) })
if (missingRequired.response.status !== 422 || !missingRequired.payload.details?.fields?.includes('email')) throw new Error(`Campo obrigatório não validado: ${JSON.stringify(missingRequired.payload)}`)

const created = await request('/api/association-applications', { method: 'POST', body: JSON.stringify(application) })
if (created.response.status !== 201 || created.payload.status !== 'Pendente') throw new Error(`Cadastro não criado: ${JSON.stringify(created.payload)}`)

const duplicate = await request('/api/association-applications', { method: 'POST', body: JSON.stringify(application) })
if (duplicate.response.status !== 409) throw new Error(`Duplicidade não bloqueada: ${duplicate.response.status}`)

const listed = await request(`/api/association-applications?search=${encodeURIComponent(application.fullName)}`)
if (listed.payload.items.length !== 1 || listed.payload.items[0].protocol !== created.payload.protocol) throw new Error('Pesquisa da solicitação falhou.')

const approved = await request(`/api/association-applications/${created.payload.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'Aprovado', note: 'Documentação conferida no teste.' }) })
if (!approved.response.ok || approved.payload.status !== 'Aprovado') throw new Error('Aprovação falhou.')

const active = await request(`/api/association-applications/${created.payload.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'Ativo', note: 'Pagamento confirmado no teste isolado.' }) })
if (!active.response.ok || active.payload.status !== 'Ativo') throw new Error('Ativação falhou.')

const associates = await request('/api/associates?search=Teste%20Associado')
const member = associates.payload.items[0]
if (!member || member.status !== 'Ativo' || !/^ABR-\d{4}-\d{5}$/.test(member.registration_number)) throw new Error(`Matrícula não gerada: ${JSON.stringify(member)}`)

const card = await request(`/api/associates/${member.id}/card`)
if (!card.response.ok || card.payload.card.registration_number !== member.registration_number) throw new Error('Carteirinha não encontrada.')

console.log(JSON.stringify({ ok: true, protocol: created.payload.protocol, registrationNumber: member.registration_number, checks: ['health', 'cpf-invalido', 'obrigatorios', 'cadastro', 'duplicidade', 'pesquisa', 'aprovação', 'ativação', 'matrícula', 'carteirinha'] }))
