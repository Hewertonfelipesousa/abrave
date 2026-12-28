# ABRAVE — Relatório técnico da ETAPA 11

**Escopo:** auditoria de segurança, integridade, privacidade e homologação da plataforma.

**Data da auditoria:** 24/12/2026.

**Regra aplicada:** nenhuma funcionalidade de negócio nova foi adicionada. Foram aplicadas somente correções defensivas e controles de acesso.

## 1. Resumo executivo

A auditoria encontrou e corrigiu três falhas técnicas relevantes: confiança em qualquer origem enviada no fluxo de autenticação, consulta não autenticada da carteirinha por identificador e falta de limite de tamanho para JSON. Também foram adicionados headers defensivos às respostas da API, validação de origem para mutações quando `BETTER_AUTH_URL` está configurada e exigência de `associates.read` para documentos e carteirinhas administrativas.

A plataforma **não deve ser considerada homologada para produção** neste momento. Permanecem pendências altas ou bloqueadoras de operação: ausência de rate limiting persistente, recuperação de senha sem provedor de e-mail, ausência de evidência de backup/restauração, ausência de política LGPD formal operacionalizada e execução E2E/browser incompleta por falta da URL de teste no ambiente atual.

## 2. Correções realizadas

| Item | Severidade | Situação |
|---|---:|---|
| `trustedOrigins` aceitava o `Origin` recebido do navegador | Alta | Corrigido em `server/auth.js`; agora usa somente `BETTER_AUTH_URL` e localhost explícito fora de produção |
| Rota `/associates/:id/card` consultável sem autenticação | Alta | Corrigida; exige o próprio associado ou administrador com `associates.read` |
| Download de documentos aceitava qualquer administrador ativo | Alta | Corrigido; passou a exigir `associates.read` |
| JSON sem limite de tamanho | Média | Corrigido com limite de 1 MiB e resposta HTTP 413 |
| Mensagens internas de exceção podiam ser devolvidas ao cliente | Média | Corrigido; erros 500 retornam mensagem genérica e são registrados no servidor |
| Headers defensivos ausentes nas respostas da API | Média | Corrigido com `nosniff`, `Referrer-Policy`, `X-Frame-Options` e `Permissions-Policy` |
| Origem de mutações sem validação quando a URL institucional está configurada | Média | Corrigido no middleware da API; webhooks continuam protegidos pelo token próprio |

## 3. Controles verificados

### Autenticação e sessões

Better Auth usa sessões persistidas, cookies `HttpOnly`, `Secure` e `SameSite=None`, além de expiração e atualização de sessão configuradas. O vínculo do associado é resolvido por `member_accounts`; o cliente não escolhe o próprio `associate_id` nas rotas privadas.

A recuperação de senha ainda é uma pendência: `sendResetPassword` está vazio e o ambiente não possui provedor de e-mail configurado. A resposta genérica reduz enumeração, mas não entrega recuperação real.

### Autorização

As rotas administrativas principais passam por `currentAdmin` e `requireAdmin`, com permissões por perfil. Foram reforçadas as rotas legadas de carteirinha e documentos. O painel financeiro exige permissões específicas, e a auditoria administrativa registra operações relevantes.

### SQL Injection e XSS

A revisão estática não encontrou interpolação de valores de usuário em parâmetros SQL sem binding; os valores são enviados por placeholders. Os nomes de colunas dinâmicos observados vêm de listas/constantes internas. O frontend React não usa `dangerouslySetInnerHTML` nem `innerHTML` no código auditado.

### Documentos privados

Documentos são armazenados por chave privada e liberados por URL temporária emitida pelo backend. O download foi restringido ao associado dono do documento ou a administrador com `associates.read`.

### PIX e webhooks

O schema possui unicidade para referência, TXID, transação, evento de webhook, recibo, conciliação e vínculo financeiro. O webhook exige token de teste ou configuração equivalente; modo real continua bloqueado por autorização explícita e credenciais institucionais. Não foram encontrados segredos PIX hardcoded no repositório.

### Integridade financeira

Há constraints para impedir duplicidade de receita por cobrança/transação/estorno e conciliação duplicada. Cancelamento preserva histórico. O ambiente auditado não possuía lançamentos, cobranças ou transações, portanto os cálculos foram verificados estruturalmente, mas não com massa histórica real.

### Associados

`association_applications.cpf`, `associates.cpf`, protocolo, matrícula e vínculo de aplicação possuem unicidade. A consulta ao banco não encontrou grupos de CPF duplicados. O banco de auditoria e as tabelas de negócio estavam vazios neste sandbox.

## 4. Testes executados

- `node --check server/api.js`: aprovado.
- `node --check server/auth.js`: aprovado.
- `node --check server/db.js`: aprovado.
- `node --check tests/communication-api.test.js`: aprovado.
- Validação de `public/manus-routes.json`: aprovada.
- `npm audit --omit=dev --audit-level=high`: **0 vulnerabilidades encontradas**.
- Migration e schema: migrations `001` a `008` presentes e registradas em `abrave_schema_migrations`.
- Contagem estrutural do banco: aplicações, associados, financeiro, PIX e notificações sem registros neste sandbox.
- Build Vite anterior da Etapa 10: concluído com `2231 modules transformed`.

Os testes E2E de PIX, transparência e comunicação não foram executados neste ambiente porque `MANUS_WEBDEV_TEST_BASE_URL` não está definida. Os testes existentes falham imediatamente por essa ausência de infraestrutura, não por uma asserção funcional.

Não foi possível realizar teste visual real em computadores, tablets e navegadores porque o navegador local está desabilitado nesta sessão e não foi fornecida uma URL de homologação.

## 5. Backup e restauração

Não há evidência de rotina versionada ou executável de backup/restauração no repositório. Também não há referências operacionais a `mysqldump`, retenção, restauração ou snapshot externo além dos snapshots internos de transparência, que **não são backup**.

Este item é bloqueador para homologação. A ABRAVE precisa definir, no mínimo:

1. periodicidade de backup do banco e armazenamento criptografado;
2. retenção e versionamento;
3. backup das chaves/objetos privados de documentos;
4. procedimento de restauração em ambiente separado;
5. teste periódico de restauração e registro do RPO/RTO.

## 6. LGPD

O sistema coleta aceite do estatuto e da política de privacidade no cadastro e evita exposição pública de CPF, documentos e dados financeiros pessoais. Entretanto, a auditoria não encontrou uma política formal operacionalizada com finalidade, base legal, prazo de retenção, descarte, canal do titular, correção, exportação e eliminação conforme aplicável.

A ABRAVE deve fornecer e aprovar o texto jurídico/institucional e definir o processo de atendimento aos titulares antes da produção.

## 7. Pendências de decisão da ABRAVE

- Configurar `BETTER_AUTH_SECRET` forte e `BETTER_AUTH_URL` institucional no ambiente de execução; essas variáveis não estavam disponíveis no shell da auditoria.
- Configurar provedor oficial de e-mail para recuperação de senha e decidir se a verificação de e-mail será obrigatória.
- Adicionar rate limiting persistente para login, primeiro acesso, recuperação de senha, cadastro público e webhook.
- Fornecer URL de homologação para execução dos testes E2E e testes em navegadores/dispositivos.
- Definir backup/restauração e apresentar evidência de um restore bem-sucedido.
- Aprovar política LGPD, retenção e descarte.
- Manter PIX em `simulator/test` até a autorização formal e configuração da conta institucional.

## 8. Resultado da homologação

**Status: NÃO HOMOLOGADO PARA PRODUÇÃO.**

As falhas de código identificadas nesta rodada foram tratadas. A aprovação final permanece bloqueada pelas pendências de infraestrutura, recuperação de senha, rate limiting, backup/restauração, LGPD formal e testes E2E/browser em ambiente de homologação.
