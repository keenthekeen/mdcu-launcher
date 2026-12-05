import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// Library build: one ES module with both bundled lists (staff and student) inlined as fallbacks.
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
      for (const file of ['services.json', 'services-student.json']) {
        copyFileSync(resolve(import.meta.dirname, 'src', file), resolve(import.meta.dirname, 'dist', file))
      }
    },
  }],
})
