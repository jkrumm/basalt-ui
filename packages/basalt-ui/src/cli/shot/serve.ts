import { closeSync, createReadStream, existsSync, openSync, readSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream } from 'node:stream/web'

import { ShotError } from './playwright'

const FETCH_MODES = new Set(['cors', 'same-origin', 'navigate'])

/** The types a built SPA serves; Chromium refuses a module script with any other type than JavaScript. */
export const MIME: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.map': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
}

/** An XML prolog, comments and a doctype may stand before the root element. */
const SVG_HEAD = /^\s*(?:(?:<\?xml[^>]*>|<!--(?:(?!-->)[\s\S])*-->|<!DOCTYPE[^>]*>)\s*)*<svg[\s/>]/i

/** A file with no extension names no type, and Chromium draws no SVG mask or image without one. */
function sniffSvg(file: string): string | undefined {
  const head = Buffer.alloc(4096)
  const fd = openSync(file, 'r')
  try {
    const read = readSync(fd, head)
    return SVG_HEAD.test(head.toString('utf8', 0, read)) ? MIME['.svg'] : undefined
  } finally {
    closeSync(fd)
  }
}

export const typeOf = (file: string): string => {
  const ext = extname(file).toLowerCase()
  return (ext === '' ? sniffSvg(file) : MIME[ext]) ?? 'application/octet-stream'
}

type Header = (name: string) => string | null

/**
 * With a proxy live only the shot's own page may reach this port: its Host, no foreign Origin, no
 * cross-site request, and no cross-origin no-Origin request (a `no-cors` image or form from another
 * local page). A same-origin `no-cors` load (the app's own stylesheet) is fine.
 */
function fromOwnBrowser(header: Header, own: string): boolean {
  const origin = header('origin')
  const mode = header('sec-fetch-mode')
  const site = header('sec-fetch-site')
  if (header('host') !== own) return false
  if (origin !== null) return origin === `http://${own}`
  if (site === 'cross-site') return false
  return mode === null || FETCH_MODES.has(mode) || site === 'same-origin'
}

const headerOf =
  (req: IncomingMessage): Header =>
  (name) => {
    const value = req.headers[name]
    return value === undefined ? null : Array.isArray(value) ? value.join(', ') : value
  }

/** The incoming request as a fetch `Request`, the shape the proxy reads. */
async function toRequest(req: IncomingMessage, own: string): Promise<Request> {
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined) continue
    for (const one of Array.isArray(value) ? value : [value]) headers.append(name, one)
  }
  const method = req.method ?? 'GET'
  const chunks: Buffer[] = []
  if (method !== 'GET' && method !== 'HEAD') for await (const chunk of req) chunks.push(chunk)
  return new Request(`http://${own}${req.url ?? '/'}`, {
    method,
    headers,
    ...(chunks.length > 0 ? { body: Buffer.concat(chunks) } : {}),
  })
}

async function send(res: ServerResponse, response: Response): Promise<void> {
  const headers: Record<string, string | string[]> = {}
  for (const [name, value] of response.headers) headers[name] = value
  const cookies = response.headers.getSetCookie()
  if (cookies.length > 0) headers['set-cookie'] = cookies
  res.writeHead(response.status, headers)
  if (response.body && response.headers.get('content-type')?.startsWith('text/event-stream')) {
    // An event stream never ends on its own: hand each chunk on, and cancel it when the page goes.
    res.flushHeaders()
    await pipeline(Readable.fromWeb(response.body as unknown as ReadableStream), res)
    return
  }
  res.end(Buffer.from(await response.arrayBuffer()))
}

/** A site's route with no page in the built dir fails by name, before a browser starts: a shot never grades another page. */
export function assertRoutesBuilt(root: string, distDir: string, routes: readonly string[]): void {
  for (const route of routes) {
    const pathname = new URL(route, 'http://x').pathname
    if (distFile(resolve(root), pathname, false) === null) {
      throw new ShotError(
        `route ${route} has no page in ${distDir}: expected ${pathname.replace(/\/$/, '') || ''}.html or ${pathname.replace(/\/?$/, '/')}index.html`,
      )
    }
  }
}

/** A running server: its origin and the stop that closes every open connection. */
export type Served = { origin: string; stop: () => void }

/**
 * The file a static host answers `pathname` with: the file itself, `<path>/index.html`, then
 * `<path>.html` (Astro's build.format 'file'). A miss is `null`; with `spa` a miss falls back to the root
 * index.html (a single-page app's client routes) when the path is extensionless or the request asks for
 * HTML (`page`: a route such as `/draw/a.excalidraw`); a missing asset stays a miss.
 */
export function distFile(
  root: string,
  pathname: string,
  spa: boolean,
  page = false,
): string | null {
  let decoded: string
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }
  const file = normalize(join(root, decoded))
  if (file !== root && !file.startsWith(root + sep)) return null
  if (existsSync(file) && statSync(file).isFile()) return file
  const own = join(file, 'index.html')
  if (existsSync(own) && statSync(own).isFile()) return own
  if (file !== root && existsSync(`${file}.html`)) return `${file}.html`
  if (!spa || (!page && /\.[a-z0-9]+$/i.test(pathname))) return null
  const index = join(root, 'index.html')
  return existsSync(index) ? index : null
}

/**
 * Static server for a built dir on `node:http`: real files as-is, a directory with its own index.html
 * serves that (a static site's `/guides/`), `<route>.html` serves a file-format route, other
 * extensionless misses and HTML navigations fall back to the root index.html (an SPA's routes) unless
 * `spa` is false, where they are a 404; `proxy` answers first. A missing dir throws before anything listens.
 */
export function serveDist(
  distDir: string,
  proxy?: (req: Request) => Promise<Response | null>,
  { spa = true }: { spa?: boolean } = {},
): Promise<Served> {
  const root = resolve(distDir)
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    throw new ShotError(`--dist ${distDir} is not a directory`)
  }
  let own = ''
  const answer = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    try {
      // With a proxy live, only the shot's own browser may talk to this port (no DNS rebinding, no other page).
      if (proxy && !fromOwnBrowser(headerOf(req), own)) {
        return void res.writeHead(403).end('forbidden')
      }
      const proxied = proxy ? await proxy(await toRequest(req, own)) : null
      if (proxied) return await send(res, proxied)
      const { pathname } = new URL(req.url ?? '/', `http://${own}`)
      const file = distFile(root, pathname, spa, req.headers.accept?.includes('text/html'))
      if (file === null) return void res.writeHead(404).end('not found')
      res.writeHead(200, {
        'content-type': typeOf(file),
        'cache-control': extname(file) === '.html' ? 'no-store' : 'max-age=3600',
      })
      createReadStream(file).pipe(res)
    } catch {
      // A stream the page left, or the origin broke, is already on the wire: drop the connection.
      if (res.headersSent) return void res.destroy()
      res.writeHead(400)
      res.end('bad request')
    }
  }
  const server = createServer((req, res) => void answer(req, res))
  return new Promise((done, failed) => {
    server.once('error', failed)
    server.listen(0, '127.0.0.1', () => {
      own = `127.0.0.1:${(server.address() as AddressInfo).port}`
      done({
        origin: `http://${own}`,
        stop: () => {
          server.closeAllConnections()
          server.close()
        },
      })
    })
  })
}
