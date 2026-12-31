/**
 * A chart legend's toggles on a touch tablet in real Chrome: each answers over 44 px high, read by what
 * `elementFromPoint` answers, so a hit area that a card clips or a neighbour covers does not count.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  closeLayoutSuite,
  compileFixtureDocument,
  BUNDLE_CSS,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const STANDING = { name: 'tablet standing', width: 800, height: 1280 }

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'legend-touch',
      css: join(FIXTURE_DIR, 'legend-touch.css'),
      entry: join(FIXTURE_DIR, 'legend-touch-fixture.tsx'),
      sheets: [BUNDLE_CSS],
    }),
  )
})

const heights = async (pointer: 'coarse' | 'fine') => {
  const page = await openFixture(EMPTY_SPEC, STANDING, documentPath, 'reduce', pointer)
  await page.raw.waitForSelector('[data-testid="bare"] button[data-legend-key="memory"]')
  await page.settle()
  return page.raw.evaluate(() =>
    ['card', 'bare'].flatMap((host) =>
      [
        ...document.querySelectorAll<HTMLElement>(
          `[data-testid="${host}"] button[data-legend-key]`,
        ),
      ].map((el) => {
        el.scrollIntoView({ block: 'center', behavior: 'instant' })
        const box = el.getBoundingClientRect()
        const x = box.left + box.width / 2
        const y = box.top + box.height / 2
        const reach = (dy: number): number => {
          let n = 0
          while (n < 44 && el.contains(document.elementFromPoint(x, y + dy * (n + 1)))) n++
          return n
        }
        return {
          host,
          key: el.getAttribute('data-legend-key'),
          answers: reach(-1) + reach(1),
          room: getComputedStyle(el.closest('fieldset')!).paddingBottom,
        }
      }),
    ),
  )
}

layout('chart legend: a thumb reaches each toggle', () => {
  test('by touch, in a card and bare, each answers over 44 px high', async () => {
    const found = await heights('coarse')
    expect(found).toHaveLength(4)
    // One pixel of rounding on each edge, as `touch-floor` allows.
    expect(found.filter((f) => f.answers < 42)).toEqual([])
  })

  test('by mouse, the legend keeps no room below itself', async () => {
    const found = await heights('fine')
    expect([...new Set(found.map((f) => f.room))]).toEqual(['0px'])
  })
})
