/**
 * Serves the built playground (`apps/playground/dist`) to a layout test, building it first when a
 * run has not: `make check` and CI build it before the suite.
 */
import { existsSync, readdirSync } from 'node:fs'
import type { Page } from 'playwright-core'
import { join, relative, resolve, sep } from 'node:path'

const DIST = resolve(import.meta.dir, '../../../../apps/playground/dist')
const ROUTES = resolve(import.meta.dir, '../../../../apps/playground/src/routes')

/**
 * The id a page sweep opens for each `$param` route of the playground. A new `$param` route throws in
 * `playgroundPages` until it has one here, so no page is left out of the sweeps silently.
 */
const PARAMS: Record<string, string> = {
  '/kit/photos/$id': '/kit/photos/1',
  '/ref/events/$id': '/ref/events/e-903',
  '/ref/part/$id': '/ref/part/fa-1008',
  '/ref/suppliers/$id': '/ref/suppliers/sup-1',
}

/**
 * Route files that are no page of their own: the layout routes that only redirect or wrap an outlet,
 * and the test fixtures `apps/playground/src/AGENTS.md` lists (the trial builds, scenarios, peek and the
 * print and region fixtures), which their own tests measure.
 */
const NOT_PAGES = new Set([
  '/__root',
  '/kit/account',
  '/kit/account/index',
  '/cards',
  '/overview',
  '/settings',
  '/peek/$id',
  '/scenarios/$name',
])

/**
 * Every page of the playground: each route file of `src/routes` but the private `-` files, the
 * `cycle/` trial builds and `NOT_PAGES`, a `$param` filled from `PARAMS`. Sorted, so a sweep lists
 * pages in a stable order. Read from the folder, so a new page is swept with no edit here.
 */
export function playgroundPages(): string[] {
  const files = (readdirSync(ROUTES, { recursive: true, encoding: 'utf8' }) as string[]).filter(
    (f) =>
      f.endsWith('.tsx') && !f.includes('.test.') && !f.split(sep).some((s) => s.startsWith('-')),
  )
  const pages = files
    .map(
      (f) =>
        '/' +
        relative(ROUTES, join(ROUTES, f))
          .replace(/\.tsx$/, '')
          .split(sep)
          .join('/'),
    )
    .map((route) => route.replace(/\./g, '/'))
    .filter((route) => !route.startsWith('/cycle/') && !NOT_PAGES.has(route))
    .map((route) => (route === '/index' ? '/' : route.replace(/\/index$/, '')))
    .map((route) => {
      if (!route.includes('$')) return route
      const filled = PARAMS[route]
      if (filled === undefined)
        throw new Error(`playgroundPages: ${route} has no id in PARAMS (playground-dist.ts)`)
      return filled
    })
  if (pages.length < 40) throw new Error(`playgroundPages: read ${pages.length} pages`)
  return [...new Set(pages)].sort()
}

/** The pages that draw no `Page` root, and what each draws instead. */
const OWN_ROOTS: Record<string, string> = { '/kit/panel-rail': '[data-slot="panel-rail"]' }

/** The titles of the playground's crash and not-found screens (`components/route-error.tsx`, `route-missing.tsx`). */
const FAILURE_TITLES = ['Something went wrong', 'No access', 'Signed out', 'Not found']

/**
 * Why the page at `path` (a pathname or a full URL) is not the page a sweep means to measure, or `null` when
 * it rendered: its root is there and no `h1` names a failure screen (a `/kit/account` pane keeps its
 * parent's `h1` first, so all are read). Waits 5 s for the root.
 */
export async function pageFault(page: Page, path: string): Promise<string | null> {
  const root = OWN_ROOTS[new URL(path, 'http://playground').pathname] ?? '[data-slot="page"]'
  // A missing root is the fault the evaluation reports.
  await page.waitForSelector(root, { state: 'attached', timeout: 5000 }).catch(() => null)
  return page.evaluate(
    ({ selector, titles }) => {
      const failure = [...document.querySelectorAll('h1')]
        .map((h) => h.textContent?.trim() ?? '')
        .find((title) => titles.includes(title))
      if (failure !== undefined) return `the "${failure}" screen`
      return document.querySelector(selector) === null ? `no ${selector}` : null
    },
    { selector: root, titles: FAILURE_TITLES },
  )
}

/** An app build takes about 20 s on a runner; the hook declares its own budget. */
export const BUILD_BUDGET_MS = 360_000

export type PlaygroundServer = ReturnType<typeof Bun.serve>

export function servePlayground(suite: string): PlaygroundServer {
  if (!existsSync(join(DIST, 'index.html'))) {
    const build = Bun.spawnSync(['bun', '--filter', '@basalt-ui/playground', 'build'], {
      cwd: resolve(DIST, '../../..'),
      stdout: 'pipe',
      stderr: 'pipe',
    })
    if (build.exitCode !== 0 || !existsSync(join(DIST, 'index.html'))) {
      throw new Error(`${suite}: the playground did not build:\n${build.stderr.toString()}`)
    }
  }
  return Bun.serve({
    port: 0,
    async fetch(request) {
      const path = decodeURIComponent(new URL(request.url).pathname)
      const target = resolve(DIST, `.${path}`)
      if (target !== DIST && !target.startsWith(DIST + sep))
        return new Response('', { status: 404 })
      const asset = Bun.file(target)
      if (path !== '/' && (await asset.exists())) return new Response(asset)
      if (/\.[a-z0-9]+$/i.test(path)) return new Response('', { status: 404 })
      return new Response(Bun.file(join(DIST, 'index.html')), {
        headers: { 'content-type': 'text/html' },
      })
    },
  })
}
