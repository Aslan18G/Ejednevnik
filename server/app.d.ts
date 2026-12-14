export const DEFAULT_DB_PATH: string
export const DEFAULT_DIST_DIR: string
export function createApiApp(options?: {
  dbPath?: string
  serveStatic?: boolean
  staticDir?: string
}): {
  app: (req: unknown, res: unknown, next: (err?: unknown) => void) => void
  db: { close(): void }
}
