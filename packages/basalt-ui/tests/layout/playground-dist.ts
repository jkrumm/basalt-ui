/**
 * Serves the built playground (`apps/playground/dist`) to a layout test, building it first when a
 * run has not: `make check` and CI build it before the suite.
 */
import { existsSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'

const DIST = resolve(import.meta.dir, '../../../../apps/playground/dist')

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
