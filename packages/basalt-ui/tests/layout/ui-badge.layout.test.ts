/**
 * Badge contrast in real Chrome: every `Badge` tone, `CountBadge` form and `DeltaBadge` tone on the
 * page ground and inside a `Card`, in both color schemes. Asserted here because happy-dom has no color
 * computation: axe's `color-contrast` rule finds nothing, so a consumer that gates on axe can use every
 * tone. `badge.contrast.test.ts` holds the derived-palette ratios; this suite holds what the browser paints.
 *
 * The page is self-contained like `ui-status`: `fixture/ui-badge.css` is compiled with the Tailwind CLI
 * into a temp directory and `fixture/ui-badge-fixture.tsx` is bundled in memory.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  closeLayoutSuite,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''
let axeSource = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'ui-badge-'))
  const cssOut = join(scratch, 'ui-badge.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'ui-badge.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0) throw new Error(`ui-badge: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'ui-badge-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`ui-badge: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs[0]!.text()

  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>ui-badge</title><style>${readFileSync(cssOut, 'utf8')}</style></head>` +
      `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`,
  )

  axeSource = readFileSync(join(REPO_ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(scheme: 'light' | 'dark'): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, DESKTOP_1440, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-slot="badge"]')
  await page.raw.evaluate((s) => document.documentElement.setAttribute('data-theme', s), scheme)
  await page.settle()
  return page
}

layout('Badge contrast', () => {
  for (const scheme of ['light', 'dark'] as const)
    for (const ground of ['page', 'card'] as const)
      test(`axe color-contrast passes for every chip on the ${ground}, ${scheme}`, async () => {
        const page = await open(scheme)
        await page.raw.addScriptTag({ content: axeSource })
        const violations = await page.raw.evaluate(async (testid) => {
          const axe = (
            window as unknown as {
              axe: {
                run: (
                  ctx: string,
                  opts: { runOnly: string[] },
                ) => Promise<{
                  violations: {
                    id: string
                    nodes: { html: string; any: { message: string }[] }[]
                  }[]
                }>
              }
            }
          ).axe
          const result = await axe.run(`[data-testid="${testid}"]`, {
            runOnly: ['color-contrast'],
          })
          return result.violations.flatMap((v) =>
            v.nodes.map((n) => `${n.html} :: ${n.any.map((a) => a.message).join('; ')}`),
          )
        }, `ui-badge-${ground}`)
        expect(violations).toEqual([])
      })
})
