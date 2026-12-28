

## Etapa 4 — camada de associados

A implementação da Etapa 4 adiciona uma API server-side montada no middleware do Vite para o Preview e preparada para execução com o servidor gerenciado do projeto. O banco MySQL gerenciado recebe as tabelas `association_applications`, `association_documents`, `association_status_events` e `associates` por migration idempotente.

O cadastro público envia dados e arquivos por multipart. O backend valida CPF, e-mail, estado, aceite e duplicidade antes de persistir. Fotografia e documentos são enviados para a área `private/` do armazenamento quando o runtime de storage está disponível; a aplicação persiste somente a chave do objeto e não expõe caminhos privados no HTML. A consulta de documento passa pelo backend e recebe URL temporária apenas para o papel administrativo da demonstração.

O status `Ativo` é a fronteira de criação da matrícula. Em transação, o backend registra o associado, gera uma matrícula única no formato `ABR-AAAA-00000`, define a validade e grava o evento de status. A confirmação do pagamento é simulada no painel até a integração PIX real.

A experiência mantém a identidade “Institucional editorial de campo”, mas usa uma gramática própria para o módulo: fila de análise, painel de decisão, estados de status, detalhes laterais, carteirinha digital e leitura de dados. A animação permanece contida e subordinada ao feedback.

## Etapa 5 — autenticação e área do associado

O módulo privado usa Better Auth com o mesmo pool MySQL do projeto. As tabelas oficiais `user`, `session`, `account` e `verification` persistem as credenciais e sessões; `member_accounts` relaciona exatamente uma conta Better Auth ao `associate_id` ativo. Em cada requisição privada, o backend resolve a sessão a partir dos headers e então busca o associado pelo vínculo no banco.

As rotas privadas são `/api/member/account`, `/api/member/me`, `/api/member/profile`, `/api/member/card`, `/api/member/documents`, `/api/member/requests` e `/api/documents/:id/download`. A API não aceita um identificador de associado para decidir autorização. A atualização direta limita-se a contato e endereço; dados sensíveis entram em `member_profile_requests` para validação posterior.

O frontend mantém a identidade visual existente, mas troca fallbacks fictícios por estados de carregamento, erro e vazio. O login, primeiro acesso, recuperação, logout, dashboard, documentos e carteirinha usam cookies de sessão reais. O provedor de e-mail de recuperação ainda precisa ser configurado antes de produção.

## Etapa 6 — painel administrativo central

O painel administrativo reaproveita o Better Auth, mas não confunde autenticação com autorização: depois de resolver a sessão, `currentAdmin` exige um registro ativo em `admin_accounts`. O middleware `requireAdmin` verifica a permissão solicitada em `admin_permissions`, aceitando `all` apenas para o perfil autorizado. Assim, uma conta de associado ou um header enviado pelo cliente não consegue elevar privilégios.

As tabelas `admin_accounts`, `admin_permissions`, `admin_audit_log`, `finance_entries` e `admin_content_items` formam o núcleo da Etapa 6. A API expõe dashboard agregado, filas de associados e filiações, lançamentos financeiros, conteúdo, usuários, permissões e auditoria. As rotas legadas administrativas de associados e solicitações foram mantidas para compatibilidade, mas passaram a exigir sessão e permissão reais. O download de documentos privados aceita somente o próprio associado vinculado ao documento ou um administrador autenticado.

O frontend concentra os módulos em `AdminPortalPage`, com navegação lateral e segmentos para associados, filiações, anuidades, pagamentos, financeiro, eventos, notícias, documentos, diretoria, usuários, permissões e auditoria. O painel mostra indicadores reais do banco, oferece filtros e paginação nas filas, e preserva a área privada do associado sem compartilhar autorização ou estado de sessão. Ao publicar uma notícia ou evento, a API também cria um registro em `member_notices`, integrando o conteúdo aos comunicados lidos pelo dashboard do associado.

## Etapa 7 — núcleo financeiro e relatórios

A migration `005_finance_complete.sql` mantém `finance_entries` como tabela compatível com a Etapa 6 e adiciona `finance_accounts`, `finance_categories`, `finance_approval_rules`, `finance_entry_approvals` e `finance_reconciliations`. Os campos adicionais de cada lançamento guardam exercício, conta, pagador/beneficiário, forma de recebimento, comprovante privado, aprovação, cancelamento, referência bancária e conciliação.

O backend calcula todos os indicadores sobre valores confirmados e aprovados, excluindo cancelamentos e pendências do saldo movimentado. O endpoint de resumo agrupa por mês e categoria e inclui saldo inicial das contas do exercício, contas a receber e valores pendentes. Despesas acima da regra ativa são criadas como pendentes; a aprovação grava decisão e auditoria. Cancelar é uma alteração irreversível de estado, não uma exclusão. A conciliação exige correspondência de valor e possui chave única por lançamento.

Os relatórios são gerados no servidor com filtros de exercício, período, tipo, situação, categoria e conta. O Excel possui abas `Resumo` e `Movimentações`, o PDF é um demonstrativo paisagem e o CSV atende integrações simples. Todos os formatos são protegidos por `requireAdmin('finance.read')`, recebem nomes de arquivo por exercício e registram a exportação em `admin_audit_log`.

## Etapa 8 — adapter PIX, webhook e idempotência

O módulo PIX usa um adapter com duas fronteiras explícitas: `simulator/test`, disponível por padrão para homologação, e `real`, reservado para um provedor institucional homologado. O simulador não movimenta dinheiro; ele gera `txid`, referência, payload identificável como teste e QR Code válido para o payload. O backend nunca aceita valor arbitrário do navegador como fonte de verdade e não persiste segredo de API, certificado, chave privada ou token em texto.

`pix_provider_config` guarda somente configuração operacional não secreta, como provedor, modo, nome da conta, dica mascarada da chave, valores e prazo. Referências de credenciais apontam para configuração segura externa. `pix_charges` vincula uma cobrança a uma aplicação ou associado; `pix_transactions`, `pix_receipts`, `pix_charge_failures`, `pix_refunds` e `pix_conferences` preservam o ciclo de vida. `member_payments.pix_charge_id` e `finance_entries.pix_charge_id`/`pix_transaction_id`/`pix_refund_id` possuem unicidade para impedir baixa ou receita duplicada.

O webhook exige token/assinatura configurado; em testes, o endpoint aceita somente o marcador do simulador e nunca habilita produção. O evento é inserido em `pix_webhook_events` antes da transação de negócio. Replays da mesma chave retornam sucesso idempotente; outro evento para uma cobrança já paga não cria novo financeiro. O processamento transacional valida `txid`, valor e estado, confirma a cobrança, baixa `member_payments`, ativa a filiação quando aplicável, cria exatamente uma receita aprovada em `finance_entries` e emite um recibo. Falhas de comunicação são registradas com etapa, código e possibilidade de retentativa.

Recibos são emitidos pelo servidor e baixados por rota protegida. Conferências manuais, devoluções e estornos são operações administrativas auditadas e nunca apagam a cobrança, a transação ou a receita original; um estorno integral gera um lançamento financeiro de saída vinculado ao registro de devolução.

## Etapa 9 — portal da transparência

A migration `007_transparency.sql` adiciona `transparency_periods` e `transparency_documents`. Uma competência guarda intervalo, status, atores de fechamento/revisão/aprovação, timestamps e um snapshot JSON dos lançamentos confirmados e aprovados agrupados por tipo e categoria. O snapshot é recalculado no fechamento e serve como fonte do demonstrativo publicado, evitando que alterações posteriores em lançamentos privados mudem silenciosamente o relatório público.

O fluxo administrativo é separado em operações auditáveis: fechar a competência atual, enviar para revisão, aprovar e publicar. A API pública `/api/transparency` filtra exclusivamente `Publicado`; `/api/transparency/reports/:id.pdf` gera o PDF consolidado no servidor. A resposta pública omite pagador, CPF, dados bancários, referências internas e anexos privados. Documentos institucionais marcados como publicados e os demonstrativos gerados aparecem como metadados públicos.

O frontend substitui os valores demonstrativos da página `/transparencia` por consulta real com filtros de ano/mês, estados de carregamento/vazio/erro, totais por competência, categorias e download do PDF. O painel administrativo recebe a seção `/admin/transparencia`, que expõe o fluxo de governança e impede publicação fora da ordem estabelecida.

## Etapa 10 — comunicação editorial e notificações

A migration `008_communication.sql` amplia `admin_content_items` com categoria, imagem, vídeo, local, situação, inscrição, regulamento e `scheduled_at`. O endpoint público `/api/content/public` filtra no servidor por tipo, status publicado e horário de agendamento; nenhum rascunho é exposto.

A tabela `member_notifications` materializa a entrega por destinatário, relacionando opcionalmente `associate_id` ou `user_id` da diretoria, com `notification_type`, `read_at`, `action_url` e `dedupe_key` única. O servidor resolve a audiência (`Todos`, `Categoria`, `Inadimplentes` ou `Diretoria`) e nunca aceita um destinatário arbitrário vindo do navegador. O mesmo desenho pode receber um adaptador futuro de WhatsApp sem guardar credenciais ou tokens no banco.

A área do associado recebe o histórico privado por `/api/member/me` e `/api/member/notifications`, e marca leitura apenas com `/api/member/notifications/:id/read`. O painel administrativo possui `/admin/eventos`, `/admin/noticias` e `/admin/comunicados`; publicação, despublicação e agendamento permanecem sob permissão `content.manage` e auditoria.
