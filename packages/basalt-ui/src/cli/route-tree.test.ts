import { describe, expect, it } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { generateRouteTree, typechecksBeforeTree } from './route-tree'

describe('typechecksBeforeTree', () => {
  it.each(['tsc -b && vite build', 'tsc', 'tsc -b; vite build', 'npx tsc -b && vite build'])(
    'flags %s',
    (script) => expect(typechecksBeforeTree(script)).toBe(true),
  )

  it.each([
    'vite build && tsc -b',
    'vite && tsc',
    'tsr generate && tsc -b',
    'vite build',
    'echo hi',
    'tsc-alias && vite build',
  ])('passes %s', (script) => expect(typechecksBeforeTree(script)).toBe(false))
})

describe('generateRouteTree', () => {
  it('writes the tree under plain Node with no circular-dependency warning', () => {
    const app = mkdtempSync(join(tmpdir(), 'basalt-route-tree-'))
    try {
      // The plugin resolves from the app, as in an installed one.
      symlinkSync(resolve(import.meta.dirname, '../../node_modules'), join(app, 'node_modules'))
      writeFileSync(join(app, 'package.json'), '{}')
      mkdirSync(join(app, 'src/routes'), { recursive: true })
      writeFileSync(
        join(app, 'src/routes/__root.tsx'),
        "import { createRootRoute } from '@tanstack/react-router'\nexport const Route = createRootRoute()\n",
      )
      writeFileSync(
        join(app, 'src/routes/index.tsx'),
        "import { createFileRoute } from '@tanstack/react-router'\nexport const Route = createFileRoute('/')({})\n",
      )
      const script = `import { generateRouteTree } from ${JSON.stringify(resolve(import.meta.dirname, 'route-tree.ts'))}; console.log(await generateRouteTree(process.argv[1]))`
      // From the app: the generator stages its output in a `.tanstack` directory under the cwd.
      const run = spawnSync('node', ['--input-type=module', '-e', script, app], {
        cwd: app,
        encoding: 'utf8',
      })
      expect(run.stdout.trim()).toBe('null')
      expect(run.stderr).not.toContain('circular')
      expect(existsSync(join(app, 'src/routeTree.gen.ts'))).toBe(true)
    } finally {
      rmSync(app, { recursive: true, force: true })
    }
  })

  it('names why when the router plugin does not resolve from the app', async () => {
    expect(await generateRouteTree('/nonexistent-basalt-app')).toContain('router-plugin')
  })
})
