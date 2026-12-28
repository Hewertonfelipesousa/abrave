import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { toNodeHandler } from 'better-auth/node'
import { createAssociationApi } from './server/api.js'
import { ensureSchema } from './server/db.js'
import { auth } from './server/auth.js'

const authHandler = toNodeHandler(auth)

export default defineConfig({
  base: '/abrave/',
  plugins: [
    react(),
    {
      name: 'abrave-association-api',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url?.startsWith('/api/auth')) return authHandler(req, res)
          return next()
        })
        server.middlewares.use('/api', createAssociationApi())
        ensureSchema().catch(error => console.error('[ABRAVE] migration error:', error.message))
      },
    },
  ],
})
