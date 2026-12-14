export function attachSignaling(
  httpServer: import('node:http').Server,
  db: { close(): void },
): { close(): void }
