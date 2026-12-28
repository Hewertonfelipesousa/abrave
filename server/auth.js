import 'dotenv/config'
import { betterAuth } from 'better-auth'
import { getPool } from './db.js'

const trustedOrigins = async request => {
  const configured = String(process.env.BETTER_AUTH_URL || '').trim()
  const localOrigins = process.env.NODE_ENV === 'production' ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173']
  return [...new Set([configured, ...localOrigins].filter(Boolean))]
}

export const auth = betterAuth({
  database: getPool(),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL || undefined,
  basePath: '/api/auth',
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
    requireEmailVerification: false,
    sendResetPassword: async () => {
      // O provedor de e-mail da ABRAVE será conectado antes da publicação.
      // A resposta da API permanece genérica para evitar enumeração de contas.
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  advanced: {
    trustedProxyHeaders: true,
    useSecureCookies: true,
    defaultCookieAttributes: {
      sameSite: 'none',
      secure: true,
      httpOnly: true,
    },
    database: { joins: true },
  },
})
