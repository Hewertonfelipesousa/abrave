import { ensureSchema } from './db.js'

try {
  await ensureSchema()
  console.log('[ABRAVE] schema atualizado com sucesso')
  process.exit(0)
} catch (error) {
  console.error('[ABRAVE] falha na migration:', error.message)
  process.exit(1)
}
