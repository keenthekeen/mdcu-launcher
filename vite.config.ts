import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

const here = import.meta.dirname
// Hosted lists, one per audience; each src/ file is the single source for its URL.
const LISTS = ['services.json', 'services-student.json']
const LIB = resolve(here, 'dist/index.js')
const LOGO = resolve(here, 'site/mdcu.webp')

// CORS allowlist; each "*" is one DNS label. Keep in sync with the map in nginx.conf.
// On the dev server, Vite's own CORS also stays on and allows any localhost origin
// (e.g. http://localhost:5173), which production does not.
const CORS_ORIGINS = [
  /^https:\/\/[a-z0-9-]+\.aa\.md\.chula\.ac\.th$/,
  /^https:\/\/[a-z0-9-]+\.md\.chula\.ac\.th$/,
  /^https:\/\/[a-z0-9-]+\.docchula\.com$/,
  /^https:\/\/docchula\.com$/,
  /^https:\/\/[a-z0-9-]+\.flick\.docchula\.com$/,
  /^http:\/\/[a-z0-9-]+\.localhost:8000$/,
  /^http:\/\/[a-z0-9-]+\.local:8000$/,
  /^http:\/\/[a-z0-9-]+\.localhost:5173$/,
  /^http:\/\/localhost:4200$/,
]

/** Echoes an allowed Origin back, as nginx does; other origins get no CORS header. */
function setCors(req: { headers: Record<string, string | string[] | undefined> }, res: { setHeader(name: string, value: string): unknown }): void {
  const origin = req.headers.origin
  res.setHeader('Vary', 'Origin')
  if (typeof origin === 'string' && CORS_ORIGINS.some(re => re.test(origin))) res.setHeader('Access-Control-Allow-Origin', origin)
}

/**
 * Publishes the launcher's static files next to the test page:
 * - /services.json          the hosted staff list (from src/services.json)
 * - /services-student.json  the hosted student list (from src/services-student.json)
 * - /mdcu.webp              the faculty logo, the student menu's badge (from site/mdcu.webp)
 * - /mdcu-launcher.js       the library bundle, for pages without a bundler (needs `pnpm build:lib` first)
 * In production nginx adds the CORS and Cache-Control headers (see nginx.conf);
 * the dev server mimics them so caching can be tried locally.
 */
function launcherStatic(): Plugin {
  return {
    name: 'launcher-static',
    configureServer(server) {
      for (const file of LISTS) {
        server.middlewares.use(`/${file}`, (req, res) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          setCors(req, res)
          res.setHeader('Cache-Control', 'public, max-age=60')
          res.end(readFileSync(resolve(here, 'src', file)))
        })
      }
      server.middlewares.use('/mdcu.webp', (req, res) => {
        res.setHeader('Content-Type', 'image/webp')
        setCors(req, res)
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
        res.setHeader('Cache-Control', 'public, max-age=60')
        res.end(readFileSync(LOGO))
      })
    },
    generateBundle() {
      for (const file of LISTS) this.emitFile({ type: 'asset', fileName: file, source: readFileSync(resolve(here, 'src', file)) })
      this.emitFile({ type: 'asset', fileName: 'mdcu.webp', source: readFileSync(LOGO) })
      if (existsSync(LIB)) {
        this.emitFile({ type: 'asset', fileName: 'mdcu-launcher.js', source: readFileSync(LIB) })
      } else {
        this.warn('dist/index.js not found: run `pnpm build:lib` first to publish /mdcu-launcher.js')
      }
    },
  }
}

// Static site: the test page plus the hosted lists, served by nginx (see Dockerfile).
export default defineConfig({
  root: 'site',
  publicDir: false,
  plugins: [launcherStatic()],
  build: {
    outDir: resolve(here, 'dist-site'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(here, 'site/index.html'),
        frame: resolve(here, 'site/frame.html'),
      },
    },
  },
})
