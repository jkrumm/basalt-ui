/**
 * `defineStates` and `serveStates`: screen states from fixtures. One server holds the built app and its
 * API at one origin, and `?lab=<name>` picks the state whose fixed answers the page gets, so an empty,
 * busy or failed screen opens without a backend. The server has no logic: a write returns its fixed
 * answer. Node modules load on first use, so the rest of `basalt-ui/testing` still imports in a browser.
 */

import type { IncomingMessage, ServerResponse } from 'node:http'

/** What a state's open step returns: the element the picture is of. A Playwright `Locator` fits. */
export interface StateLocator {
  waitFor(options: { state: 'visible'; timeout: number }): Promise<unknown>
}

/** A server-sent event, sent `after` milliseconds past the page opening the stream. */
export interface StateEvent {
  after: number
  type: string
  data: unknown
}

/** One screen: the route, its API answers and what happens on it. */
export interface ScreenState<TPage = unknown> {
  /** The path the screen is at, such as `/inbox`. */
  route: string
  /**
   * The answer per request, keyed by method and path without the query. A value is the JSON body of a
   * 200; `{ $status, body }` answers with that status; `{ $pending: true }` is never answered.
   */
  api: Record<`${string} /${string}`, unknown>
  events?: readonly StateEvent[]
  /** Opens a popover, dialog or selection and returns it; `checkState` runs it before the checks. */
  open?(page: TPage): Promise<StateLocator>
}

export type ScreenStates<TPage = unknown> = Record<string, ScreenState<TPage>>

export interface ServeStatesOptions<TPage = unknown> {
  /** The built app: files are served from here, any other path gets its `index.html`. */
  dist: string
  states: ScreenStates<TPage>
  /** Default 0: a free port. */
  port?: number
  /** Where the app listens for server-sent events. Default `/api/events`. */
  eventsPath?: string
}

/** A `/api/` request no state answered. */
export interface UnansweredRequest {
  /** The state of the request's cookie, or `null` without a known one. */
  state: string | null
  /** Method and path, such as `GET /api/inbox`. */
  request: string
}

export interface StateServer<TPage = unknown> {
  url: string
  states: ScreenStates<TPage>
  unanswered(): UnansweredRequest[]
  close(): Promise<void>
}

const COOKIE = 'basalt-lab'

const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.mjs': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

/**
 * Names the screens of an app as data: route, fixed API answers, events and an optional open step.
 * The name before the first `-` groups the pictures (`inbox-empty`, `inbox-failed`).
 *
 * @useWhen an app's empty, loading, failed or overlay screens should open without its backend
 * @neverWhen the test is about what the backend does with a write (run the backend)
 * @instead installDomShims
 *
 * @example
 * export const states = defineStates<Page>({
 *   'inbox-empty': { route: '/inbox', api: { 'GET /api/messages': [] } },
 *   'inbox-loading': { route: '/inbox', api: { 'GET /api/messages': { $pending: true } } },
 *   'inbox-failed': { route: '/inbox', api: { 'GET /api/messages': { $status: 500 } } },
 * })
 */
export function defineStates<TPage = unknown>(states: ScreenStates<TPage>): ScreenStates<TPage> {
  return states
}

/** The fixed answer of one request, read from a state's `api` value. */
export function readAnswer(value: unknown): { pending: true } | { status: number; body: unknown } {
  if (typeof value === 'object' && value !== null) {
    if ('$pending' in value && value.$pending === true) return { pending: true }
    if ('$status' in value && typeof value.$status === 'number') {
      return { status: value.$status, body: 'body' in value ? value.body : undefined }
    }
  }
  return { status: 200, body: value }
}

function cookieState(request: IncomingMessage): string | null {
  const found = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]*)`).exec(request.headers.cookie ?? '')
  return found?.[1] === undefined ? null : decodeURIComponent(found[1])
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  if (body === undefined) {
    response.writeHead(status).end()
    return
  }
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
}

function sendEvents(response: ServerResponse, events: readonly StateEvent[]): void {
  response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
  response.flushHeaders()
  const timers = events.map((event) =>
    setTimeout(() => {
      response.write(`event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`)
    }, event.after),
  )
  response.on('close', () => timers.forEach(clearTimeout))
}

/**
 * Serves the built app and the states' answers at one origin. `GET <route>?lab=<name>` sends the page
 * with a cookie, so every later request and image carries the state; a `/api/` request without an
 * answer gets 501 and is recorded.
 *
 * @useWhen a test or a person opens a state from `defineStates` in a real browser
 * @neverWhen the page needs answers computed from what it sends (run the backend)
 * @instead defineStates
 *
 * @example
 * const server = await serveStates({ dist: 'dist', states })
 * await page.goto(`${server.url}/inbox?lab=inbox-empty`)
 * await server.close()
 */
export async function serveStates<TPage = unknown>(
  options: ServeStatesOptions<TPage>,
): Promise<StateServer<TPage>> {
  const { states, port = 0, eventsPath = '/api/events' } = options
  const [{ createServer }, { readFile }, path] = await Promise.all([
    import('node:http'),
    import('node:fs/promises'),
    import('node:path'),
  ])
  const dist = path.resolve(options.dist)
  const unanswered: UnansweredRequest[] = []
  const known = (name: string | null): name is string =>
    name !== null && Object.hasOwn(states, name)

  async function sendFile(response: ServerResponse, pathname: string): Promise<void> {
    const wanted = path.resolve(dist, `.${decodeURIComponent(pathname)}`)
    let file = wanted.startsWith(dist + path.sep) ? wanted : path.join(dist, 'index.html')
    let content: Uint8Array
    try {
      content = await readFile(file)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code !== 'ENOENT' && code !== 'EISDIR' && code !== 'ENOTDIR') throw error
      file = path.join(dist, 'index.html')
      content = await readFile(file)
    }
    const type = TYPES[path.extname(file)] ?? 'application/octet-stream'
    response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(content)
  }

  async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const method = request.method ?? 'GET'
    const url = new URL(request.url ?? '/', 'http://localhost')
    request.resume()

    const picked = url.searchParams.get('lab')
    if (method === 'GET' && picked !== null && !url.pathname.startsWith('/api/')) {
      if (!known(picked)) {
        response
          .writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
          .end(`Unknown state "${picked}". States: ${Object.keys(states).join(', ')}\n`)
        return
      }
      response.setHeader(
        'set-cookie',
        `${COOKIE}=${encodeURIComponent(picked)}; Path=/; SameSite=Lax`,
      )
      await sendFile(response, url.pathname)
      return
    }

    const name = cookieState(request)
    const state = known(name) ? states[name] : undefined
    const key = `${method} ${url.pathname}` as const
    const api: Record<string, unknown> = state?.api ?? {}
    if (Object.hasOwn(api, key)) {
      const answer = readAnswer(api[key])
      if ('status' in answer) sendJson(response, answer.status, answer.body)
      return
    }
    if (state !== undefined && method === 'GET' && url.pathname === eventsPath) {
      sendEvents(response, state.events ?? [])
      return
    }
    if (url.pathname.startsWith('/api/')) {
      unanswered.push({ state: state === undefined ? null : name, request: key })
      sendJson(response, 501, { error: `no answer for ${key}` })
      return
    }
    await sendFile(response, url.pathname)
  }

  const server = createServer((request, response) => {
    handle(request, response).catch((error: unknown) => {
      if (!response.headersSent) response.writeHead(500)
      response.end(String(error))
    })
  })
  await new Promise<void>((done, fail) => {
    server.once('error', fail)
    server.listen(port, '127.0.0.1', done)
  })
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('serveStates: no port')

  return {
    url: `http://127.0.0.1:${address.port}`,
    states,
    unanswered: () => [...unanswered],
    close: () =>
      new Promise<void>((done, fail) => {
        server.close((error) => (error ? fail(error) : done()))
        // pending answers and event streams never end on their own
        server.closeAllConnections()
      }),
  }
}
