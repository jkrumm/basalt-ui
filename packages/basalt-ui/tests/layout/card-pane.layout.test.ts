/**
 * `Card pane` in real Chrome: in a `ResizablePanel` it fills the panel with the card fill, no radius and
 * no ring, and its body scrolls inside it; stacked under a document it takes the column's width and the
 * height of its content.
 *
 * Self-contained like `mail-list`: `fixture/card-pane.css` is compiled with the Tailwind CLI into a temp
 * directory and `fixture/card-pane-fixture.tsx` is bundled in memory.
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

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''
let scratch = ''

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'card-pane-'))
  const cssOut = join(scratch, 'card-pane.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'card-pane.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0) throw new Error(`card-pane: tailwind failed:\n${css.stderr.toString()}`)
  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'card-pane-fixture.tsx')],
    target: 'browser',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  })
  if (!build.success)
    throw new Error(`card-pane: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs[0]!.text()
  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" ` +
      `/><meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>card-pane</title><style>${readFileSync(cssOut, 'utf8')}</style></head>` +
      `<body><div id="root"></div><script type="module">${js.replaceAll('</script', '<\\/script')}</script></body></html>`,
  )
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

layout('Card pane', () => {
  test('fills its ResizablePanel and its column, flat, on the card fill', async () => {
    const page = await openFixture(EMPTY_SPEC, DESKTOP_1440, documentPath, 'reduce', 'fine')
    await page.raw.waitForSelector('[data-testid="beside"]')
    await page.settle()
    const m = await page.raw.evaluate(() => {
      const el = (id: string): HTMLElement =>
        document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
      const box = (node: Element) => {
        const { width, height } = node.getBoundingClientRect()
        return { width, height }
      }
      const look = (node: Element) => {
        const { backgroundColor, borderRadius, boxShadow } = getComputedStyle(node)
        return { backgroundColor, borderRadius, boxShadow }
      }
      const body = el('beside').querySelector<HTMLElement>('[data-slot="scroll-area"]')!
      return {
        panel: box(el('beside').closest('[data-slot="resizable-panel"]')!),
        beside: box(el('beside')),
        body: { client: body.clientHeight, scroll: body.scrollHeight },
        column: box(el('column')),
        under: box(el('under')),
        underContent: [...el('under').children].reduce((sum, c) => sum + box(c).height, 0),
        pane: look(el('beside')),
        card: look(el('plain')),
      }
    })
    expect(m.beside).toEqual(m.panel)
    expect(m.beside.height).toBe(384)
    expect(m.body.scroll).toBeGreaterThan(m.body.client)
    expect(m.under.width).toBe(m.column.width)
    expect(m.underContent).toBeGreaterThan(0)
    expect(m.under.height).toBeCloseTo(m.underContent, 0)
    expect(m.pane.backgroundColor).toBe(m.card.backgroundColor)
    expect(m.pane.borderRadius).toBe('0px')
    expect(m.pane.boxShadow).toBe('none')
    expect(m.card.boxShadow).not.toBe('none')
  })
})
