import { lingui } from '@lingui/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { compile } from '@mdx-js/mdx'
import { basalt } from 'basalt-ui/vite'
import remarkGfm from 'remark-gfm'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

// The plugin list `basalt-ui init --profile app` writes (router first, then react, tailwindcss,
// basalt), plus the MDX compile below. The one workspace difference from a consumer: `basalt-ui`'s
// script subpaths resolve to the package's `src/`, so a source edit reloads without a build. Its
// stylesheets (`basalt-ui/*.css`) resolve through the package exports to `dist/`, as in a consumer,
// and so does the graph `basalt()` reads for the peer gate and `.basalt/sources.css`: after a
// change to a package stylesheet or to the classes a part writes, run `bun run build` in
// packages/basalt-ui.
const basaltSrc = fileURLToPath(new URL('../../packages/basalt-ui/src', import.meta.url))

// Authored `.mdx` is compiled here, at build time, into a module; MDX text is never evaluated at
// runtime. The output calls `react/jsx-runtime` directly, so it needs no JSX transform.
const mdx = (): Plugin => ({
  name: 'playground-mdx',
  enforce: 'pre',
  async transform(code, id) {
    if (!id.endsWith('.mdx')) return null
    const file = await compile(code, { remarkPlugins: [remarkGfm] })
    return { code: String(file), map: null }
  },
})

// Dev only: the marks toolbar loads on the dev server; `vite build` leaves it out.
const marksToolbar = (): Plugin => ({
  name: 'marks-toolbar',
  apply: 'serve',
  transformIndexHtml: () => [
    {
      tag: 'script',
      attrs: { src: '/marks/toolbar.js', 'data-repo': 'basalt-ui' },
      injectTo: 'body',
    },
  ],
})

export default defineConfig({
  // The path the build is served under; the marketing image serves it at `/demo/`.
  base: process.env['PLAYGROUND_BASE'] ?? '/',
  define: {
    // Package source reads `process.env.NODE_ENV` to fold its dev-only code; a consumer's dep
    // optimizer replaces it in dist, the source served here needs the define.
    'process.env.NODE_ENV': JSON.stringify(process.env['NODE_ENV'] ?? 'development'),
  },
  resolve: {
    alias: [{ find: /^basalt-ui(?=\/|$)(?!.*\.css$)/, replacement: basaltSrc }],
    // One React: the package's own dev install must not hand its source a second copy.
    dedupe: ['react', 'react-dom'],
  },
  server: {
    port: 7710,
    strictPort: true,
    allowedHosts: ['basalt-playground.test', 'basalt-playground.mini.jkrumm.com'],
    // Dev only: the factory's marks listener. The path is unchanged.
    proxy: { '/marks': 'http://127.0.0.1:7796' },
  },
  build: {
    rolldownOptions: {
      output: {
        // The public demo sits behind a per-visitor request limit (burst 200), and a route-per-file
        // split left a cold load asking for 279 assets: some were answered 429 and the page stayed
        // blank. Everything the entry imports goes into one chunk (React apart, so it stays cached),
        // about 20 requests. This replaces basalt()'s vendor groups. A group merging the lazy chunks
        // by size is no fix: at 50 kB and more the build threw on load.
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
              priority: 1,
            },
            { name: 'initial', tags: ['$initial'] },
          ],
        },
      },
    },
  },
  plugins: [
    mdx(),
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    // Compiles the message macros and loads `.po` catalogues (`lingui.config.ts`).
    lingui({ macroTransform: true }),
    react(),
    tailwindcss(),
    basalt(),
    marksToolbar(),
  ],
})
