/**
 * Node side of the composer layout suites: compiles `composer-mention.css` with the Tailwind
 * CLI, bundles the fixture in memory and returns one self-contained document. Call `dispose` in
 * `afterAll`.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { linguiPlugin } from '../../../../apps/playground/scripts/lingui-bun'

const HERE = import.meta.dirname
const REPO_ROOT = join(HERE, '..', '..', '..', '..')

/** `basalt-ui/<path>` resolves to the source, as the playground's Vite alias does. */
const basaltSource: Bun.BunPlugin = {
  name: 'basalt-ui-src',
  setup(build) {
    build.onResolve({ filter: /^basalt-ui(\/|$)/ }, ({ path }) => {
      const base = join(HERE, '..', '..', 'src', path.slice('basalt-ui/'.length))
      const hit = [
        `${base}.tsx`,
        `${base}.ts`,
        join(base, 'index.ts'),
        join(base, 'index.tsx'),
      ].find(existsSync)
      return hit ? { path: hit } : undefined
    })
  },
}

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

export async function buildComposerMentionDocument(
  fixture = join(REPO_ROOT, 'apps', 'playground', 'src', 'recipes', 'composer-mention-fixture.tsx'),
): Promise<{
  html: string
  dispose(): void
}> {
  const scratch = mkdtempSync(join(tmpdir(), 'composer-mention-'))
  const cssOut = join(scratch, 'composer-mention.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(HERE, 'composer-mention.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0) {
    throw new Error(`composer-mention: tailwind failed:\n${css.stderr.toString()}`)
  }

  const build = await Bun.build({
    entrypoints: [fixture],
    target: 'browser',
    plugins: [linguiPlugin, basaltSource],
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  })
  if (!build.success) {
    throw new Error(`composer-mention: the fixture did not build:\n${build.logs.join('\n')}`)
  }
  const js = await build.outputs[0]!.text()

  const html =
    `<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
    `<title>composer-mention</title><style>${readFileSync(cssOut, 'utf8')}</style></head>` +
    `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`
  return { html, dispose: () => rmSync(scratch, { recursive: true, force: true }) }
}
