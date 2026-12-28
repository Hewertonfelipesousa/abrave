

## Etapa 4 — cadastro e gestão dos associados

- O formulário público deve coletar dados pessoais, contato, endereço, atuação, categoria, fotografia, documentos e aceite do estatuto e da política de privacidade.
- O CPF deve ser validado no cliente e no servidor, com prevenção de duplicidade no banco.
- Solicitações devem possuir os status `Pendente`, `Em análise`, `Correção solicitada`, `Aprovado`, `Aguardando pagamento`, `Ativo`, `Suspenso`, `Inativo` e `Recusado`.
- A diretoria deve conseguir pesquisar, filtrar, abrir detalhes, consultar metadados de documentos, atualizar status e acompanhar o histórico.
- A matrícula é gerada no servidor quando a solicitação passa para `Ativo`, representando a confirmação do pagamento nesta etapa demonstrativa.
- A base ativa deve alimentar a área do associado e a carteirinha digital.
- Fotografia e documentos devem ser tratados como arquivos privados; o banco armazena somente as chaves dos objetos e o acesso deve ser emitido pelo backend.
- A exportação da listagem deve ocorrer por endpoint server-side e permanecer restrita à área administrativa.
- O módulo usa o banco gerenciado do projeto. A autenticação da área do associado foi implementada na Etapa 5; permissões administrativas completas permanecem fora desta entrega.
- O fluxo de PIX, confirmação bancária, envio de e-mail e autorização real de diretoria continuam fora desta entrega; o painel simula a transição `Aguardando pagamento` → `Ativo` para validação do produto.

## Etapa 5 — área restrita do associado

- A autenticação individual usa Better Auth com e-mail e senha, sessões persistidas no banco e cookies `HttpOnly`, `Secure` e `SameSite=None` no Preview HTTPS.
- O primeiro acesso exige CPF, e-mail coincidente com um associado `Ativo` e senha de no mínimo oito caracteres. O vínculo entre a sessão e o associado é persistido em `member_accounts`.
- O dashboard, perfil, carteirinha, anuidades, pagamentos, comprovantes, documentos, comunicados e solicitações consultam o associado derivado da sessão; nenhum `associateId` recebido do cliente autoriza acesso.
- Campos de contato autorizados podem ser atualizados diretamente. Nome, CPF, RG, data de nascimento e categoria geram solicitação para validação administrativa.
- Documentos privados só são liberados ao administrador do fluxo legado ou ao próprio associado quando o documento pertence à sua `application_id`.
- A recuperação de senha possui resposta genérica e rota Better Auth; o envio real do e-mail depende da configuração de um provedor oficial.

## Etapa 6 — painel administrativo da diretoria

- O painel administrativo central usa sessão Better Auth e vínculo explícito em `admin_accounts`; possuir uma conta de associado não concede acesso administrativo.
- Os perfis administrativos são `Superadministrador`, `Presidente`, `Vice-presidente`, `Tesoureiro`, `Secretário` e `Diretor`. As permissões são persistidas em `admin_permissions` e podem ser alteradas pelo painel autorizado, sem mudança de código.
- O dashboard consolida associados, filiações, anuidades, pagamentos, receitas, despesas, saldo e eventos publicados próximos.
- As rotas administrativas cobrem associados, filiações, financeiro, conteúdo institucional, usuários, permissões, auditoria e documentos protegidos. As rotas legadas de listagem, exportação e alteração de status também exigem sessão administrativa e permissão correspondente.
- Toda operação administrativa relevante grava ator, ação, recurso, identificador, metadados e data em `admin_audit_log`.
- O módulo usa filtros, pesquisa, paginação, estados vazios e layout responsivo. A área do associado da Etapa 5 permanece separada e continua derivando autorização do próprio vínculo `member_accounts`.
- A criação de lançamentos financeiros e conteúdos institucionais está integrada ao banco. Notícias e eventos publicados também são registrados em `member_notices`, tornando-os disponíveis aos comunicados da área do associado.

## Etapa 7 — sistema financeiro completo

- O financeiro usa exercícios anuais, contas bancárias, saldo inicial, categorias parametrizadas e lançamentos com receita/despesa.
- Lançamentos armazenam data, descrição, categoria, valor, pagador ou beneficiário, forma de recebimento, referência bancária, responsável e comprovante privado quando disponível.
- Os estados financeiros distinguem `Previsto`, `Pendente`, `Confirmado` e `Cancelado`; despesas acima das regras configuradas entram em aprovação antes de afetar o saldo confirmado.
- Não existe exclusão definitiva de lançamento. Cancelamentos preservam motivo, responsável, data e registro de auditoria.
- A conciliação exige conta, data e valor do extrato compatível com o lançamento confirmado, e não permite conciliar duas vezes o mesmo registro.
- O resumo financeiro apresenta saldo inicial, receitas, despesas, saldo, contas a receber, pendências, evolução mensal e distribuição por categoria.
- Os relatórios podem ser exportados server-side em CSV, Excel (`.xlsx`) e PDF, sempre restritos à permissão `finance.read` e registrados na auditoria.
- A Etapa 7 mantém compatibilidade com `finance_entries` da Etapa 6 e não altera o isolamento da área do associado.

## Etapa 8 — integração de pagamentos PIX

- O único meio de pagamento da plataforma é PIX. A configuração inicial é explicitamente `simulator`/`test`, sem conta institucional real e sem credenciais em código ou banco.
- Cada filiação ou anuidade gera uma cobrança individual com referência e `txid` únicos, valor definido no servidor, vencimento, payload PIX Copia e Cola e QR Code gerado no backend.
- O fluxo público de nova filiação pode gerar cobrança de teste após o cadastro. Associados autenticados podem gerar cobranças de anuidades sem informar um `associate_id` arbitrário.
- Confirmações somente alteram o financeiro quando chegam pelo webhook validado ou pelo endpoint administrativo do simulador em modo de testes. Comprovantes enviados pelo cliente não alteram status.
- O webhook grava o evento antes do processamento, usa chave idempotente única, valida o valor/`txid` no servidor e cria no máximo uma transação, uma baixa em `member_payments`, uma receita em `finance_entries` e um recibo por cobrança.
- A confirmação da filiação cria/ativa a matrícula quando as condições do cadastro e do pagamento estão atendidas. A carteirinha e o primeiro acesso continuam protegidos pela autenticação existente.
- Cobranças, transações, eventos, falhas, recibos, conferências e devoluções/estornos permanecem no histórico e possuem consulta administrativa com filtros e auditoria.
- O recibo só é baixado pelo associado dono da cobrança ou por administrador com permissão financeira; o CPF e os dados financeiros de terceiros nunca são aceitos como autorização.
- A configuração permite provedor, modo, conta recebedora mascarada, referência de credencial, prazos e valores. Segredos reais devem ser cadastrados no mecanismo seguro de configuração e a produção somente poderá ser ativada após autorização da ABRAVE e configuração da conta institucional.

## Etapa 9 — portal da transparência

- O portal público `/transparencia` exibe somente períodos com status `Publicado`; períodos abertos, fechados, em revisão ou aprovados permanecem privados.
- O snapshot público é calculado no servidor a partir de lançamentos `Confirmado` e `Aprovado`, sem CPF, dados bancários, senhas, comprovantes privados ou dados pessoais de pagadores.
- Cada competência pode seguir o fluxo administrativo `Fechado` → `Em revisão` → `Aprovado` → `Publicado`, com ator e data registrados na auditoria.
- O fechamento preserva no período um snapshot imutável dos totais de receitas, despesas, saldo, quantidade de lançamentos e categorias consolidadas para garantir que a publicação corresponda ao relatório interno aprovado.
- Visitantes podem filtrar por ano e mês, consultar receitas, despesas, saldo, categorias e documentos autorizados, além de baixar o demonstrativo PDF público.
- O relatório PDF público é gerado server-side e não contém informações pessoais ou documentos financeiros internos.

## Etapa 10 — eventos, notícias e comunicação

- Eventos e notícias são cadastrados no painel administrativo com campos editoriais específicos: descrição, categoria, imagem, vídeo por link, data/hora, local, situação, inscrição, regulamento, status e agendamento.
- O portal público consulta apenas conteúdos `Publicado` cujo agendamento já tenha sido alcançado; estados de carregamento, erro e vazio não usam dados demonstrativos como conteúdo oficial.
- Comunicados podem ser direcionados a todos os associados ativos, a uma categoria, a associados com pagamentos pendentes/vencidos ou a usuários ativos da diretoria.
- Cada envio gera histórico em `member_notifications`, com destinatário individual, tipo, data, status de leitura e chave de idempotência. O associado só consulta e marca suas próprias notificações.
- A publicação de evento/notícia gera aviso individual aos associados ativos. A infraestrutura suporta tipos futuros de cadastro recebido, aprovação, correção, pagamento confirmado e vencimento sem armazenar segredos de WhatsApp.
- O controle editorial permanece sujeito a `content.manage` e as operações administrativas relevantes são auditadas.
