import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight, BadgeCheck, BarChart3, CalendarDays, CheckCircle2, CircleDollarSign, ClipboardList,
  Download, FileText, Filter, ImagePlus, LockKeyhole, MapPin, Newspaper, Search, Settings,
  ShieldCheck, UserCheck, UsersRound, WalletCards, X, AlertCircle, ExternalLink,
} from 'lucide-react'
import { ASSOCIATION_STATUSES, apiRequest, formatCpf, validateApplication } from './lib/association'

const demoMember = {
  id: null,
  registration_number: 'ABR-02481',
  full_name: 'Marcos Antônio Silva',
  category: 'Associado efetivo',
  city: 'Petrolina',
  state: 'PE',
  status: 'Ativo',
  validity_date: '2026-12-31',
}

function go(path) {
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function Field({ label, name, error, children, className = '', ...props }) {
  return <label className={`association-field ${className} ${error ? 'has-error' : ''}`}><span>{label}</span>{children || <input name={name} {...props} />}{error && <small>{error}</small>}</label>
}

function StatusBadge({ status }) {
  const tone = String(status || '').toLowerCase().replaceAll(' ', '-').replaceAll('ã', 'a').replaceAll('ç', 'c')
  return <span className={`association-status status-${tone}`}>{status}</span>
}

function DataState({ children, error = false }) {
  return <div className={`association-data-state ${error ? 'is-error' : ''}`}><span className="association-state-icon">{error ? <AlertCircle size={18} /> : <ClipboardList size={18} />}</span><p>{children}</p></div>
}


function PixChargeCard({ charge, onCopy, onReceipt, onSimulate, onRefund, admin = false }) {
  if (!charge) return null
  return <div className="pix-charge-card"><div className="pix-charge-copy"><span className="association-kicker">{charge.mode === 'test' ? 'PIX · ambiente de testes' : 'PIX institucional'}</span><h2>{charge.kind === 'filiacao' ? 'Filiação ABRAVE' : 'Anuidade ABRAVE'}</h2><div className="pix-charge-meta"><strong>{money(charge.amount)}</strong><span>Vencimento: {formatDate(charge.dueDate)}</span><StatusBadge status={charge.status} /></div><p>TXID <b>{charge.txid}</b></p><label className="pix-copy-field"><span>PIX Copia e Cola</span><textarea readOnly value={charge.pixPayload} rows="3" /><button className="button button-outline" onClick={() => onCopy?.(charge.pixPayload)}><Download size={15} /> Copiar código</button></label><div className="pix-charge-actions">{charge.receiptId && <button className="button button-outline" onClick={() => onReceipt?.(charge.receiptId)}><Download size={15} /> Baixar recibo</button>}{admin && charge.status === 'Pendente' && <button className="button button-primary" onClick={() => onSimulate?.(charge.id)}>Confirmar no simulador</button>}{admin && charge.status === 'Pago' && <button className="button button-outline" onClick={() => onRefund?.(charge.id)}>Registrar estorno</button>}</div></div>{charge.qrCodeDataUrl && <div className="pix-qr-panel"><img src={charge.qrCodeDataUrl} alt="QR Code PIX da cobrança" /><small>Escaneie no aplicativo do banco</small></div>}</div>
}

export function AssociationSignupPage({ Layout }) {
  const [done, setDone] = useState(null)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState('')
  const [cpf, setCpf] = useState('')

  async function submit(event) {
    event.preventDefault()
    setServerError('')
    const form = event.currentTarget
    const formData = new FormData(form)
    const values = Object.fromEntries(formData.entries())
    const nextErrors = validateApplication(values)
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return }
    setErrors({})
    setSubmitting(true)
    try {
      const response = await apiRequest('/api/association-applications', { method: 'POST', body: formData })
      const charge = await apiRequest(`/api/association-applications/${response.id}/pix-charge`, { method: 'POST', body: JSON.stringify({ protocol: response.protocol, cpf: values.cpf }) })
      setDone({ ...response, ...charge })
      form.reset()
      setCpf('')
    } catch (requestError) {
      setServerError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return <Layout><div className="association-public-head"><div className="container"><span className="association-kicker">Etapa 4 · Cadastro de associados</span><h1>Seu lugar na rede<br /><em>começa aqui.</em></h1><p>Preencha seus dados para iniciar a filiação. A cobrança PIX de teste é gerada após o cadastro; a confirmação bancária real somente será ativada após autorização da ABRAVE.</p></div></div><section className="container association-form-layout"><aside className="association-process"><div className="association-process-label">Fluxo da filiação</div><div className="association-process-step is-current"><b>01</b><div><strong>Seus dados</strong><small>Cadastro e documentos protegidos</small></div></div><div className="association-process-step"><b>02</b><div><strong>Análise</strong><small>Conferência pela diretoria</small></div></div><div className="association-process-step"><b>03</b><div><strong>Pagamento e acesso</strong><small>Matrícula após confirmação do PIX</small></div></div><div className="association-security"><ShieldCheck size={20} /><p>Documentos e dados pessoais são tratados em área protegida do sistema.</p></div></aside><div className="association-form-card">{done ? <div className="association-success"><span className="association-success-icon"><CheckCircle2 size={28} /></span><span className="association-kicker">Cadastro recebido</span><h2>Agora confirme<br /><em>sua filiação.</em></h2><p>O pagamento só será reconhecido após confirmação do servidor pelo webhook PIX. Guarde o protocolo para atendimento.</p><div className="protocol-box"><span>Protocolo</span><strong>{done.protocol}</strong><StatusBadge status={done.charge?.status || done.status} /></div><PixChargeCard charge={done.charge} onCopy={value => navigator.clipboard?.writeText(value)} /><p className="association-demo-note"><LockKeyhole size={14} /> Ambiente de testes: nenhuma conta institucional real é movimentada.</p></div> : <form onSubmit={submit} encType="multipart/form-data"><div className="association-form-title"><div><span className="association-kicker">Cadastro de filiação</span><h2>Vamos começar.</h2></div><span className="association-required">* obrigatórios</span></div>{serverError && <div className="association-alert"><AlertCircle size={17} />{serverError}</div>}<div className="association-form-grid"><Field label="Nome completo *" name="fullName" error={errors.fullName} placeholder="Digite seu nome completo" /><Field label="CPF *" name="cpf" error={errors.cpf} value={cpf} onChange={event => setCpf(formatCpf(event.target.value))} placeholder="000.000.000-00" /><Field label="RG" name="rg" placeholder="Número do documento" /><Field label="Data de nascimento *" name="birthDate" error={errors.birthDate} type="date" /><Field label="Telefone *" name="phone" error={errors.phone} placeholder="(00) 00000-0000" /><Field label="WhatsApp" name="whatsapp" placeholder="(00) 00000-0000" /><Field label="E-mail *" name="email" error={errors.email} type="email" placeholder="voce@email.com" /><Field label="CEP *" name="cep" error={errors.cep} placeholder="00000-000" /><Field label="Endereço completo *" name="addressLine" error={errors.addressLine} className="span-2" placeholder="Rua, número, complemento" /><Field label="Cidade *" name="city" error={errors.city} placeholder="Sua cidade" /><Field label="Estado *" name="state" error={errors.state} placeholder="PB" maxLength="2" /><Field label="Apelido esportivo" name="sportNickname" placeholder="Como é conhecido na pista?" /><Field label="Atuação na vaquejada *" name="vaquejadaRole" error={errors.vaquejadaRole}><select name="vaquejadaRole" defaultValue=""><option value="">Selecione uma opção</option><option>Vaqueiro</option><option>Organizador de eventos</option><option>Empresário ou parceiro</option><option>Profissional de apoio</option><option>Entusiasta da cultura</option></select></Field><Field label="Categoria de associação *" name="category" error={errors.category}><select name="category" defaultValue=""><option value="">Selecione uma categoria</option><option>Associado efetivo</option><option>Associado empresário</option><option>Associado apoiador</option></select></Field><label className="association-upload"><span><ImagePlus size={16} /> Fotografia</span><input type="file" name="photo" accept="image/jpeg,image/png,image/webp" /><small>JPG, PNG ou WebP · até 5 MB</small></label><label className="association-upload"><span><FileText size={16} /> Documentos necessários</span><input type="file" name="documents" multiple accept="application/pdf,image/jpeg,image/png" /><small>PDF ou imagem · até 5 MB por arquivo</small></label></div><label className="association-check"><input type="checkbox" name="termsAccepted" value="true" required /><span>Li e concordo com o estatuto e a política de privacidade da ABRAVE.</span></label><button className="button button-primary button-full" type="submit" disabled={submitting}>{submitting ? 'Enviando cadastro...' : 'Enviar cadastro para análise'} <ArrowRight size={16} /></button><p className="association-demo-note"><LockKeyhole size={14} /> A cobrança PIX de teste será criada automaticamente após o cadastro; produção depende da conta institucional da ABRAVE.</p></form>}</div></section></Layout>
}

function ApplicationDetail({ item, onClose, onStatus }) {
  const [note, setNote] = useState('')
  if (!item) return null
  async function changeStatus(status) {
    await onStatus(item.id, status, note)
    setNote('')
  }
  return <aside className="association-detail-panel"><div className="association-detail-head"><div><span className="association-kicker">Solicitação {item.protocol}</span><h2>{item.full_name}</h2></div><button className="icon-button" onClick={onClose} aria-label="Fechar detalhes"><X size={18} /></button></div><StatusBadge status={item.status} /><div className="association-detail-grid"><div><span>CPF</span><strong>{formatCpf(item.cpf)}</strong></div><div><span>Categoria</span><strong>{item.category}</strong></div><div><span>E-mail</span><strong>{item.email}</strong></div><div><span>Telefone</span><strong>{item.phone}</strong></div><div><span>Localidade</span><strong>{item.city} · {item.state}</strong></div><div><span>Enviado em</span><strong>{new Date(item.submitted_at).toLocaleDateString('pt-BR')}</strong></div></div><div className="association-detail-block"><span className="association-kicker">Documentos recebidos</span>{item.documents?.length ? item.documents.map(document => <div className="association-document-row" key={document.id}><FileText size={16} /><span><strong>{document.file_name}</strong><small>{document.status} · acesso protegido</small></span><button onClick={async () => { const result = await apiRequest(`/api/documents/${document.id}/download`, { headers: { 'X-Demo-Role': 'admin' } }); window.open(result.url, '_blank', 'noopener,noreferrer') }}><ExternalLink size={15} /></button></div>) : <p className="association-muted">Nenhum documento enviado.</p>}</div><div className="association-detail-block"><span className="association-kicker">Atualizar solicitação</span><textarea value={note} onChange={event => setNote(event.target.value)} placeholder="Nota da diretoria ou pedido de correção" rows="3" /> <div className="association-action-grid"><button onClick={() => changeStatus('Em análise')}>Iniciar análise</button><button onClick={() => changeStatus('Correção solicitada')}>Pedir correção</button><button className="is-approve" onClick={() => changeStatus('Aprovado')}>Aprovar</button><button className="is-payment" onClick={() => changeStatus('Aguardando pagamento')}>Aguardar PIX</button><button className="is-active" onClick={() => changeStatus('Ativo')}>Confirmar pagamento</button><button className="is-danger" onClick={() => changeStatus('Recusado')}>Recusar</button></div></div><div className="association-history"><span className="association-kicker">Histórico</span>{item.events?.map(event => <div key={event.id}><strong>{event.to_status}</strong><small>{new Date(event.created_at).toLocaleString('pt-BR')} · {event.note || event.actor_label}</small></div>)}</div></aside>
}

export function AssociationAdminPage({ Shell }) {
  const [view, setView] = useState('requests')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [applications, setApplications] = useState([])
  const [associates, setAssociates] = useState([])
  const [activeTotal, setActiveTotal] = useState(0)
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [requestResponse, associateResponse] = await Promise.all([
        apiRequest(`/api/association-applications?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`),
        apiRequest(`/api/associates?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status === 'Ativo' || status === 'Suspenso' || status === 'Inativo' ? status : '')}`),
      ])
      setApplications(requestResponse.items)
      setAssociates(associateResponse.items)
      setActiveTotal(associateResponse.activeTotal)
    } catch (requestError) { setError(requestError.message) } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [search, status])

  async function openApplication(id) {
    try { setSelected(await apiRequest(`/api/association-applications/${id}`)) } catch (requestError) { setError(requestError.message) }
  }

  async function updateStatus(id, nextStatus, note) {
    try { const updated = await apiRequest(`/api/association-applications/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus, note }) }); setSelected(updated); await load() } catch (requestError) { setError(requestError.message) }
  }

  async function updateAssociate(id, nextStatus) {
    try { await apiRequest(`/api/associates/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) }); await load() } catch (requestError) { setError(requestError.message) }
  }

  const pendingTotal = useMemo(() => applications.filter(item => ['Pendente', 'Em análise', 'Correção solicitada'].includes(item.status)).length, [applications])
  const visibleItems = view === 'requests' ? applications : associates

  return <Shell admin><div className="association-admin-heading"><div><span className="association-kicker">Gestão de associados</span><h1>Quem faz parte<br /><em>da ABRAVE.</em></h1><p>Analise solicitações, acompanhe documentos e mantenha a base autorizada atualizada.</p></div><div className="association-admin-actions"><button className="button button-outline" onClick={() => window.location.href = '/api/associates/export.csv'}><Download size={16} /> Exportar listagem</button></div></div><div className="association-admin-stats"><div><UsersRound size={18} /><span>Associados ativos</span><strong>{activeTotal}</strong></div><div><ClipboardList size={18} /><span>Solicitações na fila</span><strong>{pendingTotal}</strong></div><div><UserCheck size={18} /><span>Total exibido</span><strong>{visibleItems.length}</strong></div></div><div className="association-toolbar"><div className="association-tabs"><button className={view === 'requests' ? 'is-active' : ''} onClick={() => setView('requests')}>Solicitações</button><button className={view === 'associates' ? 'is-active' : ''} onClick={() => setView('associates')}>Associados ativos</button></div><div className="association-filters"><label className="association-search"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar nome, CPF ou matrícula" /></label><label className="association-select"><Filter size={15} /><select value={status} onChange={event => setStatus(event.target.value)}><option value="">Todos os status</option>{ASSOCIATION_STATUSES.map(option => <option key={option}>{option}</option>)}</select></label></div></div>{error && <div className="association-alert"><AlertCircle size={17} />{error}</div>}{loading ? <DataState>Carregando dados do módulo...</DataState> : !visibleItems.length ? <DataState>Nenhum registro encontrado com os filtros atuais.</DataState> : <div className="association-table-card"><table className="association-table"><thead><tr><th>{view === 'requests' ? 'Protocolo' : 'Matrícula'}</th><th>Nome</th><th>Categoria</th><th>Localidade</th><th>Status</th><th>Data</th><th /></tr></thead><tbody>{visibleItems.map(item => <tr key={item.id}><td><strong>{view === 'requests' ? item.protocol : item.registration_number}</strong></td><td><span className="association-table-person"><span className="association-avatar">{item.full_name.split(' ').map(part => part[0]).slice(0, 2).join('')}</span>{item.full_name}</span></td><td>{item.category}</td><td>{item.city} · {item.state}</td><td><StatusBadge status={item.status} /></td><td>{new Date(view === 'requests' ? item.submitted_at : item.created_at).toLocaleDateString('pt-BR')}</td><td>{view === 'requests' ? <button className="association-row-action" onClick={() => openApplication(item.id)}>Analisar <ArrowRight size={14} /></button> : <select className="association-inline-status" value={item.status} onChange={event => updateAssociate(item.id, event.target.value)}><option>Ativo</option><option>Suspenso</option><option>Inativo</option></select>}</td></tr>)}</tbody></table></div>}{selected && <ApplicationDetail item={selected} onClose={() => setSelected(null)} onStatus={updateStatus} />}</Shell>
}

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('pt-BR')
}

function money(value) {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function MemberLoading({ children }) {
  return <div className="association-data-state"><span className="association-state-icon"><ClipboardList size={18} /></span><p>{children}</p></div>
}

export function MemberAssociationPage({ Shell }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [section, setSection] = useState(window.location.pathname === '/carteirinha' ? 'card' : (window.location.pathname.split('/')[2] || 'dashboard'))
  const [form, setForm] = useState({})
  const [message, setMessage] = useState('')
  const [documents, setDocuments] = useState([])
  const [requests, setRequests] = useState([])
  const [pixCharges, setPixCharges] = useState([])

  async function load() {
    try {
      const result = await apiRequest('/api/member/me')
      setData(result)
      setForm({ phone: result.member.phone || '', whatsapp: result.member.whatsapp || '', cep: result.member.cep || '', addressLine: result.member.address_line || '', city: result.member.city || '', state: result.member.state || '', sportNickname: result.member.sport_nickname || '', vaquejadaRole: result.member.vaquejada_role || '' })
    } catch (requestError) {
      if (requestError.message.includes('entrar')) go('/login')
      else setError(requestError.message)
    }
  }
  useEffect(() => { load() }, [])
  useEffect(() => { setSection(window.location.pathname === '/carteirinha' ? 'card' : (window.location.pathname.split('/')[2] || 'dashboard')) }, [window.location.pathname])
  async function saveProfile(event) {
    event.preventDefault(); setMessage(''); setError('')
    try { const result = await apiRequest('/api/member/profile', { method: 'PATCH', body: JSON.stringify(form) }); setMessage(result.message); await load() } catch (requestError) { setError(requestError.message) }
  }
  async function loadDocuments() { try { setDocuments((await apiRequest('/api/member/documents')).items) } catch (e) { setError(e.message) } }
  async function loadRequests() { try { setRequests((await apiRequest('/api/member/requests')).items) } catch (e) { setError(e.message) } }
  async function loadPixCharges() { try { setPixCharges((await apiRequest('/api/member/pix/charges')).items) } catch (e) { setError(e.message) } }
  async function createPixCharge() { try { await apiRequest('/api/member/pix/charges', { method: 'POST', body: JSON.stringify({ kind: 'anuidade' }) }); setMessage('Cobrança PIX criada.'); await loadPixCharges() } catch (e) { setError(e.message) } }
  function copyPix(value) { navigator.clipboard?.writeText(value); setMessage('Código PIX Copia e Cola copiado.') }
  function downloadReceipt(id) { window.open(`/api/pix/receipts/${id}/download`, '_blank', 'noopener,noreferrer') }
  useEffect(() => { if (section === 'documentos') loadDocuments(); if (section === 'solicitacoes') loadRequests(); if (section === 'anuidades') loadPixCharges() }, [section])
  if (error && !data) return <Shell><DataState error>{error}</DataState></Shell>
  if (!data) return <Shell><MemberLoading>Validando sua sessão e carregando seus dados...</MemberLoading></Shell>
  const member = data.member
  const title = section === 'card' ? 'Minha carteirinha' : section === 'perfil' ? 'Meu perfil' : section === 'anuidades' ? 'Minhas anuidades' : section === 'documentos' ? 'Documentos institucionais' : section === 'comunicados' ? 'Comunicados' : section === 'solicitacoes' ? 'Solicitações' : 'Meu painel'
  const notices = data.notices || []
  const notifications = data.notifications || []
  const payments = data.payments || []
  return <Shell currentUser={member}>
    <div className="dashboard-heading"><div><span className="association-kicker">Área do associado</span><h1>{title}.</h1><p>Informações protegidas e vinculadas exclusivamente ao seu cadastro ABRAVE.</p></div>{section === 'dashboard' && <button className="button button-outline" onClick={() => go('/carteirinha')}><BadgeCheck size={16} /> Ver carteirinha</button>}</div>
    {error && <div className="association-alert"><AlertCircle size={17} />{error}</div>}{message && <div className="association-alert">{message}</div>}
    {section === 'card' && <div className="association-card-layout"><div className="association-digital-card"><div className="association-digital-top"><img src="/assets/abrave-logo.png" alt="Logo ABRAVE" /><span>ASSOCIADO<br /><b>{new Date(member.validity_date || Date.now()).getFullYear()}</b></span></div><div className="association-digital-main"><span>ASSOCIAÇÃO BRASILEIRA DE VAQUEIROS</span><h2>{member.full_name}</h2><p>{member.category} · {member.city} / {member.state}</p></div><div className="association-digital-bottom"><div><span>MATRÍCULA</span><strong>{member.registration_number}</strong></div><div><span>VALIDADE</span><strong>{formatDate(member.validity_date)}</strong></div><div className="association-qr"><span>QR</span></div></div></div><div className="association-card-details"><div className="association-verified"><CheckCircle2 size={18} /><div><strong>Carteirinha válida</strong><span>Autenticada pelo cadastro ABRAVE</span></div></div><div className="association-detail-list"><div><span>Nome completo</span><strong>{member.full_name}</strong></div><div><span>Número de matrícula</span><strong>{member.registration_number}</strong></div><div><span>Categoria</span><strong>{member.category}</strong></div><div><span>Validade</span><strong>{formatDate(member.validity_date)}</strong></div></div><div className="association-card-help"><LockKeyhole size={18} /><p>Apresente a carteirinha para comprovar seu vínculo com a ABRAVE.</p></div><button className="button button-outline" onClick={() => window.print()}><Download size={16} /> Imprimir carteirinha</button></div></div>}
    {section === 'pix' && <><div className="association-member-card pix-config-card"><span className="association-kicker">Configuração segura</span><h2>PIX em {pixConfig?.mode === 'test' ? 'modo de testes' : pixConfig?.mode}.</h2><p>Provedor: <strong>{pixConfig?.provider || '—'}</strong> · Conta: {pixConfig?.receiver_name || 'não configurada'} · Credenciais: {pixConfig?.credentials_configured ? 'configuradas com referência segura' : 'não configuradas'}</p><p className="association-muted">A integração de produção somente deverá ser ativada após autorização da ABRAVE e configuração da conta institucional.</p></div><div className="pix-admin-list">{pixCharges.length ? pixCharges.map(charge => <PixChargeCard key={charge.id} charge={charge} admin onCopy={value => navigator.clipboard?.writeText(value)} onSimulate={simulatePix} onRefund={refundPix} onReceipt={id => window.open(`/api/pix/receipts/${id}/download`, '_blank', 'noopener,noreferrer')} />) : <DataState>Nenhuma cobrança PIX registrada.</DataState>}</div></>}
    {section === 'dashboard' && <><div className="member-association-card"><div className="member-association-mark"><img src="/assets/abrave-logo.png" alt="ABRAVE" /></div><div><span>Situação da associação</span><h2>{member.status}</h2><p>Seu cadastro está vinculado à base protegida da ABRAVE.</p></div><div><span>Matrícula</span><strong>{member.registration_number}</strong></div><div><span>Validade</span><strong>{formatDate(member.validity_date)}</strong></div></div><div className="association-member-grid"><div className="association-member-card"><span className="association-kicker">Meu cadastro</span><h2>{member.full_name}</h2><p>{member.category} · {member.city} / {member.state}</p><div><span>E-mail</span><strong>{member.email}</strong></div><div><span>Telefone</span><strong>{member.phone || 'Não informado'}</strong></div></div><div className="association-member-callout"><ShieldCheck size={22} /><span className="association-kicker">Resumo financeiro</span><h2>{data.nextPayment ? `Próximo vencimento em ${formatDate(data.nextPayment.due_date)}` : 'Nenhum vencimento pendente'}</h2><p>{data.nextPayment ? `${money(data.nextPayment.amount)} · ${data.nextPayment.description || 'Anuidade'}` : 'Sua situação financeira será exibida aqui quando houver lançamentos.'}</p><button className="text-link" onClick={() => go('/associado/anuidades')}>Consultar pagamentos <ArrowRight size={15} /></button></div></div><section className="association-member-grid"><div className="association-member-card"><span className="association-kicker">Últimos pagamentos</span>{payments.length ? payments.slice(0, 3).map(item => <div className="member-info-row" key={item.id}><span>{item.description || item.reference}</span><strong>{money(item.amount)} · {item.status}</strong></div>) : <p>Nenhum pagamento registrado.</p>}</div><div className="association-member-card"><span className="association-kicker">Avisos da associação</span>{notices.length ? notices.slice(0, 3).map(item => <div className="member-info-row" key={item.id}><span>{item.title}</span><strong>{formatDate(item.published_at)}</strong></div>) : <p>Nenhum comunicado publicado.</p>}</div></section></>}
    {section === 'perfil' && <form className="association-form-card" onSubmit={saveProfile}><div className="association-form-title"><div><span className="association-kicker">Dados permitidos</span><h2>Atualize seu contato.</h2></div></div><div className="association-form-grid">{[['phone','Telefone'],['whatsapp','WhatsApp'],['cep','CEP'],['addressLine','Endereço'],['city','Cidade'],['state','Estado'],['sportNickname','Apelido esportivo'],['vaquejadaRole','Atuação na vaquejada']].map(([name,label]) => <Field key={name} label={label} name={name} value={form[name] || ''} onChange={e => setForm({ ...form, [name]: e.target.value })} />)}</div><p className="association-muted">Nome, CPF, RG, nascimento e categoria exigem validação administrativa. Use a área de solicitações para pedir alterações sensíveis.</p><button className="button button-primary" type="submit">Salvar dados <ArrowRight size={16} /></button></form>}
    {section === 'anuidades' && <><div className="association-member-card pix-intro"><span className="association-kicker">Pagamento exclusivamente por PIX</span><h2>Gere sua cobrança de anuidade.</h2><p>O QR Code e o Copia e Cola abaixo são produzidos pelo servidor. Comprovantes enviados não alteram o status.</p><button className="button button-primary" onClick={createPixCharge}>Gerar cobrança PIX <ArrowRight size={16} /></button></div>{pixCharges.map(charge => <PixChargeCard key={charge.id} charge={charge} onCopy={copyPix} onReceipt={downloadReceipt} />)}<div className="association-table-card"><table className="association-table"><thead><tr><th>Referência</th><th>Descrição</th><th>Vencimento</th><th>Valor</th><th>Status</th></tr></thead><tbody>{payments.length ? payments.map(item => <tr key={item.id}><td>{item.reference || '—'}</td><td>{item.description || 'Anuidade'}</td><td>{formatDate(item.due_date)}</td><td>{money(item.amount)}</td><td><StatusBadge status={item.status} /></td></tr>) : <tr><td colSpan="5">Nenhuma anuidade ou pagamento lançado.</td></tr>}</tbody></table></div></>}
    {section === 'documentos' && <div className="association-table-card"><table className="association-table"><thead><tr><th>Documento</th><th>Tipo</th><th>Data</th><th /></tr></thead><tbody>{documents.length ? documents.map(item => <tr key={item.id}><td>{item.file_name}</td><td>{item.document_type}</td><td>{formatDate(item.created_at)}</td><td><button className="association-row-action" onClick={async () => { try { const result = await apiRequest(`/api/documents/${item.id}/download`); window.open(result.url, '_blank', 'noopener,noreferrer') } catch (e) { setError(e.message) } }}><ExternalLink size={14} /> Abrir</button></td></tr>) : <tr><td colSpan="4">Nenhum documento disponível.</td></tr>}</tbody></table></div>}
    {section === 'comunicados' && <div className="association-member-grid">{notifications.length ? notifications.map(item => <article className="association-member-card" key={item.id}><span className="association-kicker">{formatDate(item.created_at)} · {item.read_at ? 'Lida' : 'Não lida'}</span><h2>{item.title}</h2><p>{item.body}</p>{!item.read_at && <button className="button button-outline" onClick={async () => { try { await apiRequest(`/api/member/notifications/${item.id}/read`, { method: 'PATCH' }); await load() } catch (e) { setError(e.message) } }}>Marcar como lida</button>}</article>) : notices.length ? notices.map(item => <article className="association-member-card" key={item.id}><span className="association-kicker">{formatDate(item.published_at)}</span><h2>{item.title}</h2><p>{item.body}</p></article>) : <DataState>Nenhum comunicado ou notificação registrada.</DataState>}</div>}
    {section === 'solicitacoes' && <div className="association-member-grid"><div className="association-form-card"><span className="association-kicker">Fale com a equipe</span><h2>Enviar solicitação</h2><form onSubmit={async e => { e.preventDefault(); const values = Object.fromEntries(new FormData(e.currentTarget)); try { const result = await apiRequest('/api/member/requests', { method: 'POST', body: JSON.stringify(values) }); setMessage(result.message); e.currentTarget.reset(); loadRequests() } catch (x) { setError(x.message) } }}><Field label="Assunto" name="subject" required /><Field label="Mensagem" name="message"><textarea name="message" rows="5" required /></Field><button className="button button-primary" type="submit">Enviar solicitação <ArrowRight size={16} /></button></form></div><div className="association-member-card"><span className="association-kicker">Histórico</span>{requests.length ? requests.map(item => <div className="member-info-row" key={item.id}><span>{item.note}</span><strong>{item.status}</strong></div>) : <p>Nenhuma solicitação enviada.</p>}</div></div>}
    {section === 'senha' && <div className="association-member-card"><span className="association-kicker">Segurança</span><h2>Alterar senha</h2><p>Para alterar sua senha, use o fluxo seguro de recuperação de senha na tela de login.</p><button className="button button-outline" onClick={() => go('/login?reset=1')}>Abrir recuperação de senha <ArrowRight size={16} /></button></div>}
  </Shell>
}

export function DigitalAssociationCardPage({ Shell }) {
  return <MemberAssociationPage Shell={Shell} />
}


function AdminMetric({ label, value, icon: Icon, tone = '' }) {
  return <div className={`admin-metric ${tone}`}><div className="metric-top"><span className="metric-icon"><Icon size={18} /></span></div><span>{label}</span><strong>{value}</strong></div>
}

function AdminTableState({ children }) {
  return <div className="association-data-state"><span className="association-state-icon"><ClipboardList size={18} /></span><p>{children}</p></div>
}

export function AdminPortalPage({ Shell }) {
  const [admin, setAdmin] = useState(null)
  const [dashboard, setDashboard] = useState(null)
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [message, setMessage] = useState('')
  const [financeSummary, setFinanceSummary] = useState(null)
  const [financeYear, setFinanceYear] = useState(new Date().getFullYear())
  const [pixCharges, setPixCharges] = useState([])
  const [pixConfig, setPixConfig] = useState(null)
  const [transparencyPeriods, setTransparencyPeriods] = useState([])
  const section = window.location.pathname.split('/')[2] || 'dashboard'

  async function loadAdmin() {
    try {
      const me = await apiRequest('/api/admin/me')
      setAdmin(me.admin)
      if (section === 'dashboard') setDashboard(await apiRequest('/api/admin/dashboard'))
      if (section === 'associados') setItems((await apiRequest(`/api/admin/associates?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`)).items)
      if (section === 'filiacoes') setItems((await apiRequest('/api/admin/applications')).items)
      if (section === 'pix') { const [chargePage, configPage] = await Promise.all([apiRequest('/api/admin/pix/charges'), apiRequest('/api/admin/pix/config')]); setPixCharges(chargePage.items); setPixConfig(configPage.config) }
      if (section === 'transparencia') setTransparencyPeriods((await apiRequest('/api/admin/transparency/periods')).items)
      if (section === 'financeiro' || section === 'pagamentos' || section === 'anuidades') {
        const [financePage, summary] = await Promise.all([apiRequest(`/api/admin/finance?year=${financeYear}`), apiRequest(`/api/admin/finance/summary?year=${financeYear}`)])
        setItems(financePage.items)
        setFinanceSummary(summary)
      }
      if (['eventos', 'noticias', 'documentos'].includes(section)) setItems((await apiRequest(`/api/admin/content?type=${section === 'eventos' ? 'evento' : section === 'noticias' ? 'noticia' : 'documento'}`)).items)
      if (section === 'usuarios' || section === 'permissoes') setItems((await apiRequest('/api/admin/users')).items)
      if (section === 'auditoria') setItems((await apiRequest('/api/admin/audit')).items)
    } catch (requestError) {
      if (requestError.message.includes('restrito')) go('/login?admin=1')
      else setError(requestError.message)
    } finally { setLoading(false) }
  }
  useEffect(() => { loadAdmin() }, [section, search, status, financeYear])

  async function changeAssociateStatus(id, nextStatus) {
    try { await apiRequest(`/api/admin/associates/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) }); setMessage('Situação do associado atualizada.'); loadAdmin() } catch (requestError) { setError(requestError.message) }
  }
  async function changeApplicationStatus(id, nextStatus) {
    try { await apiRequest(`/api/admin/applications/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) }); setMessage('Solicitação atualizada.'); loadAdmin() } catch (requestError) { setError(requestError.message) }
  }
  async function createFinance(event) {
    event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget))
    try { const result = await apiRequest('/api/admin/finance', { method: 'POST', body: JSON.stringify({ ...values, amount: Number(values.amount) }) }); setMessage(result.message); event.currentTarget.reset(); loadAdmin() } catch (requestError) { setError(requestError.message) }
  }
  async function financeAction(id, action, body = {}) {
    try { const result = await apiRequest(`/api/admin/finance/${id}/${action}`, { method: action === 'reconcile' ? 'POST' : 'PATCH', body: JSON.stringify(body) }); setMessage(result.message); loadAdmin() } catch (requestError) { setError(requestError.message) }
  }
  function exportFinance(format) { window.location.href = `/api/admin/finance/report?format=${format}&year=${financeYear}` }
  async function simulatePix(id) { try { const result = await apiRequest(`/api/admin/pix/charges/${id}/simulate-confirm`, { method: 'POST', body: '{}' }); setMessage(result.message); loadAdmin() } catch (e) { setError(e.message) } }
  async function refundPix(id) { const reason = window.prompt('Motivo da devolução/estorno:'); if (!reason) return; try { const result = await apiRequest(`/api/admin/pix/charges/${id}/refund`, { method: 'POST', body: JSON.stringify({ reason }) }); setMessage(result.message); loadAdmin() } catch (e) { setError(e.message) } }
  async function reconcilePix(id, amount) { try { const result = await apiRequest(`/api/admin/pix/charges/${id}/reconcile`, { method: 'POST', body: JSON.stringify({ confirmedAmount: amount, note: 'Conferência realizada no painel' }) }); setMessage(result.message); loadAdmin() } catch (e) { setError(e.message) } }
  async function closeTransparency() { const now = new Date(); try { const result = await apiRequest('/api/admin/transparency/periods/close', { method: 'POST', body: JSON.stringify({ year: now.getFullYear(), month: now.getMonth() + 1 }) }); setMessage(result.message); loadAdmin() } catch (e) { setError(e.message) } }
  async function transparencyAction(id, action) { try { const result = await apiRequest(`/api/admin/transparency/periods/${id}/${action}`, { method: 'POST', body: '{}' }); setMessage(result.message); loadAdmin() } catch (e) { setError(e.message) } }
  async function createContent(event) {
    event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget))
    try { const result = await apiRequest('/api/admin/content', { method: 'POST', body: JSON.stringify(values) }); setMessage(result.message); event.currentTarget.reset(); loadAdmin() } catch (requestError) { setError(requestError.message) }
  }
  async function createCommunication(event) {
    event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget))
    try { const result = await apiRequest('/api/admin/communications', { method: 'POST', body: JSON.stringify(values) }); setMessage(`${result.message} Audiência: ${result.audience}.`); event.currentTarget.reset() } catch (requestError) { setError(requestError.message) }
  }
  if (loading && !admin) return <Shell admin><AdminTableState>Validando suas permissões administrativas...</AdminTableState></Shell>
  if (error && !admin) return <Shell admin><DataState error>{error}</DataState></Shell>
  const sectionTitles = { dashboard: 'Visão geral', associados: 'Gestão de associados', filiacao: 'Filiações', filiacoes: 'Filiações', anuidades: 'Anuidades', pagamentos: 'Pagamentos PIX', pix: 'Pagamentos PIX', financeiro: 'Gestão financeira', transparencia: 'Portal da transparência', eventos: 'Eventos', noticias: 'Notícias', comunicados: 'Comunicados', documentos: 'Documentos', diretoria: 'Diretoria', usuarios: 'Usuários', permissoes: 'Permissões', auditoria: 'Auditoria' }
  const title = sectionTitles[section] || 'Painel administrativo'
  const metrics = dashboard?.metrics || {}
  const financeTotals = financeSummary?.totals || {}
  return <Shell admin currentUser={admin}>
    <div className="dashboard-heading"><div><span className="association-kicker">Diretoria ABRAVE</span><h1>{title}.</h1><p>Controle operacional, financeiro e institucional com rastreabilidade.</p></div>{section === 'financeiro' && <div className="association-actions"><select value={financeYear} onChange={e => setFinanceYear(Number(e.target.value))}><option value={new Date().getFullYear()}>{new Date().getFullYear()}</option><option value={new Date().getFullYear() - 1}>{new Date().getFullYear() - 1}</option></select><button className="button button-outline" onClick={() => exportFinance('xlsx')}><Download size={16} /> Excel</button><button className="button button-outline" onClick={() => exportFinance('pdf')}><Download size={16} /> PDF</button></div>}</div>
    {error && <div className="association-alert"><AlertCircle size={17} />{error}</div>}{message && <div className="association-alert">{message}</div>}
    {section === 'dashboard' && <><div className="admin-metrics"><AdminMetric label="Associados ativos" value={metrics.activeAssociates ?? '—'} icon={UsersRound} /><AdminMetric label="Cadastros pendentes" value={metrics.pendingApplications ?? '—'} icon={ClipboardList} /><AdminMetric label="Associados suspensos" value={metrics.suspendedAssociates ?? '—'} icon={UserCheck} /><AdminMetric label="Anuidades pendentes" value={metrics.pendingPayments ?? '—'} icon={WalletCards} /><AdminMetric label="Pagamentos confirmados" value={metrics.confirmedPayments ?? '—'} icon={CheckCircle2} /><AdminMetric label="Receitas" value={metrics.revenue == null ? '—' : money(metrics.revenue)} icon={CircleDollarSign} tone="metric-positive" /><AdminMetric label="Despesas" value={metrics.expenses == null ? '—' : money(metrics.expenses)} icon={CircleDollarSign} /><AdminMetric label="Saldo" value={metrics.balance == null ? '—' : money(metrics.balance)} icon={BarChart3} tone="metric-positive" /></div><div className="association-member-grid"><div className="association-member-card"><span className="association-kicker">Próximos eventos</span>{dashboard?.upcomingEvents?.length ? dashboard.upcomingEvents.map(item => <div className="member-info-row" key={item.id}><span>{item.title}</span><strong>{formatDate(item.starts_at)}</strong></div>) : <p>Nenhum evento publicado.</p>}</div><div className="association-member-card"><span className="association-kicker">Últimos lançamentos</span>{dashboard?.recentFinance?.length ? dashboard.recentFinance.map(item => <div className="member-info-row" key={item.id}><span>{item.description}</span><strong>{money(item.amount)}</strong></div>) : <p>Nenhum lançamento financeiro.</p>}</div></div></>}
    {section === 'associados' && <><div className="association-toolbar"><div className="association-filters"><label className="association-search"><Search size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar nome, CPF ou matrícula" /></label><label className="association-select"><Filter size={15} /><select value={status} onChange={e => setStatus(e.target.value)}><option value="">Todos os status</option><option>Ativo</option><option>Suspenso</option><option>Inativo</option></select></label></div></div><div className="association-table-card"><table className="association-table"><thead><tr><th>Matrícula</th><th>Nome</th><th>Categoria</th><th>Localidade</th><th>Status</th><th /></tr></thead><tbody>{items.length ? items.map(item => <tr key={item.id}><td><strong>{item.registration_number}</strong></td><td>{item.full_name}</td><td>{item.category}</td><td>{item.city} · {item.state}</td><td><StatusBadge status={item.status} /></td><td><select className="association-inline-status" value={item.status} onChange={e => changeAssociateStatus(item.id, e.target.value)}><option>Ativo</option><option>Suspenso</option><option>Inativo</option></select></td></tr>) : <tr><td colSpan="6">Nenhum associado encontrado.</td></tr>}</tbody></table></div></>}
    {section === 'filiacoes' && <div className="association-table-card"><table className="association-table"><thead><tr><th>Protocolo</th><th>Nome</th><th>Categoria</th><th>Status</th><th>Recebido em</th><th /></tr></thead><tbody>{items.length ? items.map(item => <tr key={item.id}><td>{item.protocol}</td><td>{item.full_name}</td><td>{item.category}</td><td><StatusBadge status={item.status} /></td><td>{formatDate(item.submitted_at)}</td><td><select className="association-inline-status" value={item.status} onChange={e => changeApplicationStatus(item.id, e.target.value)}><option>Pendente</option><option>Em análise</option><option>Correção solicitada</option><option>Aprovado</option><option>Aguardando pagamento</option><option>Ativo</option><option>Recusado</option></select></td></tr>) : <tr><td colSpan="6">Nenhuma filiação pendente.</td></tr>}</tbody></table></div>}
    {section === 'financeiro' && financeSummary && <div className="finance-summary-grid"><div className="association-member-card"><span className="association-kicker">Exercício {financeSummary.year}</span><h2>{money(financeTotals.balance)}</h2><p>Saldo disponível considerando o saldo inicial.</p><div className="finance-summary-lines"><span>Receitas confirmadas <strong>{money(financeTotals.revenue)}</strong></span><span>Despesas confirmadas <strong>{money(financeTotals.expenses)}</strong></span><span>Contas a receber <strong>{money(financeTotals.receivables)}</strong></span><span>Pendências de aprovação <strong>{money(financeTotals.pending)}</strong></span></div></div><div className="association-member-card"><span className="association-kicker">Evolução mensal</span><div className="finance-month-list">{(financeSummary.monthly || []).map(item => <div key={item.month}><span>{item.month}</span><i><b style={{ width: `${Math.min(100, Number(item.revenue || 0) / Math.max(1, Number(financeTotals.revenue || 1)) * 100)}%` }} /></i><strong>{money(Number(item.revenue || 0) - Number(item.expenses || 0))}</strong></div>)}</div></div></div>}
    {(section === 'financeiro' || section === 'pagamentos' || section === 'anuidades') && <div className="association-member-grid"><form className="association-form-card" onSubmit={createFinance}><span className="association-kicker">Novo lançamento</span><h2>Registrar movimentação</h2><div className="association-form-grid"><Field label="Tipo" name="entryType"><select name="entryType" defaultValue="receita"><option value="receita">Receita</option><option value="despesa">Despesa</option></select></Field><Field label="Categoria" name="category" required /><Field label="Descrição" name="description" required /><Field label="Valor" name="amount" type="number" step="0.01" required /><Field label="Data" name="occurredOn" type="date" required /><Field label="Referência" name="reference" /></div><button className="button button-primary" type="submit">Salvar lançamento <ArrowRight size={16} /></button></form><div className="association-table-card"><table className="association-table"><thead><tr><th>Tipo</th><th>Descrição</th><th>Categoria</th><th>Valor</th><th>Data</th><th>Ações</th></tr></thead><tbody>{items.length ? items.map(item => <tr key={item.id}><td>{item.entry_type}</td><td>{item.description}</td><td>{item.category}</td><td>{money(item.amount)}</td><td>{formatDate(item.occurred_on)}</td><td className="finance-row-actions">{item.status === 'Pendente' && <button className="text-link" onClick={() => financeAction(item.id, 'approve')}>Aprovar</button>}{item.status !== 'Cancelado' && <button className="text-link danger-link" onClick={() => financeAction(item.id, 'cancel', { reason: 'Cancelamento solicitado no painel' })}>Cancelar</button>}</td></tr>) : <tr><td colSpan="5">Nenhum lançamento.</td></tr>}</tbody></table></div></div>}
    {section === 'transparencia' && <><div className="association-member-card transparency-admin-intro"><span className="association-kicker">Fluxo de governança</span><h2>Feche, revise e publique com rastreabilidade.</h2><p>O público somente visualiza períodos com snapshot financeiro, revisão, aprovação e publicação concluídos.</p><button className="button button-primary" onClick={closeTransparency}>Fechar competência atual <ArrowRight size={16} /></button></div><div className="association-table-card"><table className="association-table"><thead><tr><th>Competência</th><th>Receitas</th><th>Despesas</th><th>Status</th><th>Publicado em</th><th>Ações</th></tr></thead><tbody>{transparencyPeriods.length ? transparencyPeriods.map(item => <tr key={item.id}><td><strong>{String(item.month).padStart(2, '0')}/{item.year}</strong></td><td>{money(item.revenue)}</td><td>{money(item.expenses)}</td><td><StatusBadge status={item.status} /></td><td>{item.publishedAt ? formatDate(item.publishedAt) : '—'}</td><td className="finance-row-actions">{item.status === 'Fechado' && <button className="text-link" onClick={() => transparencyAction(item.id, 'review')}>Enviar para revisão</button>}{item.status === 'Em revisão' && <button className="text-link" onClick={() => transparencyAction(item.id, 'approve')}>Aprovar</button>}{item.status === 'Aprovado' && <button className="text-link" onClick={() => transparencyAction(item.id, 'publish')}>Publicar</button>}{item.status === 'Publicado' && <a className="text-link" href={`/api/transparency/reports/${item.id}.pdf`} target="_blank" rel="noreferrer">PDF</a>}</td></tr>) : <tr><td colSpan="6">Nenhum período fechado. Feche a competência atual para gerar o primeiro demonstrativo.</td></tr>}</tbody></table></div></>}
    {section === 'comunicados' && <div className="association-member-grid"><form className="association-form-card" onSubmit={createCommunication}><span className="association-kicker">Comunicação institucional</span><h2>Novo comunicado</h2><p className="association-muted">O envio cria um registro histórico e uma notificação privada por destinatário.</p><div className="association-form-grid"><Field label="Título" name="title" required /><Field label="Audiência" name="audience"><select name="audience" defaultValue="Todos"><option>Todos</option><option>Categoria</option><option>Inadimplentes</option><option>Diretoria</option></select></Field><Field label="Categoria (quando aplicável)" name="category" /><Field label="Mensagem" name="body" className="span-2"><textarea name="body" rows="7" required /></Field></div><button className="button button-primary" type="submit">Enviar comunicado <ArrowRight size={16} /></button></form><div className="association-member-card"><span className="association-kicker">Audiências disponíveis</span><div className="member-info-row"><span>Todos os associados ativos</span><strong>Todos</strong></div><div className="member-info-row"><span>Categoria específica</span><strong>Categoria</strong></div><div className="member-info-row"><span>Anuidades pendentes ou vencidas</span><strong>Inadimplentes</strong></div><div className="member-info-row"><span>Usuários da diretoria</span><strong>Diretoria</strong></div></div></div>}
    {['eventos', 'noticias', 'documentos'].includes(section) && <div className="association-member-grid"><form className="association-form-card" onSubmit={createContent}><span className="association-kicker">Publicação</span><h2>Novo conteúdo</h2><div className="association-form-grid"><Field label="Título" name="title" required /><Field label="Tipo" name="contentType"><select name="contentType" defaultValue={section === 'eventos' ? 'evento' : section === 'noticias' ? 'noticia' : 'documento'}><option value="evento">Evento</option><option value="noticia">Notícia</option><option value="documento">Documento</option></select></Field><Field label="Status" name="status"><select name="status" defaultValue="Rascunho"><option>Rascunho</option><option>Publicado</option></select></Field><Field label="Data do evento" name="startsAt" type="datetime-local" /><Field label="Texto" name="body" className="span-2"><textarea name="body" rows="5" /></Field></div><button className="button button-primary" type="submit">Salvar conteúdo <ArrowRight size={16} /></button></form><div className="association-table-card"><table className="association-table"><thead><tr><th>Título</th><th>Status</th><th>Publicado em</th></tr></thead><tbody>{items.length ? items.map(item => <tr key={item.id}><td>{item.title}</td><td><StatusBadge status={item.status} /></td><td>{formatDate(item.published_at)}</td></tr>) : <tr><td colSpan="3">Nenhum conteúdo cadastrado.</td></tr>}</tbody></table></div></div>}
    {(section === 'usuarios' || section === 'permissoes') && <div className="association-table-card"><table className="association-table"><thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Status</th></tr></thead><tbody>{items.length ? items.map(item => <tr key={item.user_id}><td>{item.name}</td><td>{item.email}</td><td>{item.role}</td><td>{item.active ? 'Ativo' : 'Inativo'}</td></tr>) : <tr><td colSpan="4">Nenhum usuário administrativo.</td></tr>}</tbody></table><p className="association-muted">A criação de novas contas administrativas é feita pelo comando operacional seguro do servidor; a diretoria pode revisar perfis e desativar acessos.</p></div>}
    {section === 'auditoria' && <div className="association-table-card"><table className="association-table"><thead><tr><th>Data</th><th>Usuário</th><th>Ação</th><th>Entidade</th><th>Perfil</th></tr></thead><tbody>{items.length ? items.map(item => <tr key={item.id}><td>{new Date(item.created_at).toLocaleString('pt-BR')}</td><td>{item.name || item.email || '—'}</td><td>{item.action}</td><td>{item.entity_type} #{item.entity_id || '—'}</td><td>{item.role || '—'}</td></tr>) : <tr><td colSpan="5">Nenhum registro de auditoria.</td></tr>}</tbody></table></div>}
    {(section === 'diretoria' || section === 'configuracoes') && <div className="association-member-card"><span className="association-kicker">Módulo preparado</span><h2>Configuração institucional</h2><p>Este espaço está integrado à governança administrativa e será ampliado com os dados oficiais da diretoria.</p></div>}
  </Shell>
}
