/**
 * S10 (docs/v3/concepts/charts-cards-kanban.md section 9): the two-pane recipe in real Chrome. Criterion
 * 1: both panes' plot x ranges are equal within 1 px at 1440. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  DESKTOP_1440,
  closeLayoutSuite,
  compileFixtureDocument,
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

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'two-pane',
      css: join(FIXTURE_DIR, 'two-pane.css'),
      entry: join(FIXTURE_DIR, 'two-pane-fixture.tsx'),
      sheets: [BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
      plugins: [
        {
          name: 'recipe',
          setup(builder) {
            // The recipe imports the public `basalt-ui/charts`: bundle the working tree, not a stale dist.
            builder.onResolve({ filter: /^basalt-ui\/charts$/ }, () => ({
              path: join(REPO_ROOT, 'packages', 'basalt-ui', 'src', 'charts', 'index.ts'),
            }))
            builder.onResolve({ filter: /^@recipe\// }, (args) => ({
              path: join(
                REPO_ROOT,
                'apps',
                'playground',
                'src',
                'recipes',
                `${args.path.slice(8)}.tsx`,
              ),
            }))
          },
        },
      ],
    }),
  )
})

layout('two-pane recipe', () => {
  test('1440: the plot x ranges of both panes (S10 criterion 1)', async () => {
    const page = await openFixture(EMPTY_SPEC, DESKTOP_1440, documentPath, 'reduce', 'fine')
    await page.raw.waitForSelector('[data-testid="two-pane"] svg')
    await page.settle()
    const panes = (await page.raw.evaluate(() =>
      [...document.querySelectorAll('[data-testid="two-pane"] svg')].map((svg) => {
        // The marks clip rect is the plot; both panes share one viewBox width, so svg units are px.
        const clip = svg.querySelector('clipPath rect')!
        const left = Number(clip.getAttribute('x')) + svg.getBoundingClientRect().left
        return { left, right: left + Number(clip.getAttribute('width')) }
      }),
    )) as { left: number; right: number }[]
    expect(panes).toHaveLength(2)
    const [a, b] = panes as [{ left: number; right: number }, { left: number; right: number }]
    const skew = Math.max(Math.abs(a.left - b.left), Math.abs(a.right - b.right))
    // One day sits on one pixel column: `y.gutter` locks each pane's left margin.
    expect(skew).toBeLessThanOrEqual(1)
  })
})
