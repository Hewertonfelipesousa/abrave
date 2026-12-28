# Guia de publicação e demonstração da plataforma ABRAVE

Este guia explica como obter o código da plataforma ABRAVE, instalar as dependências, configurar um ambiente de demonstração, preparar o banco de dados, executar o portal e validar a entrega.

A versão descrita aqui é destinada à apresentação ao cliente. Ela não ativa produção, domínio definitivo, banco de produção, armazenamento permanente, e-mails institucionais ou PIX real.

## 1. O que será demonstrado

A demonstração inclui:

- Portal institucional responsivo.
- Cadastro e gestão de associados.
- Área restrita do associado.
- Painel administrativo.
- Controle de permissões.
- Carteirinha digital.
- Documentos protegidos.
- Módulos financeiro e de transparência.
- Eventos, notícias e comunicados.
- Fluxo PIX em modo de demonstração/teste.

Os dados exibidos na demonstração devem ser fictícios ou previamente aprovados pela ABRAVE. Não publique CPF, documentos pessoais, senhas, credenciais bancárias ou chaves de API.

## 2. Pré-requisitos

Instale no computador:

- Node.js 20 ou superior.
- npm.
- Git.
- MySQL ou TiDB compatível com MySQL.

Confira as versões instaladas:

```bash
node --version
npm --version
git --version
```

A aplicação usa Vite para executar o frontend e a API integrada. O banco precisa estar acessível pelo ambiente que executará as migrations e o portal.

## 3. Obter o código

Substitua `<URL_DO_REPOSITORIO>` pelo endereço do repositório autorizado da ABRAVE:

```bash
git clone <URL_DO_REPOSITORIO> abrave
cd abrave
```

Confirme a branch e o commit recebido:

```bash
git branch --show-current
git log -1 --oneline
```

A branch principal desta entrega é `main`.

## 4. Instalar as dependências

Execute:

```bash
npm install
```

O arquivo `package-lock.json` deve ser preservado. Em uma instalação limpa, prefira:

```bash
npm ci
```

Use `npm ci` quando o arquivo `package-lock.json` estiver atualizado e você quiser reproduzir exatamente as versões registradas.

## 5. Criar o arquivo de ambiente

Copie o modelo:

```bash
cp .env.example .env
```

No Windows PowerShell, use:

```powershell
Copy-Item .env.example .env
```

O arquivo `.env` deve conter, no mínimo, as variáveis abaixo:

```env
DATABASE_URL=mysql://usuario:senha@host:3306/nome_do_banco
BETTER_AUTH_SECRET=gere-uma-chave-aleatoria-com-openssl-rand-hex-32
BETTER_AUTH_URL=http://localhost:5173
```

### 5.1 Banco de dados

`DATABASE_URL` é a string de conexão do banco MySQL/TiDB usado somente na demonstração. Use um banco separado do banco de produção.

Exemplo de formato:

```text
mysql://usuario:senha@servidor:3306/abrave_demonstracao
```

Não coloque a senha diretamente neste guia nem em qualquer arquivo versionado.

### 5.2 Chave de autenticação

Gere uma chave exclusiva para o ambiente de demonstração. Em sistemas Linux ou macOS:

```bash
openssl rand -hex 32
```

Copie o resultado para `BETTER_AUTH_SECRET` no arquivo `.env`.

Não reutilize a chave de outro ambiente.

### 5.3 URL de autenticação

Em execução local, use:

```env
BETTER_AUTH_URL=http://localhost:5173
```

Em uma prévia hospedada, informe a URL HTTPS exata da prévia. Não informe o domínio oficial enquanto a produção não estiver autorizada e configurada.

O arquivo `.env` é ignorado pelo Git. Confirme antes de publicar:

```bash
git status --short --ignored
```

O arquivo `.env` deve aparecer como ignorado, nunca como arquivo pronto para commit.

## 6. Criar ou preparar o banco da demonstração

Com o banco acessível e `DATABASE_URL` configurada, execute:

```bash
npm run migrate
```

O comando cria a tabela de controle das migrations e aplica, em ordem, os arquivos de `server/migrations/` que ainda não foram registrados.

A sequência atual inclui as migrations de:

1. Associados e solicitações.
2. Autenticação.
3. Área do associado.
4. Painel administrativo.
5. Financeiro.
6. Pagamentos PIX.
7. Transparência.
8. Comunicação.

Uma execução bem-sucedida exibe:

```text
[ABRAVE] schema atualizado com sucesso
```

Se ocorrer erro de conexão, confira `DATABASE_URL`, a disponibilidade do banco, a porta, o usuário, a senha e as permissões do banco.

## 7. Iniciar a demonstração

Execute:

```bash
npm run dev
```

O Vite iniciará o portal e a API integrada. Abra o endereço mostrado no terminal, normalmente:

```text
http://localhost:5173
```

Para permitir acesso por outro computador da mesma rede, o script já usa `--host 0.0.0.0`. A rede e o firewall ainda precisam permitir a porta escolhida.

Para encerrar a demonstração, pressione `Ctrl+C` no terminal.

## 8. Roteiro de apresentação ao cliente

Use a seguinte sequência para mostrar o sistema:

1. Abra a página inicial e apresente a identidade visual.
2. Mostre as páginas institucionais e a navegação responsiva.
3. Abra a área de associação e preencha um cadastro de teste.
4. Mostre o protocolo e a situação do cadastro.
5. Entre no painel administrativo com uma conta de demonstração autorizada.
6. Consulte o cadastro criado e os status disponíveis.
7. Mostre a área do associado com dados de teste.
8. Apresente a carteirinha digital e o QR Code de demonstração.
9. Abra os módulos de anuidades, pagamentos, transparência e comunicação.
10. Publique ou consulte um evento e uma notícia de teste.
11. Explique que o PIX exibido é simulado e não movimenta dinheiro real.
12. Mostre o relatório de auditoria e as limitações antes de falar em produção.

Use apenas contas e dados preparados para a demonstração. Não use dados pessoais reais sem autorização formal.

## 9. Criar um administrador de demonstração

O projeto possui o script `server/create-admin.js`. Ele recebe e-mail, nome e senha pela linha de comando:

```bash
node server/create-admin.js <email> <nome> <senha>
```

Exemplo com dados fictícios:

```bash
node server/create-admin.js admin.demo@example.com "Administrador de Demonstração" "TroqueEstaSenha-123"
```

Escolha uma senha temporária e troque ou remova a conta após a apresentação. Não registre a senha no GitHub.

O usuário precisa receber o perfil administrativo adequado no banco para acessar as funções da diretoria. Faça essa configuração somente com uma conta de demonstração e com autorização da ABRAVE.

## 10. Validar o build de produção

Antes de apresentar uma prévia, execute:

```bash
npm run build
```

O comando gera a pasta `dist/`. Essa pasta é um artefato local e permanece fora do Git por meio do `.gitignore`.

O build concluído confirma que o frontend foi compilado. Ele não equivale à homologação de produção nem substitui os testes de infraestrutura, banco, domínio e navegador.

## 11. Executar a auditoria de dependências

Verifique dependências de produção com:

```bash
npm audit --omit=dev --audit-level=high
```

A entrega de demonstração foi validada com retorno de zero vulnerabilidades no nível alto configurado. Execute o comando novamente após qualquer alteração de dependência.

Também confira espaços, conflitos e problemas de formatação no patch:

```bash
git diff --check
```

## 12. Executar os testes E2E disponíveis

Os testes em `tests/` precisam de:

- `DATABASE_URL` configurada.
- Uma aplicação acessível.
- `MANUS_WEBDEV_TEST_BASE_URL` apontando para a URL da aplicação.

Defina a URL da aplicação antes de executar um teste:

```bash
export MANUS_WEBDEV_TEST_BASE_URL=http://localhost:5173
node --test tests/communication-api.test.js
```

No Windows PowerShell:

```powershell
$env:MANUS_WEBDEV_TEST_BASE_URL="http://localhost:5173"
node --test tests/communication-api.test.js
```

Os testes criam dados temporários no banco. Use uma base exclusiva de testes ou de demonstração. Não aponte esses testes para o banco de produção.

Os arquivos de teste disponíveis cobrem associados, área do associado, administração, PIX, transparência e comunicação. Execute cada arquivo separadamente quando precisar investigar um módulo:

```bash
node --test tests/association-api.test.js
node --test tests/member-area.test.js
node --test tests/admin-api.test.js
node --test tests/pix-api.test.js
node --test tests/transparency-api.test.js
node --test tests/communication-api.test.js
```

## 13. Checklist antes de publicar no GitHub

Execute:

```bash
git status --short
git diff --check
git ls-files
```

Confirme os pontos abaixo:

- `.env` não aparece como arquivo rastreável.
- Senhas e chaves não aparecem em arquivos versionados.
- Documentos pessoais não foram adicionados.
- `tidb-slow.log` não foi adicionado.
- `dist/` e `node_modules/` não foram adicionados.
- A URL usada nos testes não contém credenciais.
- O README e este guia não contêm dados institucionais não aprovados.
- O `npm audit` foi executado depois da última alteração de dependências.
- O `npm run build` foi concluído.

Para revisar os arquivos que entrarão no commit:

```bash
git diff --cached --name-status
```

Só faça `git add`, `git commit` e `git push` depois de revisar o destino e a visibilidade do repositório.

## 14. O que não deve ser ativado nesta demonstração

Não ative nesta etapa:

- Domínio oficial.
- Banco de produção.
- Armazenamento definitivo de documentos.
- E-mails institucionais reais.
- Credenciais reais de provedor PIX.
- Cobranças PIX reais.
- Backups de produção.
- Contas administrativas definitivas.
- Dados pessoais oficiais sem autorização.

O modo PIX de demonstração serve para apresentar telas e fluxos. Ele não confirma pagamentos bancários e não deve ser usado para receber valores.

## 15. Pendências para uma futura produção

O relatório da Etapa 11 registra pendências que precisam de tratamento e homologação própria:

- Rate limiting e controle de tentativas de acesso.
- Recuperação de senha com provedor de e-mail configurado.
- Backup e restauração testados.
- Política e processos formais de LGPD.
- Testes E2E em navegadores, celulares e tablets.
- Configuração de domínio e HTTPS de produção.
- Conta institucional para o provedor PIX.
- Monitoramento e procedimento de resposta a incidentes.

A publicação desta demonstração não autoriza a implantação definitiva.

## 16. Estrutura principal do projeto

```text
abrave/
├── public/                 # Arquivos públicos e manifesto de rotas
├── src/                    # Interface React e estilos
├── server/                 # API, autenticação, banco e migrations
│   └── migrations/         # Evolução do schema do banco
├── tests/                  # Testes de API e fluxos de módulos
├── .env.example            # Modelo sem segredos
├── architecture.md         # Arquitetura consolidada
├── requirements.md         # Requisitos consolidados
├── auditoria-etapa-11.md  # Resultado da auditoria técnica
├── package.json            # Scripts e dependências
└── vite.config.js          # Vite com API integrada
```

## 17. Responsabilidade sobre o código e os dados

O repositório, o banco, as contas administrativas, os documentos e as credenciais devem permanecer sob controle da ABRAVE. O acesso ao repositório deve ser concedido somente às pessoas autorizadas pela associação.

A criação de um repositório público deve ser uma decisão específica da ABRAVE. Caso o código permaneça privado, o cliente pode receber acesso como colaborador ou visualizar uma prévia hospedada em ambiente de demonstração.
