import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // the portfolio, and a page that shows the question block on its own
      input: { main: resolve(import.meta.dirname, 'index.html'), questionBlock: resolve(import.meta.dirname, 'question-block.html') },
    },
  },
})
