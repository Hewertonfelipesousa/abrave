export const ASSOCIATION_STATUSES = [
  'Pendente',
  'Em análise',
  'Correção solicitada',
  'Aprovado',
  'Aguardando pagamento',
  'Ativo',
  'Suspenso',
  'Inativo',
  'Recusado',
]

export function normalizeCpf(value = '') {
  return String(value).replace(/\D/g, '').slice(0, 11)
}

export function formatCpf(value = '') {
  const digits = normalizeCpf(value)
  return digits
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
}

export function isValidCpf(value = '') {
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

export function validateApplication(data) {
  const required = [
    ['fullName', 'Informe o nome completo.'],
    ['birthDate', 'Informe a data de nascimento.'],
    ['phone', 'Informe um telefone.'],
    ['email', 'Informe um e-mail.'],
    ['cep', 'Informe o CEP.'],
    ['addressLine', 'Informe o endereço completo.'],
    ['city', 'Informe a cidade.'],
    ['state', 'Informe o estado.'],
    ['vaquejadaRole', 'Informe sua atuação na vaquejada.'],
    ['category', 'Informe a categoria de associação.'],
  ]
  const errors = {}
  required.forEach(([field, message]) => {
    if (!String(data[field] || '').trim()) errors[field] = message
  })
  if (!isValidCpf(data.cpf)) errors.cpf = 'Confira o CPF informado.'
  if (data.email && !/^\S+@\S+\.\S+$/.test(data.email)) errors.email = 'Confira o e-mail informado.'
  if (data.state && !/^[A-Za-z]{2}$/.test(data.state)) errors.state = 'Use a sigla de dois caracteres.'
  return errors
}

export async function apiRequest(path, options = {}) {
  const response = await fetch(path, { headers: { ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(options.headers || {}) }, ...options })
  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json') ? await response.json() : await response.text()
  if (!response.ok) throw new Error(payload?.error || payload || 'Não foi possível concluir a operação.')
  return payload
}
