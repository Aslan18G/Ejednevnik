import fs from 'node:fs'
import http from 'node:http'
import {
  createApiApp,
  DEFAULT_DB_PATH,
  DEFAULT_DIST_DIR,
} from './app.js'
import { attachSignaling } from './signaling.js'

const PORT = Number(process.env.PORT) || 3001

const { app, db } = createApiApp({
  dbPath: process.env.DB_PATH || DEFAULT_DB_PATH,
  serveStatic: true,
  staticDir: DEFAULT_DIST_DIR,
})

const server = http.createServer(app)
const signaling = attachSignaling(server, db)

server.listen(PORT, () => {
  console.log(`Денник API запущен: http://localhost:${PORT}`)
  if (fs.existsSync(DEFAULT_DIST_DIR)) {
    console.log(`Фронтенд доступен: http://localhost:${PORT}`)
  }
})

function shutdown() {
  try {
    signaling.close()
  } catch {
    // ignore close errors
  }
  server.close(() => {
    try {
      db.close()
    } catch {
      // ignore close errors
    }
    process.exit(0)
  })
  setTimeout(() => process.exit(0), 2000).unref()
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
