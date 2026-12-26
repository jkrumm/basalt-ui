import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  PHONE,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''
beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'kit-expr14 entity-one-line',
      css: join(FIXTURE_DIR, 'kit-expr14.css'),
      entry: join(FIXTURE_DIR, 'kit-expr14-entity-one-line-fixture.tsx'),
      sheets: [join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css'), BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

/** The phone, a tablet tier under 800 px, a table over it and the desk. */
const WIDTHS: readonly Viewport[] = [
  PHONE,
  { name: 'tablet', width: 700, height: 900 },
  { name: 'laptop', width: 900, height: 900 },
  { name: 'desk', width: 1800, height: 1200 },
]

const ONE_LINE = ['cards', 'fields', 'columns', 'cards-stacked', 'columns-stacked', 'cards-always']

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="wraps"] tbody tr')
  await page.settle()
  return page
}

const measure = (page: LayoutPage, testid: string) =>
  page.raw.evaluate((id: string) => {
    const host = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
    const name = host.querySelector<HTMLElement>('tbody tr [data-slot="table-entity-name"]')!
    const link = name.querySelector<HTMLElement>('a')!
    const row = name.closest('tr')!.getBoundingClientRect()
    const right = host.getBoundingClientRect().right
    return {
      lines: Math.round(
        link.getBoundingClientRect().height / parseFloat(getComputedStyle(link).lineHeight),
      ),
      // the link is the box that clips: its text is whole when it fits, not the name span around it
      whole: link.scrollWidth <= link.clientWidth,
      ellipsis: getComputedStyle(name).textOverflow,
      nameWidth: name.getBoundingClientRect().width,
      nameRight: name.getBoundingClientRect().right,
      right,
      rowRight: row.right,
      heights: [...host.querySelectorAll('tbody tr')].map((tr) =>
        Math.round(tr.getBoundingClientRect().height),
      ),
    }
  }, testid)

layout('entity name with wrap: false', () => {
  for (const viewport of WIDTHS) {
    test(`holds one line with an ellipsis inside the table at ${viewport.width} px`, async () => {
      const page = await open(viewport)
      for (const testid of ONE_LINE) {
        const m = await measure(page, testid)
        expect({ testid, lines: m.lines }).toEqual({ testid, lines: 1 })
        expect(m.ellipsis).toBe('ellipsis')
        expect({ testid, over: m.nameRight > m.right + 0.5 }).toEqual({ testid, over: false })
        expect({ testid, over: m.rowRight > m.right + 0.5 }).toEqual({ testid, over: false })
        // the name keeps a readable share: an auto layout must not squeeze it away
        expect({ testid, narrow: m.nameWidth < 90 }).toEqual({ testid, narrow: false })
        if (viewport === PHONE) expect({ testid, whole: m.whole }).toEqual({ testid, whole: false })
      }
    })
  }

  test('the desk table holds one row height, the same as a short title', async () => {
    const m = await measure(await open(WIDTHS[3]!), 'cards')
    expect(new Set(m.heights).size).toBe(1)
  })

  for (const viewport of WIDTHS) {
    test(`a tagged two-line title holds one line with its inset at ${viewport.width} px`, async () => {
      const page = await open(viewport)
      const m = await page.raw.evaluate(() => {
        const row = document.querySelector('[data-testid="tagged"] tbody tr')!
        const box = (slot: string) =>
          row.querySelector(`[data-slot="${slot}"]`)!.getBoundingClientRect()
        const name = box('table-entity-name')
        const tag = box('table-tag')
        const sub = box('table-entity-sub')
        const entity = box('table-entity')
        const outer = row.getBoundingClientRect()
        const link = row.querySelector<HTMLElement>('[data-slot="table-entity-name"] a')!
        const lines = box('table-entity-lines')
        return {
          lines: Math.round(link.offsetHeight / parseFloat(getComputedStyle(link).lineHeight)),
          nameShare: name.width / lines.width,
          tagBesideName: tag.top < name.bottom,
          tagBesideSub: tag.top < sub.bottom && tag.bottom > sub.top && tag.left >= sub.right,
          inset: Math.min(entity.top - outer.top, outer.bottom - entity.bottom),
        }
      })
      expect(m.lines).toBe(1)
      expect(m.inset).toBeGreaterThanOrEqual(6)
      // the phone gives the title its whole line; a table keeps the tag beside it
      if (viewport === PHONE) {
        expect(m.tagBesideSub).toBe(true)
        // the ref id must not take the title's width
        expect(m.nameShare).toBeGreaterThan(0.95)
      } else expect(m.tagBesideName).toBe(true)
    })
  }

  test('without the option the name still wraps in a narrower table', async () => {
    const m = await measure(await open(WIDTHS[2]!), 'wraps')
    expect(m.lines).toBeGreaterThan(1)
  })
})
