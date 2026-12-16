import { createServer } from 'vite'

/** Carica i file TypeScript dell'app com'è, senza browser: sono solo conti */
export async function carica() {
  const vite = await createServer({ configFile: false, envDir: 'prove', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', optimizeDeps: { noDiscovery: true }, logLevel: 'error' })
  const P = '/src/features/planimetrie/'
  return { modulo: (f) => vite.ssrLoadModule(P + f), chiudi: () => vite.close() }
}
