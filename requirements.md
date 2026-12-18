# Requisitos do portal ABRAVE

## Identidade

- Nome: Associação Brasileira de Vaqueiros — ABRAVE.
- Razão social: ABRAVE — Associação Brasileira de Vaqueiros e Empresários.
- Endereço institucional: R. Capitão Antônio Vicente, 209 B, CEP 58.500-000, Monteiro — Paraíba.
- Telefone institucional: (83) 9981-1622.
- Cores: verde-escuro como principal, dourado como destaque e branco para leitura.
- Estilo: moderno, institucional, elegante, profissional e relacionado à cultura da vaquejada.
- Logo oficial do arquivo enviado usada em cabeçalho, rodapé e carteirinha.
- Conteúdo institucional não confirmado não deve ser apresentado como fato. O portal deve usar campos oficiais a cadastrar até a validação da associação.

## Telas públicas

- Página inicial.
- Quem Somos.
- Diretoria.
- Associe-se.
- Formulário demonstrativo de cadastro.
- Notícias.
- Eventos.
- Galeria.
- Portal da transparência.
- História da ABRAVE.
- Missão, visão e valores.
- Estatuto.
- Associados, com proteção de dados pessoais.
- Contato.

## Telas privadas demonstrativas

- Tela de login.
- Painel do associado.
- Carteirinha digital.
- Painel administrativo.
- Dashboard financeiro.

## Comportamento demonstrativo

- Menu com navegação entre rotas.
- Botão `ASSOCIE-SE` em destaque.
- Botão `ÁREA DO ASSOCIADO` em destaque.
- Formulário mostra etapa de cadastro e leva à confirmação demonstrativa do PIX.
- Login demonstrativo permite entrar na área do associado sem credenciais reais.
- Cards, filtros, abas e chamadas de ação têm estados visuais de protótipo.
- Dados de associados, financeiro, notícias, eventos e transparência são fictícios.

## Limites desta etapa

- Não há conexão com banco de dados.
- Não há autenticação ou autorização real.
- Não há geração ou confirmação de PIX real.
- Não há envio de e-mail real.
- Não há upload persistente de documentos.
- Não há publicação em produção.

## Qualidade

- Layout responsivo para desktop e celular.
- Foco visível e controles com labels.
- Rotas disponíveis em `public/manus-routes.json`.
- Código organizado para substituição posterior dos dados demonstrativos por API.

## Etapa 3 — portal institucional

- Todas as páginas públicas obrigatórias devem possuir rota funcional e navegação responsiva.
- A página inicial deve apresentar banner visual, associação, acesso do associado, notícias, eventos, transparência e parceiros preparados para cadastro.
- Notícias, eventos, diretoria, indicadores, estatuto e parceiros devem ser alimentados posteriormente pelo painel administrativo.
- O portal deve exibir o endereço e telefone oficiais informados pela ABRAVE.
- SEO básico deve ser preparado por rota, com títulos, descrições e manifesto público de rotas.
- Esta etapa não inclui banco de dados real, autenticação real, PIX real, publicação de conteúdo pelo painel ou publicação em produção.
