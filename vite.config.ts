import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Só no `pnpm dev`: serve /api/manifest como a Vercel serve (o Vite não roda a pasta api/), para o app dos convidados ser instalável também em localhost. */
function devManifestApi(): Plugin {
  return {
    name: 'dev-manifest-api',
    configureServer(server) {
      server.middlewares.use('/api/manifest', async (req, res) => {
        const { default: handler } = await server.ssrLoadModule('/api/manifest.ts')
        const query = Object.fromEntries(new URL(req.url ?? '', 'http://localhost').searchParams)
        const out = {
          setHeader: (k: string, v: string) => res.setHeader(k, v),
          status(code: number) {
            res.statusCode = code
            return out
          },
          json(body: unknown) {
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify(body))
          },
          send: (body: string) => res.end(body),
        }
        handler({ query }, out)
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), devManifestApi()],
})
