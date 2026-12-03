/**
 * `basalt({ app: { serviceWorker: 'shell' } })`: a shell-only worker with no dependency. At build it
 * emits `sw.js`, which precaches the page and the built assets, and registers it from index.html. The
 * page is network first with the precached copy for offline; a precached asset is cache first; every
 * other request, `/api` included, is left to the browser and nothing is written to the cache at
 * runtime, so the cached page and its assets are always of one build.
 */
import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

const SHELL_ASSET = /\.(?:js|mjs|css|woff2?|wasm|svg|png|jpe?g|gif|webp|avif|ico)$/

/** The worker's source for these built files (relative to the worker) and this build's version. */
export function shellWorkerSource(
  assets: readonly string[],
  version: string,
  base: string,
): string {
  // Per base, so two apps on one origin never delete each other's cache.
  const prefix = `basalt-shell:${base}:`
  return `const PREFIX = ${JSON.stringify(prefix)}
const CACHE = PREFIX + ${JSON.stringify(version)}
const SHELL = new URL('./', self.location).href
const ASSETS = ${JSON.stringify(assets)}.map((file) => new URL(file, self.location).href)
const PRECACHED = new Set(ASSETS)

async function precache() {
  const cache = await caches.open(CACHE)
  const shell = await fetch(SHELL, { cache: 'reload' })
  // A login redirect or an error page must never become the offline shell.
  if (!shell.ok || shell.redirected) throw new Error('basalt shell worker: the page did not load')
  await cache.addAll(ASSETS)
  await cache.put(SHELL, shell)
}

// No skipWaiting: the new worker takes over once the old one's tabs are closed, so an open tab keeps
// the assets of its own build.
self.addEventListener('install', (event) => event.waitUntil(precache()))

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(PREFIX) && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

// ignoreVary: a module script sends an Origin header the precache request did not.
const cached = (url) => caches.open(CACHE).then((cache) => cache.match(url, { ignoreVary: true }))

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (PRECACHED.has(url.href)) {
    event.respondWith(cached(url.href).then((hit) => hit ?? fetch(request)))
    return
  }
  if (request.mode !== 'navigate') return
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return
  event.respondWith(
    fetch(request).catch(() => cached(SHELL).then((hit) => hit ?? Response.error())),
  )
})
`
}

const registration = (base: string): string =>
  `if('serviceWorker' in navigator)addEventListener('load',function(){navigator.serviceWorker.register(${JSON.stringify(`${base}sw.js`)})})`

/** Build only: a dev server gets neither the worker nor its registration. */
export function shellWorkerPlugin(): Plugin {
  let base = '/'
  return {
    name: 'basalt:shell-worker',
    apply: 'build',
    enforce: 'post',
    applyToEnvironment: (environment) => environment.name === 'client',
    configResolved(config) {
      base = config.base
    },
    transformIndexHtml() {
      return [{ tag: 'script', children: registration(base), injectTo: 'body' }]
    },
    generateBundle(_, bundle) {
      const page = bundle['index.html']
      if (page?.type !== 'asset') {
        this.warn("serviceWorker: 'shell' needs an index.html; this build has none, so no sw.js")
        return
      }
      const assets = Object.keys(bundle)
        .filter((file) => SHELL_ASSET.test(file) && file !== 'sw.js')
        .toSorted()
      // The page is in the version: a change to index.html alone must replace the cached shell.
      const version = createHash('sha256')
        .update(JSON.stringify(assets))
        .update(page.source)
        .digest('hex')
        .slice(0, 12)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: shellWorkerSource(assets, version, base),
      })
    },
  }
}
