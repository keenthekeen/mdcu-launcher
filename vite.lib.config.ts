import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// Library build: one ES module with the bundled services.json inlined as the fallback list.
// Type declarations are emitted separately by `tsc -p tsconfig.build.json`.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: true,
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      formats: ['es'],
      fileName: () => 'index.js',
    },
  },
  plugins: [{
    name: 'copy-services-json',
    closeBundle() {
      copyFileSync(resolve(import.meta.dirname, 'src/services.json'), resolve(import.meta.dirname, 'dist/services.json'))
    },
  }],
})
