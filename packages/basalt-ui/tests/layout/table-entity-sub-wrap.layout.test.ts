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
      name: 'kit-expr14 entity-sub',
      css: join(FIXTURE_DIR, 'kit-expr14.css'),
      entry: join(FIXTURE_DIR, 'kit-expr14-entity-sub-fixture.tsx'),
      sheets: [join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css'), BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

/** Wide enough that a table with the default `cardsBelow` is the table again. */
const DESKTOP: Viewport = { name: 'desktop', width: 960, height: 900 }

async function open(viewport = PHONE): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="sub-cards"] tbody tr')
  await page.settle()
  return page
}

type Sub = {
  row: { left: number; right: number }
  sub: {
    right: number
    height: number
    clientH: number
    scrollH: number
    clientW: number
    scrollW: number
    lineHeight: number
    overflow: string
  }
  entity: { clientH: number; scrollH: number }
}

const measure = (page: LayoutPage, testid: string): Promise<Sub> =>
  page.raw.evaluate((id: string) => {
    const tr = document.querySelector(`[data-testid="${id}"] tbody tr`)!
    const sub = tr.querySelector<HTMLElement>('[data-slot="table-entity-sub"]')!
    const entity = tr.querySelector<HTMLElement>('[data-slot="table-entity"]')!
    const r = sub.getBoundingClientRect()
    const row = tr.getBoundingClientRect()
    return {
      row: { left: row.left, right: row.right },
      sub: {
        right: r.right,
        height: r.height,
        clientH: sub.clientHeight,
        scrollH: sub.scrollHeight,
        clientW: sub.clientWidth,
        scrollW: sub.scrollWidth,
        lineHeight: parseFloat(getComputedStyle(sub).lineHeight),
        overflow: getComputedStyle(sub).textOverflow,
      },
      entity: { clientH: entity.clientHeight, scrollH: entity.scrollHeight },
    }
  }, testid)

layout('entity sub line with subLines', () => {
  test('wraps whole in the fields list: several lines, none clipped, inside the row', async () => {
    const m = await measure(await open(), 'sub-fields')
    expect(m.sub.height / m.sub.lineHeight).toBeGreaterThanOrEqual(2)
    expect(m.sub.scrollH).toBeLessThanOrEqual(m.sub.clientH + 1)
    expect(m.sub.right).toBeLessThanOrEqual(m.row.right)
  })

  test('wraps whole in the cards list: the title row grows, nothing is clipped', async () => {
    const m = await measure(await open(), 'sub-cards')
    expect(m.sub.height / m.sub.lineHeight).toBeGreaterThanOrEqual(2)
    expect(m.sub.scrollH).toBeLessThanOrEqual(m.sub.clientH + 1)
    expect(m.sub.scrollW).toBeLessThanOrEqual(m.sub.clientW + 1)
    expect(m.entity.scrollH).toBeLessThanOrEqual(m.entity.clientH + 1)
    expect(m.sub.right).toBeLessThanOrEqual(m.row.right)
  })

  test('the desktop table keeps the one line and its ellipsis', async () => {
    const page = await open(DESKTOP)
    for (const testid of ['sub-fields', 'sub-cards']) {
      const m = await measure(page, testid)
      expect(m.sub.height).toBeLessThanOrEqual(m.sub.lineHeight + 1)
      expect(m.sub.scrollW).toBeGreaterThan(m.sub.clientW)
      expect(m.sub.overflow).toBe('ellipsis')
    }
  })

  test("a list at every width (cardsBelow 'always') wraps whole at the desktop width too", async () => {
    const m = await measure(await open(DESKTOP), 'sub-always')
    expect(m.sub.height / m.sub.lineHeight).toBeGreaterThanOrEqual(1.5)
    expect(m.sub.scrollH).toBeLessThanOrEqual(m.sub.clientH + 1)
    expect(m.sub.scrollW).toBeLessThanOrEqual(m.sub.clientW + 1)
    expect(m.entity.scrollH).toBeLessThanOrEqual(m.entity.clientH + 1)
  })

  test('without subLines the sub keeps one truncating line', async () => {
    const m = await measure(await open(), 'sub-control')
    expect(m.sub.height).toBeLessThanOrEqual(m.sub.lineHeight + 1)
    expect(m.sub.scrollW).toBeGreaterThan(m.sub.clientW)
  })
})
