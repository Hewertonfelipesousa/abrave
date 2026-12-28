import { useEffect, useMemo, useState } from 'react'
import { AssociationSignupPage, AssociationAdminPage, AdminPortalPage, MemberAssociationPage, DigitalAssociationCardPage } from './association'
import {
  ArrowRight, ArrowUpRight, BarChart3, BadgeCheck, Bell, Building2, CalendarDays, CheckCircle2,
  ChevronRight, CircleDollarSign, ClipboardList, Clock3, CreditCard, Download, Eye, ExternalLink,
  FileText, Images, Landmark, LineChart, LockKeyhole, Mail, MapPin, Menu,
  Newspaper, Phone, QrCode, Receipt, Search, Settings, ShieldCheck, UserCheck,
  UserRound, UsersRound, WalletCards, X
} from 'lucide-react'

const logo = '/assets/abrave-logo.png'

const publicNav = [
  { label: 'Início', path: '/' },
  { label: 'Quem somos', path: '/quem-somos' },
  { label: 'Diretoria', path: '/diretoria' },
  { label: 'Notícias', path: '/noticias' },
  { label: 'Eventos', path: '/eventos' },
  { label: 'Transparência', path: '/transparencia' },
]

const news = [
  { category: 'Conteúdo oficial', date: 'Data a cadastrar', title: 'Título da notícia oficial', excerpt: 'Resumo oficial da notícia a ser publicado pela equipe autorizada da ABRAVE.', image: 'https://images.unsplash.com/photo-1553284965-83fd3e82fa5a?auto=format&fit=crop&w=1000&q=80' },
  { category: 'Conteúdo oficial', date: 'Data a cadastrar', title: 'Segunda notícia oficial', excerpt: 'Resumo oficial do conteúdo a ser publicado pela equipe autorizada da ABRAVE.', image: 'https://images.unsplash.com/photo-1534773728080-33d31da27ae5?auto=format&fit=crop&w=1000&q=80' },
  { category: 'Conteúdo oficial', date: 'Data a cadastrar', title: 'Terceira notícia oficial', excerpt: 'Resumo oficial do conteúdo a ser publicado pela equipe autorizada da ABRAVE.', image: 'https://images.unsplash.com/photo-1474511320723-9a56873867b5?auto=format&fit=crop&w=1000&q=80' },
]

const events = [
  { day: '--', month: '---', title: 'Evento oficial a cadastrar', place: 'Local oficial a cadastrar', time: 'Horário a cadastrar', tag: 'Agenda' },
  { day: '--', month: '---', title: 'Segundo evento oficial a cadastrar', place: 'Local oficial a cadastrar', time: 'Horário a cadastrar', tag: 'Agenda' },
  { day: '--', month: '---', title: 'Terceiro evento oficial a cadastrar', place: 'Local oficial a cadastrar', time: 'Horário a cadastrar', tag: 'Agenda' },
]

function usePublicContent(type) {
  const [items, setItems] = useState([])
  const [state, setState] = useState({ loading: true, error: '' })
  useEffect(() => {
    let active = true
    setState({ loading: true, error: '' })
    fetch(`/api/content/public?type=${type}`).then(async response => {
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'Não foi possível carregar o conteúdo.')
      if (active) setItems(payload.items || [])
    }).catch(error => { if (active) setState({ loading: false, error: error.message }) }).finally(() => { if (active) setState(current => ({ ...current, loading: false })) })
    return () => { active = false }
  }, [type])
  return { items, ...state }
}

function contentDate(value) { return value ? new Date(value).toLocaleDateString('pt-BR') : 'Data oficial a cadastrar' }

const directors = [
  { name: 'Nome oficial a cadastrar', role: 'Presidente', initials: '—' },
  { name: 'Nome oficial a cadastrar', role: 'Vice-presidente', initials: '—' },
  { name: 'Nome oficial a cadastrar', role: 'Diretor(a) financeiro(a)', initials: '—' },
  { name: 'Nome oficial a cadastrar', role: 'Diretor(a) de relações institucionais', initials: '—' },
]

function navigate(path) {
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function ActionButton({ children, onClick, variant = 'primary', icon: Icon = ArrowRight, type = 'button', full = false }) {
  return <button type={type} className={`button button-${variant} ${full ? 'button-full' : ''}`} onClick={onClick}>{children}{Icon && <Icon size={16} strokeWidth={2.2} />}</button>
}

function Eyebrow({ children, light = false }) {
  return <div className={`eyebrow ${light ? 'eyebrow-light' : ''}`}><span className="eyebrow-dot" />{children}</div>
}

function Header() {
  const [open, setOpen] = useState(false)
  const path = window.location.pathname
  const isPrivate = path.startsWith('/associado') || path.startsWith('/carteirinha') || path.startsWith('/admin')
  const items = isPrivate ? [] : publicNav
  return <>
    <header className={`site-header ${isPrivate ? 'site-header-private' : ''}`}>
      <div className="header-inner">
        <button className="brand" onClick={() => navigate('/')} aria-label="Ir para início">
          <img src={logo} alt="ABRAVE" />
          <span><strong>ABRAVE</strong><small>Associação Brasileira de Vaqueiros</small></span>
        </button>
        <nav className={`main-nav ${open ? 'main-nav-open' : ''}`} aria-label="Navegação principal">
          {items.map(item => <button key={item.path} className={path === item.path ? 'nav-active' : ''} onClick={() => { navigate(item.path); setOpen(false) }}>{item.label}</button>)}
          {open && <button className="mobile-nav-link" onClick={() => { navigate('/galeria'); setOpen(false) }}>Galeria</button>}
        </nav>
        <div className="header-actions">
          <button className="login-link" onClick={() => navigate('/login')}><LockKeyhole size={15} /> Entrar</button>
          <ActionButton onClick={() => navigate('/associe-se')} icon={ArrowRight}>Associe-se</ActionButton>
          <button className="menu-toggle" onClick={() => setOpen(!open)} aria-label={open ? 'Fechar menu' : 'Abrir menu'}>{open ? <X size={22} /> : <Menu size={22} />}</button>
        </div>
      </div>
    </header>
    <div className="mobile-rail"><span>ABRAVE</span><span>Instituição que representa</span><span>desde 2012</span></div>
  </>
}

function Footer() {
  return <footer className="site-footer">
    <div className="footer-top container">
    <div className="footer-brand"><img src={logo} alt="Logo ABRAVE" /><p>Representar, organizar e fortalecer quem vive a cultura do vaqueiro e empreende em torno dela.</p><div className="socials"><span><Images size={17} /></span><span><Mail size={17} /></span><span><Phone size={17} /></span></div></div>
      <div className="footer-column"><span className="footer-label">Institucional</span><button onClick={() => navigate('/quem-somos')}>Quem somos</button><button onClick={() => navigate('/historia')}>História da ABRAVE</button><button onClick={() => navigate('/missao-valores')}>Missão, visão e valores</button><button onClick={() => navigate('/diretoria')}>Diretoria</button><button onClick={() => navigate('/estatuto')}>Estatuto</button></div>
      <div className="footer-column"><span className="footer-label">Participe</span><button onClick={() => navigate('/associe-se')}>Associe-se</button><button onClick={() => navigate('/associados')}>Associados</button><button onClick={() => navigate('/login')}>Área do associado</button><button onClick={() => navigate('/transparencia')}>Transparência</button><button onClick={() => navigate('/contato')}>Contato</button></div>
      <div className="footer-contact"><span className="footer-label">Fale com a ABRAVE</span><p><strong>ABRAVE — Associação Brasileira de Vaqueiros e Empresários</strong></p><p><Mail size={15} /> contato@abrave.org.br</p><p><Phone size={15} /> (83) 9981-1622</p><p><MapPin size={15} /> R. Capitão Antônio Vicente, 209 B · CEP 58.500-000</p><p><MapPin size={15} /> Monteiro · Paraíba</p></div>
    </div>
    <div className="footer-bottom"><div className="container"><span>© 2026 ABRAVE. Todos os direitos reservados.</span><span>Protótipo demonstrativo · Dados fictícios</span></div></div>
  </footer>
}

function PublicLayout({ children }) {
  return <><Header /><main>{children}</main><Footer /></>
}

function SectionHeading({ eyebrow, title, text, action, light = false }) {
  return <div className={`section-heading ${light ? 'section-heading-light' : ''}`}><div><Eyebrow light={light}>{eyebrow}</Eyebrow><h2>{title}</h2>{text && <p>{text}</p>}</div>{action && <button className="text-link" onClick={action.onClick}>{action.label}<ArrowRight size={17} /></button>}</div>
}

function HomePage() {
  const newsContent = usePublicContent('noticia')
  const eventContent = usePublicContent('evento')
  const homeNews = newsContent.items.slice(0, 3)
  const homeEvents = eventContent.items.slice(0, 3)
  return <PublicLayout>
    <section className="hero-section">
      <div className="hero-backdrop" />
      <div className="container hero-grid">
        <div className="hero-copy"><Eyebrow light>Representação · tradição · futuro</Eyebrow><h1>A tradição que nos move.<br /><em>A organização que nos fortalece.</em></h1><p className="hero-lead">A apresentação institucional oficial da ABRAVE será publicada nesta área após validação da associação.</p><div className="hero-actions"><ActionButton onClick={() => navigate('/associe-se')}>Faça parte da ABRAVE</ActionButton><button className="hero-secondary" onClick={() => navigate('/quem-somos')}>Conheça a associação <ArrowRight size={17} /></button></div><div className="hero-proof"><div><strong>Representar</strong><span>voz institucional</span></div><div><strong>Organizar</strong><span>rede associativa</span></div><div><strong>Fortalecer</strong><span>cultura e negócios</span></div></div></div>
        <div className="hero-visual"><div className="hero-image-wrap"><img src="https://images.unsplash.com/photo-1553284965-83fd3e82fa5a?auto=format&fit=crop&w=1200&q=85" alt="Cavalo em campo aberto" /><div className="hero-image-overlay" /></div><div className="hero-stamp"><span>ABRAVE</span><strong>Vaqueiros<br />do Brasil</strong><small>desde 2012</small></div><div className="hero-note"><span className="note-line" /><div><strong>Representar é estar presente.</strong><span>Na pista, no campo e nas decisões.</span></div></div></div>
      </div>
      <div className="hero-bottom container"><span>Associação Brasileira de Vaqueiros</span><span className="scroll-cue"><span />Role para conhecer</span></div>
    </section>

    <section className="intro-section container"><div className="intro-mark">“</div><div className="intro-copy"><Eyebrow>Nosso compromisso</Eyebrow><h2>Um movimento feito por quem conhece o chão.</h2><p>Esta área está preparada para receber a apresentação institucional oficial da ABRAVE, conforme texto aprovado pela associação.</p><button className="text-link" onClick={() => navigate('/quem-somos')}>Conheça a associação <ArrowRight size={17} /></button></div><div className="intro-side"><div className="vertical-rule" /><span>01 / 03</span><strong>Presença<br />que gera<br />confiança.</strong></div></section>

    <section className="numbers-section"><div className="container"><SectionHeading eyebrow="ABRAVE em números" title="Informação institucional organizada." text="Os indicadores oficiais serão cadastrados e publicados pelo painel administrativo." light /><div className="number-grid"><div className="number-card"><span>01</span><strong>A cadastrar</strong><p>Total oficial de associados</p></div><div className="number-card number-card-featured"><span>02</span><strong>A cadastrar</strong><p>Estados ou regiões alcançados</p><div className="number-card-mark">ABRAVE</div></div><div className="number-card"><span>03</span><strong>A cadastrar</strong><p>Tempo oficial de atuação</p></div></div></div></section>

    <section className="news-section container"><SectionHeading eyebrow="Da nossa rede" title="Acontece na ABRAVE" text="Informação, encontros e histórias de quem faz a diferença." action={{ label: 'Ver todas as notícias', onClick: () => navigate('/noticias') }} /><div className="news-grid">{newsContent.loading ? <div className="association-data-state"><p>Carregando notícias publicadas...</p></div> : newsContent.error ? <div className="association-alert">{newsContent.error}</div> : homeNews.length ? homeNews.map((item, index) => <article className={`news-card ${index === 0 ? 'news-card-large' : ''}`} key={item.id}><div className="news-image">{item.image_url && <img src={item.image_url} alt="" />}<span>{item.category || 'Notícia'}</span></div><div className="news-body"><span className="card-date">{contentDate(item.published_at)}</span><h3>{item.title}</h3><p>{item.body || 'Conteúdo oficial publicado pela ABRAVE.'}</p><button className="icon-link" onClick={() => navigate('/noticias')} aria-label={`Ler ${item.title}`}><ArrowUpRight /></button></div></article>) : <div className="association-data-state"><p>Nenhuma notícia oficial publicada.</p></div>}</div></section>

    <section className="home-events container"><SectionHeading eyebrow="Agenda pública" title="Próximos eventos" text="A agenda oficial será publicada pela equipe autorizada da ABRAVE." action={{ label: 'Ver agenda', onClick: () => navigate('/eventos') }} /><div className="home-event-grid">{eventContent.loading ? <div className="association-data-state"><p>Carregando agenda publicada...</p></div> : homeEvents.length ? homeEvents.map(event => <div className="home-event-card" key={event.id}><div className="event-date"><strong>{event.starts_at ? new Date(event.starts_at).getDate() : '--'}</strong><span>{event.starts_at ? new Date(event.starts_at).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') : '---'}</span></div><div><span className="event-tag">{event.event_status || 'Agenda'}</span><h3>{event.title}</h3><p><MapPin size={14} />{event.location || 'Local oficial a cadastrar'}</p></div></div>) : <div className="association-data-state"><p>Nenhum evento oficial publicado.</p></div>}</div></section>
    <section className="partners-strip"><div className="container"><SectionHeading eyebrow="Parcerias" title="Parceiros e patrocinadores" text="Marcas e instituições parceiras serão exibidas somente após cadastro e autorização." /><div className="partner-placeholders"><span>LOGO A CADASTRAR</span><span>LOGO A CADASTRAR</span><span>LOGO A CADASTRAR</span><span>LOGO A CADASTRAR</span></div></div></section>
    <section className="membership-strip"><div className="container membership-grid"><div><Eyebrow light>Seu próximo passo</Eyebrow><h2>Faça parte de quem<br /><em>faz acontecer.</em></h2></div><div><p>Associe-se à ABRAVE, tenha acesso à sua carteirinha digital e acompanhe de perto as oportunidades da nossa rede.</p><ActionButton onClick={() => navigate('/associe-se')}>Quero me associar</ActionButton></div></div></section>
  </PublicLayout>
}

function AboutPage() {
  return <PublicLayout><div className="inner-hero"><div className="container"><Eyebrow light>Quem somos</Eyebrow><h1>Uma voz nacional<br /><em>com raízes profundas.</em></h1><p>Organização, pertencimento e futuro para a cultura do vaqueiro.</p></div></div><section className="container story-section"><div className="story-lead"><Eyebrow>História oficial</Eyebrow><h2>Uma apresentação institucional pronta para receber o conteúdo aprovado.</h2></div><div className="story-copy"><p>O texto oficial sobre a ABRAVE será cadastrado pela equipe autorizada e publicado nesta página.</p><p>A estrutura já está preparada para receber história, atuação, documentos e demais informações institucionais.</p><div className="story-signature"><span /><strong>Conteúdo oficial a cadastrar.</strong></div></div></section><section className="values-section"><div className="container"><SectionHeading eyebrow="O que nos guia" title="Princípios que viram atitude." /><div className="values-grid"><div><span>01</span><ShieldCheck /><h3>Representação</h3><p>Texto oficial a cadastrar.</p></div><div><span>02</span><UsersRound /><h3>Pertencimento</h3><p>Texto oficial a cadastrar.</p></div><div><span>03</span><BarChart3 /><h3>Desenvolvimento</h3><p>Texto oficial a cadastrar.</p></div></div></div></section></PublicLayout>
}

function OfficialField({ label, children = 'Conteúdo oficial a cadastrar' }) {
  return <div className="official-field"><span>{label}</span><strong>{children}</strong><small>Campo preparado para publicação pelo painel administrativo.</small></div>
}

function HistoryPage() {
  return <PublicLayout><div className="page-heading container"><Eyebrow>História da ABRAVE</Eyebrow><h1>Uma história que<br /><em>será contada aqui.</em></h1><p>Esta página está pronta para receber a linha do tempo oficial da associação.</p></div><section className="container official-layout"><div className="official-intro"><ShieldCheck size={25} /><h2>Conteúdo institucional em preparação.</h2><p>A diretoria poderá cadastrar a história, os marcos e os documentos de fundação da ABRAVE pelo painel administrativo.</p></div><div className="official-fields"><OfficialField label="Ano de fundação" /><OfficialField label="Marco inicial" /><OfficialField label="Linha do tempo" /><OfficialField label="Texto oficial da história" /></div></section></PublicLayout>
}

function MissionValuesPage() {
  const cards = [['Missão', ShieldCheck], ['Visão', Landmark], ['Valores', UsersRound]]
  return <PublicLayout><div className="inner-hero"><div className="container"><Eyebrow light>Diretrizes institucionais</Eyebrow><h1>O que orienta<br /><em>a ABRAVE.</em></h1><p>Missão, visão e valores oficiais em uma apresentação clara e pública.</p></div></div><section className="container mission-grid">{cards.map(([label, Icon], index) => <article className="mission-card" key={label}><span>0{index + 1}</span><Icon size={24} /><h2>{label}</h2><p>Texto oficial de {label.toLowerCase()} a cadastrar.</p><button className="text-link" onClick={() => navigate('/contato')}>Solicitar atualização <ArrowRight size={15} /></button></article>)}</section></PublicLayout>
}

function StatutePage() {
  return <PublicLayout><div className="page-heading container"><Eyebrow>Documento institucional</Eyebrow><h1>Estatuto<br /><em>da ABRAVE.</em></h1><p>O documento oficial será disponibilizado nesta página após cadastro e aprovação.</p></div><section className="container statute-card"><div className="statute-icon"><FileText size={28} /></div><div><Eyebrow>Publicação oficial</Eyebrow><h2>Estatuto social</h2><p>PDF oficial a cadastrar. A publicação deverá respeitar as regras de transparência e a versão aprovada pela associação.</p><button className="download-button" disabled><Download size={16} /> PDF ainda não cadastrado</button></div></section></PublicLayout>
}

function AssociatesPage() {
  return <PublicLayout><div className="inner-hero"><div className="container"><Eyebrow light>Privacidade e associação</Eyebrow><h1>Associados com<br /><em>respeito à privacidade.</em></h1><p>A ABRAVE não exibirá uma lista pública de associados sem autorização e base legal adequada.</p></div></div><section className="container privacy-layout"><div><Eyebrow>Regra pública</Eyebrow><h2>Dados pessoais não ficam expostos.</h2><p>Esta página está preparada para publicar somente informações institucionais autorizadas, como números agregados, categorias ou reconhecimentos previamente aprovados.</p></div><div className="privacy-card"><ShieldCheck size={25} /><strong>Portal preparado para LGPD</strong><p>Nome, CPF, telefone, endereço, situação financeira e documentos permanecem em área protegida do associado.</p><button className="text-link" onClick={() => navigate('/contato')}>Falar com a ABRAVE <ArrowRight size={15} /></button></div></section></PublicLayout>
}

function ContactPage() {
  const [sent, setSent] = useState(false)
  return <PublicLayout><div className="page-heading container"><Eyebrow>Fale com a ABRAVE</Eyebrow><h1>Estamos prontos<br /><em>para ouvir você.</em></h1><p>Use os canais oficiais ou envie uma mensagem demonstrativa pelo formulário.</p></div><section className="container contact-layout"><div className="contact-info"><div><Phone size={19} /><span>Telefone oficial</span><strong>(83) 9981-1622</strong></div><div><MapPin size={19} /><span>Endereço oficial</span><strong>R. Capitão Antônio Vicente, 209 B<br />CEP 58.500-000 · Monteiro — PB</strong></div><div><Mail size={19} /><span>E-mail</span><strong>Contato oficial a cadastrar</strong></div></div><div className="form-card contact-card">{sent ? <div className="success-state"><div className="success-icon"><CheckCircle2 size={30} /></div><Eyebrow>Mensagem registrada</Eyebrow><h2>Obrigado pelo<br /><em>contato.</em></h2><p>Este formulário é demonstrativo e ainda não envia mensagens para a equipe.</p><ActionButton onClick={() => setSent(false)}>Enviar outra mensagem</ActionButton></div> : <form onSubmit={(e) => { e.preventDefault(); setSent(true) }}><div className="form-card-head"><div><Eyebrow>Formulário de contato</Eyebrow><h2>Como podemos ajudar?</h2></div></div><div className="form-grid"><label>Nome *<input required placeholder="Seu nome" /></label><label>E-mail *<input required type="email" placeholder="voce@email.com" /></label><label className="span-2">Assunto *<select required defaultValue=""><option value="" disabled>Selecione um assunto</option><option>Informações institucionais</option><option>Associação</option><option>Eventos</option><option>Outro</option></select></label><label className="span-2">Mensagem *<textarea required placeholder="Escreva sua mensagem" rows="5" /></label></div><ActionButton type="submit" full>Enviar mensagem</ActionButton><p className="form-demo-note"><LockKeyhole size={14} /> Protótipo demonstrativo · nenhum dado é enviado.</p></form>}</div></section></PublicLayout>
}

function DirectorsPage() {
  return <PublicLayout><div className="page-heading container"><Eyebrow>Gestão ABRAVE</Eyebrow><h1>Quem conduz<br /><em>o nosso caminho.</em></h1><p>Os nomes e cargos oficiais serão cadastrados e publicados pela diretoria autorizada.</p></div><section className="container director-layout"><div className="director-note"><div className="director-note-line" /><p>“A mensagem oficial da diretoria será publicada nesta área.”</p><span>Declaração oficial a cadastrar</span></div><div className="director-grid">{directors.map((director, index) => <div className={`director-card ${index === 0 ? 'director-card-main' : ''}`} key={`${director.role}-${index}`}><div className="director-avatar"><span>{director.initials}</span>{index === 0 && <BadgeCheck size={17} />}</div><span>{director.role}</span><h3>{director.name}</h3><button className="circle-arrow"><ArrowUpRight size={17} /></button></div>)}</div></section><section className="board-strip"><div className="container board-inner"><Building2 size={28} /><div><Eyebrow>Governança</Eyebrow><h2>Transparência começa dentro de casa.</h2></div><button className="text-link" onClick={() => navigate('/transparencia')}>Acessar portal da transparência <ArrowRight size={17} /></button></div></section></PublicLayout>
}

function SignupPage() {
  const [done, setDone] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  function submit(e) { e.preventDefault(); setSubmitted(true); setTimeout(() => setDone(true), 500) }
  return <PublicLayout><div className="page-heading compact-heading container"><Eyebrow>Faça parte</Eyebrow><h1>Seu lugar na rede<br /><em>começa aqui.</em></h1><p>Preencha seus dados. Ao concluir, você receberá a cobrança demonstrativa da anuidade por PIX.</p></div><section className="container signup-layout"><div className="signup-steps"><div className="signup-step active"><span>01</span><div><strong>Seus dados</strong><small>Informações pessoais e contato</small></div></div><div className="signup-step"><span>02</span><div><strong>PIX demonstrativo</strong><small>Confirmação da anuidade</small></div></div><div className="signup-step"><span>03</span><div><strong>Acesso liberado</strong><small>Sua área do associado</small></div></div><div className="signup-help"><ShieldCheck size={19} /><p>Seus dados serão tratados conforme a política de privacidade da ABRAVE.</p></div></div><div className="form-card">{!done ? <form onSubmit={submit}><div className="form-card-head"><div><Eyebrow>Cadastro de associado</Eyebrow><h2>Vamos começar.</h2></div><span className="required-note">* campos obrigatórios</span></div><div className="form-grid"><label>Nome completo *<input required placeholder="Digite seu nome completo" /></label><label>CPF *<input required placeholder="000.000.000-00" /></label><label>E-mail *<input required type="email" placeholder="voce@email.com" /></label><label>Celular *<input required placeholder="(00) 00000-0000" /></label><label className="span-2">Cidade e estado *<input required placeholder="Ex.: Petrolina — PE" /></label><label className="span-2">Como você se relaciona com a vaquejada? *<select required defaultValue=""><option value="" disabled>Selecione uma opção</option><option>Vaqueiro</option><option>Organizador de eventos</option><option>Empresário ou parceiro</option><option>Entusiasta da cultura</option></select></label></div><label className="check-label"><input type="checkbox" required /> <span>Li e concordo com os termos de associação e a política de privacidade.</span></label><ActionButton type="submit" full>{submitted ? 'Preparando sua adesão...' : 'Continuar para o PIX'}</ActionButton><p className="form-demo-note"><LockKeyhole size={14} /> Protótipo demonstrativo · nenhum dado é enviado.</p></form> : <div className="success-state"><div className="success-icon"><CheckCircle2 size={30} /></div><Eyebrow>Cadastro recebido</Eyebrow><h2>Agora é só confirmar<br /><em>sua adesão.</em></h2><p>Geramos uma cobrança PIX demonstrativa para você visualizar o próximo passo.</p><div className="pix-preview"><div className="pix-code"><QrCode size={78} /><span>PIX ABRAVE</span></div><div><span className="card-date">Valor da anuidade</span><strong>R$ 180,00</strong><p>Vencimento: 20/12/2026</p></div></div><ActionButton onClick={() => navigate('/login')}>Acessar minha área</ActionButton></div>}</div></section></PublicLayout>
}

function NewsPage() {
  const { items, loading, error } = usePublicContent('noticia')
  return <PublicLayout><div className="page-heading container"><Eyebrow>Informação e movimento</Eyebrow><h1>O que acontece<br /><em>na nossa rede.</em></h1><p>Notícias publicadas e autorizadas pela equipe da ABRAVE.</p></div><section className="container listing-section">{loading ? <div className="association-data-state"><p>Carregando notícias...</p></div> : error ? <div className="association-alert">{error}</div> : items.length ? <div className="news-grid news-grid-list">{items.map(item => <article className="news-card" key={item.id}><div className="news-image">{item.image_url && <img src={item.image_url} alt="" />}<span>{item.category || 'Notícia'}</span></div><div className="news-body"><span className="card-date">{contentDate(item.published_at)}</span><h3>{item.title}</h3><p>{item.body || 'Conteúdo oficial da ABRAVE.'}</p>{item.video_url && <a className="text-link" href={item.video_url} target="_blank" rel="noreferrer">Assistir vídeo <ExternalLink size={15} /></a>}</div></article>)}</div> : <div className="association-data-state"><p>Nenhuma notícia oficial publicada.</p></div>}</section></PublicLayout>
}

function EventsPage() {
  const { items, loading, error } = usePublicContent('evento')
  return <PublicLayout><div className="inner-hero inner-hero-events"><div className="container"><Eyebrow light>Agenda ABRAVE</Eyebrow><h1>Onde a rede<br /><em>se encontra.</em></h1><p>Eventos publicados e autorizados pela equipe da ABRAVE.</p></div></div><section className="container event-section"><SectionHeading eyebrow="Próximos encontros" title="Marque na agenda." text="Acompanhe os próximos momentos oficiais de conexão da ABRAVE." />{loading ? <div className="association-data-state"><p>Carregando agenda...</p></div> : error ? <div className="association-alert">{error}</div> : items.length ? <div className="events-list">{items.map(event => <article className="event-row" key={event.id}><div className="event-date"><strong>{event.starts_at ? new Date(event.starts_at).getDate() : '--'}</strong><span>{event.starts_at ? new Date(event.starts_at).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') : '---'}</span></div><div className="event-info"><span className="event-tag">{event.event_status || 'Agenda'}</span><h3>{event.title}</h3><p><MapPin size={15} />{event.location || 'Local oficial a cadastrar'}</p></div><div className="event-time"><Clock3 size={16} />{event.starts_at ? new Date(event.starts_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'Horário a cadastrar'}</div>{event.registration_url && <a className="circle-arrow" href={event.registration_url} target="_blank" rel="noreferrer"><ArrowRight size={17} /></a>}</article>)}</div> : <div className="association-data-state"><p>Nenhum evento oficial publicado.</p></div>}</section></PublicLayout>
}

function GalleryPage() {
  const gallery = [
    ['Encontro de associados', 'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1000&q=80'],
    ['Cultura em movimento', 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=1000&q=80'],
    ['Trabalho e tradição', 'https://images.unsplash.com/photo-1464278533981-50106e6176b1?auto=format&fit=crop&w=1000&q=80'],
    ['Nosso território', 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1000&q=80'],
    ['Futuro da vaquejada', 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1000&q=80'],
    ['Rede que aproxima', 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1000&q=80'],
  ]
  return <PublicLayout><div className="page-heading container"><Eyebrow>Galeria ABRAVE</Eyebrow><h1>Imagens de uma cultura<br /><em>que segue viva.</em></h1><p>Registros de encontros, pessoas e paisagens que fazem parte da nossa história.</p></div><section className="container gallery-grid">{gallery.map(([title, image], index) => <figure className={`gallery-item gallery-item-${index + 1}`} key={title}><img src={image} alt={title} /><figcaption><span>{title}</span><ArrowUpRight size={18} /></figcaption></figure>)}</section></PublicLayout>
}

function TransparencyPage() {
  const currentYear = new Date().getFullYear()
  const [year, setYear] = useState(currentYear)
  const [month, setMonth] = useState('')
  const [data, setData] = useState({ periods: [], documents: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setLoading(true)
    const query = new URLSearchParams({ year: String(year) })
    if (month) query.set('month', month)
    fetch(`/api/transparency?${query.toString()}`).then(async response => {
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'Não foi possível carregar a transparência.')
      if (active) { setData(payload); setError('') }
    }).catch(requestError => { if (active) setError(requestError.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [year, month])
  const selected = data.periods[0]
  const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
  return <PublicLayout><div className="transparency-hero"><div className="container transparency-hero-inner"><div><Eyebrow light>Prestação de contas</Eyebrow><h1>Transparência para<br /><em>construir confiança.</em></h1><p>Informação consolidada, aprovada e publicada pela ABRAVE, sem exposição de dados pessoais.</p></div><div className="transparency-seal"><Landmark size={30} /><span>Portal oficial</span><strong>ABRAVE</strong><small>dados aprovados</small></div></div></div><section className="container transparency-section"><div className="transparency-toolbar"><div><Eyebrow>Consulta pública</Eyebrow><h2>Demonstrativos financeiros</h2><p>Somente períodos fechados, revisados e aprovados são exibidos.</p></div><div className="transparency-filters"><label>Ano<select value={year} onChange={event => setYear(Number(event.target.value))}><option>{currentYear}</option><option>{currentYear - 1}</option><option>{currentYear - 2}</option></select></label><label>Mês<select value={month} onChange={event => setMonth(event.target.value)}><option value="">Todos</option>{months.map((label, index) => <option key={label} value={index + 1}>{label}</option>)}</select></label></div></div>{error && <div className="association-alert">{error}</div>}{loading ? <div className="association-data-state"><p>Carregando demonstrativos publicados...</p></div> : selected ? <><div className="transparency-metrics"><div><span>Receitas no período</span><strong>{moneyPublic(selected.revenue)}</strong><small>Receitas confirmadas</small></div><div><span>Despesas no período</span><strong>{moneyPublic(selected.expenses)}</strong><small>Despesas confirmadas</small></div><div><span>Saldo consolidado</span><strong>{moneyPublic(selected.balance)}</strong><small className={selected.balance >= 0 ? 'positive' : ''}>{selected.entries} lançamentos consolidados</small></div></div><div className="transparency-table-card"><div className="table-head"><div><h3>{String(selected.month).padStart(2, '0')}/{selected.year}</h3><p>Período aprovado e publicado em {new Date(selected.publishedAt).toLocaleDateString('pt-BR')}.</p></div><a className="download-button" href={`/api/transparency/reports/${selected.id}.pdf`} target="_blank" rel="noreferrer"><Download size={16} /> Baixar PDF</a></div><table><thead><tr><th>Categoria</th><th>Tipo</th><th>Valor</th></tr></thead><tbody>{selected.categories.length ? selected.categories.map(item => <tr key={`${item.entryType}-${item.category}`}><td>{item.category}</td><td>{item.entryType === 'receita' ? 'Receita' : 'Despesa'}</td><td>{moneyPublic(item.amount)}</td></tr>) : <tr><td colSpan="3">Nenhum lançamento no período aprovado.</td></tr>}</tbody></table></div></> : <div className="transparency-table-card"><div className="association-data-state"><p>Nenhum período publicado para os filtros selecionados.</p></div></div>}<div className="transparency-table-card transparency-documents"><div className="table-head"><div><h3>Documentos autorizados</h3><p>Materiais institucionais publicados pela equipe responsável.</p></div></div>{data.documents.length ? <table><tbody>{data.documents.map(item => <tr key={`${item.documentType}-${item.id}`}><td><FileText size={17} />{item.title}</td><td>{item.documentType}</td><td>{new Date(item.publishedAt).toLocaleDateString('pt-BR')}</td></tr>)}</tbody></table> : <p className="association-muted">Nenhum documento público cadastrado.</p>}</div></section></PublicLayout>
}

function moneyPublic(value) {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function LoginPage() {
  const query = new URLSearchParams(window.location.search)
  const isAdminLogin = query.get('admin') === '1'
  const [mode, setMode] = useState(isAdminLogin ? 'login' : query.get('first') ? 'first' : query.get('reset') ? 'reset' : 'login')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    const values = Object.fromEntries(new FormData(event.currentTarget))
    try {
      const endpoint = mode === 'first' ? '/api/member/account' : mode === 'reset' ? '/api/auth/request-password-reset' : '/api/auth/sign-in/email'
      const body = mode === 'first' ? { cpf: values.cpf, email: values.email, password: values.password } : mode === 'reset' ? { email: values.email, redirectTo: `${window.location.origin}/login` } : { email: values.email, password: values.password, rememberMe: true }
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(body) })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'Não foi possível concluir a operação.')
      if (mode === 'login') go(isAdminLogin ? '/admin' : '/associado')
      else { setMessage(mode === 'first' ? 'Acesso criado. Entre com seu e-mail e senha.' : 'Se o e-mail estiver cadastrado, você receberá as instruções de recuperação.') ; setMode('login') }
    } catch (requestError) { setError(requestError.message) } finally { setBusy(false) }
  }
  const heading = mode === 'first' ? 'Crie seu primeiro acesso.' : mode === 'reset' ? 'Recupere sua senha.' : isAdminLogin ? 'Acesso da diretoria.' : 'Bem-vindo de volta.'
  return <div className="auth-page"><div className="auth-aside"><button className="auth-brand" onClick={() => navigate('/')}><img src={logo} alt="ABRAVE" /></button><div className="auth-aside-copy"><Eyebrow light>Área reservada</Eyebrow><h1>O que é seu,<br /><em>mais perto.</em></h1><p>Acesse sua área para acompanhar sua associação, carteirinha e oportunidades da rede ABRAVE.</p></div><span className="auth-aside-foot">ABRAVE · Associação Brasileira de Vaqueiros</span></div><div className="auth-form-wrap"><button className="back-link" onClick={() => navigate('/')}><ChevronRight size={16} className="back-chevron" /> Voltar ao site</button><div className="auth-form"><div className="auth-form-heading"><Eyebrow>{isAdminLogin ? 'Área da diretoria' : 'Área do associado'}</Eyebrow><h2>{heading}</h2><p>{mode === 'first' ? 'Use o CPF e o e-mail já informados no cadastro ativo.' : mode === 'reset' ? 'Enviaremos um link caso exista uma conta correspondente.' : 'Entre com seus dados para acessar sua conta.'}</p></div>{message && <p className="success-message">{message}</p>}{error && <p className="error-message">{error}</p>}<form onSubmit={submit}>{mode === 'first' && <label>CPF<input name="cpf" required placeholder="000.000.000-00" /></label>}<label>E-mail<input name="email" type="email" required placeholder="voce@email.com" /></label>{mode !== 'reset' && <label>Senha<input name="password" type="password" required minLength="8" placeholder="Mínimo de 8 caracteres" /></label>}{mode === 'login' && <div className="form-row-between"><label className="check-label"><input type="checkbox" /> <span>Lembrar de mim</span></label><button type="button" className="forgot-link" onClick={() => setMode('reset')}>Esqueci minha senha</button></div>}<ActionButton type="submit" full>{busy ? 'Aguarde...' : mode === 'first' ? 'Criar meu acesso' : mode === 'reset' ? 'Enviar recuperação' : isAdminLogin ? 'Entrar no painel' : 'Entrar na minha área'}</ActionButton></form><div className="auth-divider"><span>ou</span></div><p className="auth-help">{isAdminLogin ? 'Contas da diretoria são provisionadas pela administração.' : mode === 'login' ? <>Primeiro acesso? <button onClick={() => setMode('first')}>Ative sua conta <ArrowRight size={14} /></button></> : <button onClick={() => setMode('login')}>Voltar ao login <ArrowRight size={14} /></button>}</p><p className="demo-access"><ShieldCheck size={14} /> Sessão individual protegida por autenticação do servidor.</p></div></div></div>
}

function PrivateShell({ children, admin = false, currentUser }) {
  const path = window.location.pathname
  const links = admin ? [{ label: 'Visão geral', path: '/admin', icon: BarChart3 }, { label: 'Associados', path: '/admin/associados', icon: UsersRound }, { label: 'Filiações', path: '/admin/filiacoes', icon: ClipboardList }, { label: 'Anuidades', path: '/admin/anuidades', icon: WalletCards }, { label: 'Pagamentos PIX', path: '/admin/pix', icon: Receipt }, { label: 'Financeiro', path: '/admin/financeiro', icon: CircleDollarSign }, { label: 'Transparência', path: '/admin/transparencia', icon: Landmark }, { label: 'Eventos', path: '/admin/eventos', icon: CalendarDays }, { label: 'Notícias', path: '/admin/noticias', icon: Newspaper }, { label: 'Comunicados', path: '/admin/comunicados', icon: Bell }, { label: 'Documentos', path: '/admin/documentos', icon: FileText }, { label: 'Diretoria', path: '/admin/diretoria', icon: UserRound }, { label: 'Usuários', path: '/admin/usuarios', icon: UserCheck }, { label: 'Permissões', path: '/admin/permissoes', icon: Settings }, { label: 'Auditoria', path: '/admin/auditoria', icon: ShieldCheck }] : [{ label: 'Meu painel', path: '/associado', icon: BarChart3 }, { label: 'Meu perfil', path: '/associado/perfil', icon: UserRound }, { label: 'Minha carteirinha', path: '/carteirinha', icon: BadgeCheck }, { label: 'Anuidades e pagamentos', path: '/associado/anuidades', icon: WalletCards }, { label: 'Documentos', path: '/associado/documentos', icon: FileText }, { label: 'Comunicados', path: '/associado/comunicados', icon: Bell }, { label: 'Solicitações', path: '/associado/solicitacoes', icon: Mail }, { label: 'Alterar senha', path: '/associado/senha', icon: LockKeyhole }]
  async function logout() { await fetch('/api/auth/sign-out', { method: 'POST', credentials: 'include' }); navigate('/login') }
  const displayName = admin ? 'José Augusto' : currentUser?.full_name || currentUser?.name || 'Associado'
  const initials = displayName.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase()
  return <div className="private-app"><aside className="private-sidebar"><button className="private-brand" onClick={() => navigate('/')}><img src={logo} alt="ABRAVE" /><span>ABRAVE <small>{admin ? 'painel administrativo' : 'área do associado'}</small></span></button><div className="private-nav-label">Menu principal</div><nav>{links.map(({ label, path: itemPath, icon: Icon }) => <button key={label} className={path === itemPath ? 'private-active' : ''} onClick={() => navigate(itemPath)}><Icon size={18} />{label}</button>)}</nav><div className="private-sidebar-bottom"><div className="security-note"><ShieldCheck size={17} /><span>Ambiente seguro<br /><small>dados protegidos</small></span></div><button className="logout" onClick={admin ? () => navigate('/') : logout}><ExternalLink size={16} /> Sair da conta</button></div></aside><div className="private-content"><header className="private-topbar"><div className="private-breadcrumb"><span>ABRAVE</span><ChevronRight size={15} /><strong>{admin ? 'Painel administrativo' : 'Área do associado'}</strong></div><div className="private-user-actions"><button className="icon-button"><Bell size={18} /></button><div className="private-user"><span className="user-avatar">{admin ? 'JA' : initials}</span><div><strong>{displayName}</strong><small>{admin ? 'Diretoria' : 'Associado ABRAVE'}</small></div><ChevronRight size={15} /></div></div></header><main className="private-main">{children}</main></div></div>
}

function MemberDashboard() {
  return <PrivateShell><div className="dashboard-heading"><div><Eyebrow>Quarta-feira, 18 de dezembro de 2026</Eyebrow><h1>Olá, Marcos.</h1><p>Acompanhe sua associação e fique por dentro da nossa rede.</p></div><ActionButton variant="outline" onClick={() => navigate('/carteirinha')} icon={BadgeCheck}>Ver carteirinha</ActionButton></div><div className="member-status-card"><div className="status-icon"><CheckCircle2 size={24} /></div><div><span className="status-label">Situação da associação</span><h2>Ativa e regular</h2><p>Sua anuidade está em dia até dezembro de 2026.</p></div><div className="status-detail"><span>Associado desde</span><strong>12 jan 2024</strong></div><div className="status-detail"><span>Matrícula</span><strong>ABR-02481</strong></div></div><div className="private-section-heading"><div><Eyebrow>Visão geral</Eyebrow><h2>O seu espaço na ABRAVE.</h2></div><button className="text-link">Atualizado agora <CheckCircle2 size={16} /></button></div><div className="member-cards-grid"><div className="member-info-card"><div className="card-topline"><span className="card-icon"><UserCheck size={18} /></span><span className="card-kicker">Meu cadastro</span><button><ArrowUpRight size={17} /></button></div><h3>Dados pessoais</h3><p>Confira e mantenha suas informações atualizadas.</p><div className="member-info-row"><span>Nome</span><strong>Marcos Antônio Silva</strong></div><div className="member-info-row"><span>Localidade</span><strong>Petrolina · PE</strong></div></div><div className="member-info-card dues-card"><div className="card-topline"><span className="card-icon"><WalletCards size={18} /></span><span className="card-kicker">Financeiro</span><button><ArrowUpRight size={17} /></button></div><h3>Anuidade 2026</h3><p>Seu próximo vencimento está a caminho.</p><div className="due-highlight"><strong>R$ 180,00</strong><span>Vencimento em 20 dez 2026</span></div><div className="due-progress"><span style={{ width: '78%' }} /></div><small>78% dos associados já renovaram</small></div><div className="member-info-card news-mini-card"><div className="card-topline"><span className="card-icon"><CalendarDays size={18} /></span><span className="card-kicker">Agenda</span><button onClick={() => navigate('/eventos')}><ArrowUpRight size={17} /></button></div><h3>Próximo encontro</h3><p>Encontro Nacional ABRAVE</p><div className="mini-event"><strong>18</strong><span><b>JAN</b> Petrolina · PE</span><ChevronRight size={17} /></div></div></div><section className="member-bottom-grid"><div className="activity-card"><div className="card-topline"><div><Eyebrow>Movimentações</Eyebrow><h2>Últimas atualizações</h2></div><button className="text-link">Ver tudo <ArrowRight size={15} /></button></div><div className="activity-row"><span className="activity-dot green"><CheckCircle2 size={14} /></span><div><strong>Anuidade 2025 confirmada</strong><small>12 dez 2025 · Pagamento via PIX</small></div><span className="activity-amount">R$ 160,00</span></div><div className="activity-row"><span className="activity-dot gold"><FileText size={14} /></span><div><strong>Carteirinha renovada</strong><small>10 jan 2025 · Validade até dez/2025</small></div><span className="activity-amount">Concluído</span></div></div><div className="member-callout"><div className="callout-icon"><UsersRound size={21} /></div><Eyebrow>Faça sua rede crescer</Eyebrow><h3>Conhece alguém que também vive essa cultura?</h3><p>Indique a ABRAVE e ajude a fortalecer o nosso movimento.</p><button className="text-link">Indicar um amigo <ArrowRight size={15} /></button></div></section></PrivateShell>
}

function CardPage() {
  return <PrivateShell><div className="dashboard-heading"><div><Eyebrow>Documento digital</Eyebrow><h1>Minha carteirinha.</h1><p>Seu vínculo com a ABRAVE, sempre à mão.</p></div><ActionButton variant="outline" onClick={() => window.print()} icon={Download}>Baixar carteirinha</ActionButton></div><div className="card-page-layout"><div className="digital-card"><div className="digital-card-header"><img src={logo} alt="ABRAVE" /><span>ASSOCIADO<br /><b>2026</b></span></div><div className="digital-card-body"><span>ASSOCIAÇÃO BRASILEIRA DE VAQUEIROS</span><h2>Marcos Antônio Silva</h2><p>Vaqueiro · Petrolina / PE</p></div><div className="digital-card-footer"><div><span>MATRÍCULA</span><strong>ABR-02481</strong></div><div><span>VALIDADE</span><strong>31 DEZ 2026</strong></div><div className="card-qr"><QrCode size={42} /></div></div></div><div className="card-details"><div className="verified-badge"><CheckCircle2 size={18} /><div><strong>Carteirinha válida</strong><span>Última validação: hoje às 09:42</span></div></div><div className="detail-list"><div><span>Nome completo</span><strong>Marcos Antônio Silva</strong></div><div><span>Número de matrícula</span><strong>ABR-02481</strong></div><div><span>Categoria</span><strong>Associado efetivo</strong></div><div><span>Data de emissão</span><strong>12 de janeiro de 2024</strong></div></div><div className="qr-help"><QrCode size={20} /><p>Apresente o QR Code para validar seu vínculo com a ABRAVE.</p></div></div></div></PrivateShell>
}

function AdminDashboard({ finance = false }) {
  const metricData = finance ? [{ label: 'Receita acumulada', value: 'R$ 428.300', delta: '+12,4%', icon: CircleDollarSign }, { label: 'Despesas acumuladas', value: 'R$ 291.740', delta: '+5,8%', icon: Receipt }, { label: 'Saldo disponível', value: 'R$ 136.560', delta: '+18,7%', icon: WalletCards }, { label: 'Inadimplência', value: '8,4%', delta: '-2,1%', icon: BarChart3 }] : [{ label: 'Associados ativos', value: '2.486', delta: '+8,2%', icon: UsersRound }, { label: 'Novos cadastros', value: '184', delta: '+14,6%', icon: UserCheck }, { label: 'Adesões pendentes', value: '32', delta: 'A revisar', icon: FileText }, { label: 'Eventos no mês', value: '06', delta: 'Próximo: 18 jan', icon: CalendarDays }]
  return <PrivateShell admin><div className="dashboard-heading"><div><Eyebrow>Painel administrativo · {finance ? 'Financeiro' : 'Visão geral'}</Eyebrow><h1>{finance ? 'Controle financeiro.' : 'Bom dia, José.'}</h1><p>{finance ? 'Acompanhe receitas, despesas e prestação de contas da associação.' : 'Aqui está o retrato da ABRAVE neste momento.'}</p></div><div className="dashboard-actions"><button className="date-filter"><CalendarDays size={16} /> 01 Jan — 18 Dez 2026 <ChevronRight size={15} /></button><ActionButton onClick={() => navigate('/admin/financeiro')} icon={Download}>Exportar relatório</ActionButton></div></div><div className="admin-metrics">{metricData.map(({ label, value, delta, icon: Icon }) => <div className="admin-metric" key={label}><div className="metric-top"><span className="metric-icon"><Icon size={18} /></span><span className={delta.startsWith('+') || delta.startsWith('-2') ? 'metric-positive' : 'metric-neutral'}>{delta}</span></div><span>{label}</span><strong>{value}</strong><div className="metric-spark"><i /><i /><i /><i /><i /><i /><i /></div></div>)}</div>{finance ? <FinancialContent /> : <AdminOverview />}</PrivateShell>
}

function FinancialContent() {
  return <div className="admin-content-grid"><div className="chart-card"><div className="card-topline"><div><Eyebrow>Movimentação</Eyebrow><h2>Receitas x despesas</h2></div><div className="chart-legend"><span><i className="legend-dot green-dot" />Receitas</span><span><i className="legend-dot gold-dot" />Despesas</span></div></div><div className="fake-chart"><div className="chart-y"><span>R$ 50k</span><span>R$ 35k</span><span>R$ 20k</span><span>R$ 5k</span></div><div className="chart-area"><div className="chart-line chart-line-green" /><div className="chart-line chart-line-gold" />{['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'].map(month => <span key={month}>{month}</span>)}</div></div></div><div className="category-card"><div className="card-topline"><div><Eyebrow>Distribuição</Eyebrow><h2>Despesas por categoria</h2></div><button className="icon-button"><ExternalLink size={16} /></button></div><div className="donut-wrap"><div className="donut"><strong>R$ 291k</strong><span>total</span></div><div className="donut-legend"><span><i style={{ background: '#12382d' }} />Operação <b>42%</b></span><span><i style={{ background: '#c79b4a' }} />Eventos <b>31%</b></span><span><i style={{ background: '#8cae9f' }} />Pessoal <b>17%</b></span><span><i style={{ background: '#d5d0c2' }} />Outros <b>10%</b></span></div></div></div><div className="table-card wide"><div className="table-head"><div><Eyebrow>Conciliação</Eyebrow><h2>Últimos lançamentos</h2></div><button className="text-link">Ver todos <ArrowRight size={15} /></button></div><table><thead><tr><th>Descrição</th><th>Categoria</th><th>Data</th><th>Valor</th><th>Status</th></tr></thead><tbody><tr><td>Recebimento de anuidades · Dezembro</td><td>Associados</td><td>18 dez 2026</td><td className="amount-positive">+ R$ 18.420</td><td><span className="status-chip success">Conciliado</span></td></tr><tr><td>Locação · Encontro Nacional</td><td>Eventos</td><td>15 dez 2026</td><td className="amount-negative">− R$ 8.750</td><td><span className="status-chip success">Conciliado</span></td></tr><tr><td>Serviços de comunicação</td><td>Operação</td><td>12 dez 2026</td><td className="amount-negative">− R$ 3.200</td><td><span className="status-chip pending">Em revisão</span></td></tr></tbody></table></div></div>
}

function AdminOverview() {
  return <div className="admin-content-grid"><div className="chart-card"><div className="card-topline"><div><Eyebrow>Crescimento</Eyebrow><h2>Associados ativos</h2></div><span className="chart-period">Últimos 12 meses <ChevronRight size={15} /></span></div><div className="member-chart"><div className="chart-total"><strong>2.486</strong><span><b>+8,2%</b> no período</span></div><div className="bar-chart">{[42, 48, 45, 54, 52, 60, 58, 68, 72, 76, 84, 92].map((height, index) => <div className="bar-column" key={index}><span style={{ height: `${height}%` }} />{index % 2 === 0 && <small>{['Jan','Mar','Mai','Jul','Set','Nov'][index / 2]}</small>}</div>)}</div></div></div><div className="pending-card"><div className="card-topline"><div><Eyebrow>Ação necessária</Eyebrow><h2>Cadastros para revisar</h2></div><span className="pending-count">32</span></div><p>Novas solicitações aguardam conferência da equipe.</p><div className="pending-list"><div><span className="user-avatar small">LC</span><span><strong>Larissa Carvalho</strong><small>Enviado há 2h</small></span><ChevronRight size={16} /></div><div><span className="user-avatar small">FR</span><span><strong>Felipe Rodrigues</strong><small>Enviado há 4h</small></span><ChevronRight size={16} /></div><div><span className="user-avatar small">AS</span><span><strong>Ana Souza</strong><small>Enviado ontem</small></span><ChevronRight size={16} /></div></div><button className="text-link">Ver todos os cadastros <ArrowRight size={15} /></button></div><div className="table-card wide"><div className="table-head"><div><Eyebrow>Atividade recente</Eyebrow><h2>Últimas movimentações</h2></div><button className="text-link">Ver histórico <ArrowRight size={15} /></button></div><table><thead><tr><th>Usuário</th><th>Ação</th><th>Data e hora</th><th>Status</th></tr></thead><tbody><tr><td><span className="table-user"><span className="user-avatar small">MS</span>Marcos Silva</span></td><td>Atualizou dados cadastrais</td><td>Hoje, 09:42</td><td><span className="status-chip success">Concluído</span></td></tr><tr><td><span className="table-user"><span className="user-avatar small">JA</span>José Augusto</span></td><td>Publicou notícia</td><td>Hoje, 08:16</td><td><span className="status-chip success">Concluído</span></td></tr><tr><td><span className="table-user"><span className="user-avatar small">MC</span>Maria Clara</span></td><td>Exportou relatório</td><td>Ontem, 17:58</td><td><span className="status-chip neutral">Registrado</span></td></tr></tbody></table></div></div>
}

function App() {
  const [path, setPath] = useState(window.location.pathname)
  useEffect(() => { const handler = () => setPath(window.location.pathname); window.addEventListener('popstate', handler); return () => window.removeEventListener('popstate', handler) }, [])
  useEffect(() => {
    const metadata = {
      '/': ['ABRAVE — Associação Brasileira de Vaqueiros', 'Portal institucional da Associação Brasileira de Vaqueiros e Empresários.'],
      '/quem-somos': ['Quem somos — ABRAVE', 'Conheça a estrutura institucional da ABRAVE.'],
      '/historia': ['História da ABRAVE', 'Página institucional preparada para receber a história oficial da ABRAVE.'],
      '/missao-valores': ['Missão, visão e valores — ABRAVE', 'Diretrizes institucionais oficiais da ABRAVE.'],
      '/diretoria': ['Diretoria — ABRAVE', 'Conheça a estrutura de gestão oficial da ABRAVE.'],
      '/estatuto': ['Estatuto — ABRAVE', 'Documento institucional oficial da ABRAVE.'],
      '/associe-se': ['Associe-se — ABRAVE', 'Conheça o fluxo demonstrativo de associação à ABRAVE.'],
      '/associados': ['Associados e privacidade — ABRAVE', 'Informações públicas sobre associação e proteção de dados.'],
      '/eventos': ['Eventos — ABRAVE', 'Agenda pública de eventos da ABRAVE.'],
      '/noticias': ['Notícias — ABRAVE', 'Notícias e comunicados oficiais da ABRAVE.'],
      '/galeria': ['Galeria — ABRAVE', 'Galeria institucional da ABRAVE.'],
      '/transparencia': ['Transparência — ABRAVE', 'Portal público de transparência da ABRAVE.'],
      '/contato': ['Contato — ABRAVE', 'Canais oficiais de contato da ABRAVE.'],
    }
    const [title, description] = metadata[path] || ['ABRAVE — Área restrita', 'Área restrita da plataforma ABRAVE.']
    document.title = title
    let meta = document.querySelector('meta[name="description"]')
    if (!meta) { meta = document.createElement('meta'); meta.name = 'description'; document.head.appendChild(meta) }
    meta.content = description
    let robots = document.querySelector('meta[name="robots"]')
    if (!robots) { robots = document.createElement('meta'); robots.name = 'robots'; document.head.appendChild(robots) }
    robots.content = path.startsWith('/admin') || path.startsWith('/associado') || path === '/carteirinha' || path === '/login' ? 'noindex, nofollow' : 'index, follow'
  }, [path])
  const page = useMemo(() => {
    if (path === '/') return <HomePage />
    if (path === '/quem-somos') return <AboutPage />
    if (path === '/historia') return <HistoryPage />
    if (path === '/missao-valores') return <MissionValuesPage />
    if (path === '/diretoria') return <DirectorsPage />
    if (path === '/estatuto') return <StatutePage />
    if (path === '/associe-se') return <AssociationSignupPage Layout={PublicLayout} />
    if (path === '/associados') return <AssociatesPage />
    if (path === '/noticias') return <NewsPage />
    if (path === '/eventos') return <EventsPage />
    if (path === '/galeria') return <GalleryPage />
    if (path === '/transparencia') return <TransparencyPage />
    if (path === '/contato') return <ContactPage />
    if (path === '/login') return <LoginPage />
    if (path === '/associado' || path.startsWith('/associado/')) return <MemberAssociationPage Shell={PrivateShell} />
    if (path === '/carteirinha') return <DigitalAssociationCardPage Shell={PrivateShell} />
    if (path.startsWith('/admin')) return <AdminPortalPage Shell={PrivateShell} />
    return <HomePage />
  }, [path])
  return page
}

export default App
