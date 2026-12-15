// Builds src/watch/selftest.ts for Node (a headless check of the watch model); run it with `npm run selftest:watch`.
import { defineConfig } from 'vite'

export default defineConfig({
  build: { ssr: 'src/watch/selftest.ts', outDir: 'dist-test', emptyOutDir: true, copyPublicDir: false, rollupOptions: { output: { format: 'es' } } },
  ssr: { noExternal: ['three'] },
})
