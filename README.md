# ABRAVE — Plataforma de demonstração

Portal institucional e área de gestão da **ABRAVE — Associação Brasileira de Vaqueiros e Empresários**.

Este repositório corresponde a uma demonstração técnica para apresentação ao cliente. Ele **não representa uma implantação de produção** e não ativa domínio definitivo, banco de produção, armazenamento definitivo, e-mails institucionais ou PIX real.

## Requisitos

- Node.js 20 ou superior
- npm
- Banco MySQL/TiDB compatível para executar a API e as migrations

## Instalação local

```bash
npm install
cp .env.example .env
```

Preencha o `.env` somente com valores locais ou de demonstração. Nunca versionar credenciais, chaves privadas, documentos de associados ou o arquivo `.env`.

Para preparar o banco de demonstração, configure as variáveis de conexão exigidas pelo ambiente e execute:

```bash
npm run migrate
```

Para iniciar o portal:

```bash
npm run dev
```

O frontend pode ser validado com:

```bash
npm run build
```

## Escopo demonstrado

- Portal institucional responsivo.
- Cadastro e gestão de associados.
- Área restrita do associado.
- Painel administrativo e permissões.
- Carteirinha digital e documentos protegidos.
- Financeiro, transparência e comunicação.
- Fluxo PIX em modo de demonstração/teste, sem credenciais ou conta real.

## Situação de segurança e homologação

A auditoria da Etapa 11 registrou correções defensivas em autenticação, autorização, documentos, limites de JSON, headers HTTP, mensagens de erro e validação de origem. O relatório também registra pendências para uma futura homologação de produção, incluindo rate limiting, recuperação de senha, backup/restauração, formalização LGPD e testes E2E/browser.

Portanto, esta versão deve ser usada apenas para avaliação e demonstração. A ativação de produção exige uma etapa própria, com configuração e autorização da ABRAVE.

## Dados institucionais

Não adicionar neste repositório dados oficiais ainda não fornecidos ou aprovados pela ABRAVE. Credenciais, documentos pessoais, logs operacionais e arquivos de ambiente permanecem fora do versionamento.
