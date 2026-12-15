/** The gallery's own server, for both contenders: the package's Tailwind plugin and nothing else. */
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { GALLERY_PORT } from './shared.ts'

// oxlint-disable-next-line import/no-default-export -- Vite reads a config's default export
export default defineConfig({
  root: import.meta.dirname,
  logLevel: 'warn',
  plugins: [
    tailwindcss(),
    {
      // The fixtures mount on import, and the package's `sideEffects` list would let the bundler drop them.
      name: 'keep-fixtures',
      transform: (code, id) =>
        id.includes('/tests/layout/') && !id.includes('.css')
          ? { code, map: null, moduleSideEffects: 'no-treeshake' }
          : undefined,
    },
  ],
  define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  build: {
    rolldownOptions: {
      input: `${import.meta.dirname}/gallery.html`,
      logLevel: 'silent',
    },
  },
  preview: { host: '127.0.0.1', port: GALLERY_PORT, strictPort: true },
})
