# Referências técnicas da Etapa 5

- Better Auth — Email & Password: https://better-auth.com/docs/authentication/email-password
  - `emailAndPassword.enabled: true`; métodos `signUp.email`, `signIn.email`, `requestPasswordReset` e `resetPassword`.
  - A função de envio de recuperação depende de um provedor de e-mail configurado.
- Better Auth — Installation: https://better-auth.com/docs/installation
  - Instalação por `npm install better-auth`; handler em `/api/auth/*`; banco persistente para usuários e sessões.
- Better Auth — Express/Node: https://better-auth.com/docs/integrations/express
  - `toNodeHandler(auth)` para montar o handler e `auth.api.getSession({ headers: fromNodeHeaders(req.headers) })` no backend.
- Better Auth — MySQL: https://better-auth.com/docs/adapters/mysql
  - O pool `mysql2/promise` pode ser entregue diretamente ao Better Auth; o schema usa as tabelas `user`, `session`, `account` e `verification`.
- Better Auth — Security: https://better-auth.com/docs/reference/security
  - Sessões server-side, hashing scrypt, proteção CSRF/origin e cookies HttpOnly.
- Better Auth — Cookies: https://better-auth.com/docs/concepts/cookies
  - Para Preview HTTPS embutido, cookies precisam ser compatíveis com contexto cross-site: `SameSite=None; Secure; HttpOnly`.
- Manus Webdev — Authentication: `/home/ubuntu/skills/webdev/references/authentication.md`
  - API privada deve autenticar/autorizar no backend; o cookie não substitui as verificações de propriedade.
- Manus Webdev — Isolated test environment: `/home/ubuntu/skills/webdev/references/isolated-test-environment.md`
  - Testes de migration e fluxos HTTP com escrita devem usar `manus-webdev-test` e banco isolado.
