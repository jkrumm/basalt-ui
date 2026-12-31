import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { get } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { Browser, Page } from 'playwright'

import { resolvePlaywright, withBrowser } from '../cli/shot/playwright'
import type { PwBrowser } from '../cli/shot/playwright'
import { checkState, writeStateIndex } from './check-state'
import { defineStates, serveStates } from './states'
import type { StateServer } from './states'

/** Reads `/api/items` and draws it; a flag in the answer plants a fault. */
const PAGE = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Fixture</title><link rel="icon" href="data:,">
<main><h1>Items</h1><button type="button">Add</button><p id="list">Loading</p><img src="/api/logo" alt="" width="8" height="8"></main>
<script>
fetch('/api/items').then(async (response) => {
  const list = document.getElementById('list')
  if (!response.ok) return void (list.textContent = 'Failed')
  const data = await response.json()
  list.textContent = data.items.join(', ') || 'Nothing here'
  if (data.wide) list.style.width = '3000px'
  if (data.error) console.error('planted')
  if (data.ask) await fetch('/api/missing')
})
new EventSource('/api/events').addEventListener('added', (event) => {
  document.querySelector('h1').textContent = JSON.parse(event.data).title
})
</script></html>`

const api = (items: unknown) =>
  ({ 'GET /api/items': items, 'GET /api/logo': { $status: 204 } }) as const

const states = defineStates<Page>({
  'items-full': {
    route: '/items',
    api: api({ items: ['one'] }),
    events: [{ after: 20, type: 'added', data: { title: 'Updated' } }],
  },
  'items-failed': { route: '/items', api: api({ $status: 500, body: {} }) },
  'items-loading': { route: '/items', api: api({ $pending: true }) },
  'items-wide': { route: '/items', api: api({ items: [], wide: true }) },
  'items-error': { route: '/items', api: api({ items: [], error: true }) },
  'items-unanswered': { route: '/items', api: api({ items: [], ask: true }) },
  'items-closed': {
    route: '/items',
    api: api({ items: [] }),
    open: (page) => Promise.resolve(page.locator('#never')),
  },
})

let dir: string
let server: StateServer<Page>

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'basalt-states-'))
  await writeFile(join(dir, 'index.html'), PAGE)
  server = await serveStates({ dist: dir, states })
})

afterAll(async () => {
  await server.close()
  await rm(dir, { recursive: true, force: true })
})

const request = (
  path: string,
  cookie?: string,
): Promise<{ status: number; body: string; cookie: string; type: string }> =>
  new Promise((done, fail) => {
    get(`${server.url}${path}`, { headers: cookie ? { cookie } : {} }, (response) => {
      let body = ''
      response.on('data', (chunk: Buffer) => (body += chunk.toString()))
      response.on('end', () =>
        done({
          status: response.statusCode ?? 0,
          body,
          type: response.headers['content-type'] ?? '',
          cookie: response.headers['set-cookie']?.[0]?.split(';')[0] ?? '',
        }),
      )
    }).on('error', fail)
  })

describe('serveStates', () => {
  test('the cookie carries the state to a second request', async () => {
    const page = await request('/items?lab=items-full')
    expect(page.status).toBe(200)
    expect(page.body).toContain('<h1>Items</h1>')
    const second = await request('/api/items', page.cookie)
    expect(JSON.parse(second.body)).toEqual({ items: ['one'] })
  })

  test('an extensionless SVG is served as an image', async () => {
    await writeFile(join(dir, 'shape'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>')
    expect((await request('/shape')).type).toBe('image/svg+xml')
  })

  test('a route gets index.html and a missing asset a 404', async () => {
    expect((await request('/items/1')).body).toContain('<h1>Items</h1>')
    expect((await request('/assets/missing.png')).status).toBe(404)
  })

  test('an unknown state is a 404 that names the states', async () => {
    const answer = await request('/items?lab=nope')
    expect(answer.status).toBe(404)
    expect(answer.body).toContain('items-full, items-failed')
  })

  test('an api request without an answer is a 501 and recorded', async () => {
    expect((await request('/api/other', 'basalt-lab=items-full')).status).toBe(501)
    expect(server.unanswered()).toContainEqual({ state: 'items-full', request: 'GET /api/other' })
  })
})

async function check(name: string): Promise<string[]> {
  const pw = resolvePlaywright(import.meta.dir)
  if (pw === null) throw new Error('playwright is not installed')
  return withBrowser(pw, async (browser: PwBrowser) => {
    const page = await (browser as unknown as Browser).newPage()
    return checkState(page, { server, name, picture: join(dir, `${name}.png`) })
  })
}

describe('checkState', () => {
  test('a sound screen passes, and so does a declared failure status', async () => {
    expect(await check('items-full')).toEqual([])
    expect(await check('items-failed')).toEqual([])
  }, 60_000)

  test('a pending answer stays open and is no failure', async () => {
    expect(await check('items-loading')).toEqual([])
  }, 60_000)

  test.each([
    ['items-wide', 'quality.overflow'],
    ['items-error', 'console error: planted'],
    ['items-unanswered', 'unanswered request: GET /api/missing'],
    ['items-closed', 'open step'],
  ])(
    '%s fails with %s',
    async (name, failure) => {
      expect((await check(name)).join('\n')).toContain(failure)
    },
    60_000,
  )
})

describe('writeStateIndex', () => {
  test('groups the pictures and marks each one', async () => {
    const file = await writeStateIndex(dir, [
      { name: 'items-full', route: '/items', picture: 'items-full.png', failures: [] },
      { name: 'items-wide', route: '/items', failures: ['<too wide>'] },
    ])
    const html = await readFile(file, 'utf8')
    expect(html).toContain('<h2>items</h2>')
    expect(html).toContain('href="/items?lab=items-full"><img src="items-full.png"')
    expect(html).toContain('&#60;too wide&#62;')
  })

  test('says so when there is nothing yet', async () => {
    const file = await writeStateIndex(dir, [])
    expect(await readFile(file, 'utf8')).toContain('No pictures yet. Run make ui-states.')
  })
})
