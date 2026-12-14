import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { createApiApp } from './server/app.js'
import { attachSignaling } from './server/signaling.js'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

function dennikApiPlugin(): Plugin {
  return {
    name: 'dennik-api',
    configureServer(server) {
      const { app: apiApp, db } = createApiApp({
        dbPath:
          process.env.DB_PATH ||
          path.join(rootDir, 'server', 'data', 'planner.db'),
      })

      server.middlewares.use((req, res, next) => {
        const url = req.url ?? ''
        if (url === '/api' || url.startsWith('/api/') || url.startsWith('/api?')) {
          apiApp(req, res, next)
          return
        }
        next()
      })

      const httpServer = server.httpServer as unknown as Parameters<
        typeof attachSignaling
      >[0] | null
      const signaling = httpServer ? attachSignaling(httpServer, db) : null

      server.httpServer?.on('close', () => {
        try {
          signaling?.close()
        } catch {
          // ignore close errors
        }
        try {
          db.close()
        } catch {
          // ignore close errors
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), dennikApiPlugin()],
})
