/**
 * A KanbanCard's controls reach the 24 px hit floor `shot detect` reads (`craft-6/hit-floor`), 44 px
 * under a coarse pointer: the chips with choices keep their 20 px face and draw the area as an
 * invisible `::after`, the card's own buttons are 28 px.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
} from './harness'
import { finishMeasurement, measureAnchor } from '../../src/cli/shot/measure'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

let html = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'kanban-hit-floor-'))
  const cssOut = join(scratch, 'kanban-hit-floor.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'kanban-hit-floor.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`kanban-hit-floor: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'kanban-hit-floor-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`kanban-hit-floor: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs.find((o) => o.kind === 'entry-point')!.text()

  html =
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
    `<title>kanban-hit-floor</title><style>${readFileSync(cssOut, 'utf8')}</style></head>` +
    `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

layout("a KanbanCard under the shot detector's hit floor", () => {
  for (const [name, viewport, pointer] of [
    ['fine 1440', DESKTOP_1440, 'fine'],
    ['coarse 390', PHONE, 'coarse'],
  ] as const) {
    test(`${name}: no control is smaller than the floor`, async () => {
      const page = await openDocument(html, viewport, { pointer })
      await page.raw.waitForSelector('[data-slot="kanban-chip"]')
      const handle = await page.raw.$('#probe')
      const m = finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
      expect(m.small ?? []).toEqual([])
    })
  }
})
