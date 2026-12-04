import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

const here = import.meta.dirname
const SERVICES = resolve(here, 'src/services.json')
const LIB = resolve(here, 'dist/index.js')

/**
 * Publishes the launcher's static files next to the test page:
 * - /services.json      the hosted list (src/services.json is the single source)
 * - /mdcu-launcher.js   the library bundle, for pages without a bundler (needs `pnpm build:lib` first)
 * In production nginx adds the CORS and Cache-Control headers (see nginx.conf);
 * the dev server mimics them so caching can be tried locally.
 */
function launcherStatic(): Plugin {
  return {
    name: 'launcher-static',
    configureServer(server) {
      server.middlewares.use('/services.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader('Cache-Control', 'public, max-age=60')
        res.end(readFileSync(SERVICES))
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'services.json', source: readFileSync(SERVICES) })
      if (existsSync(LIB)) {
        this.emitFile({ type: 'asset', fileName: 'mdcu-launcher.js', source: readFileSync(LIB) })
      } else {
        this.warn('dist/index.js not found: run `pnpm build:lib` first to publish /mdcu-launcher.js')
      }
    },
  }
}

// Static site: the test page plus the hosted services.json, served by nginx (see Dockerfile).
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
