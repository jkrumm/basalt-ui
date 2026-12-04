/**
 * Gaps seen on the software-factory Console's Work screen, at the sizes they were seen. A window's
 * content width stands in for the shell: 1280x800 with the 240 px rail leaves 1040 px, 900x1200 with
 * the 64 px rail leaves 836 px. Fixture: `fixture/kit-work-console-fixture.tsx`.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { FixtureSpec } from './fixture/spec'
import { buildExpr12Document } from './expr12-support'
import type { Expr12Document } from './expr12-support'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const EMPTY_SPEC = { sections: [] } as FixtureSpec
const AT_1280: Viewport = { name: '1280x800 content', width: 1040, height: 800 }
const AT_900: Viewport = { name: '900x1200 content', width: 836, height: 1200 }
/** Too narrow for four lanes at their floor, still the regular tier. */
const CLIPPED: Viewport = { name: 'clipped board', width: 640, height: 800 }

let doc: Expr12Document | undefined
beforeAll(async () => {
  doc = await buildExpr12Document('console', 'work')
})
afterAll(() => doc?.cleanup())

async function open(viewport: Viewport): Promise<LayoutPage> {
  if (!doc) throw new Error('fixture not built')
  const page = await openFixture(
    EMPTY_SPEC,
    viewport,
    doc.path,
    'reduce',
    viewport.width < 480 ? 'coarse' : 'fine',
  )
  await page.raw.waitForSelector('[data-testid="wk-table"] tbody tr')
  await page.settle()
  return page
}

const board = (page: LayoutPage) =>
  page.raw.evaluate(() => {
    const scroller = document.querySelector<HTMLElement>(
      '[data-testid="wk-board"] [data-slot="scroll-area"]',
    )!
    const box = scroller.getBoundingClientRect()
    return {
      overflow: scroller.scrollWidth - scroller.clientWidth,
      left: scroller.hasAttribute('data-more-left'),
      right: scroller.hasAttribute('data-more-right'),
      mask: getComputedStyle(scroller).maskImage,
      lanes: [...scroller.querySelectorAll('[data-slot="board-column"]')].map((lane) => {
        const r = lane.getBoundingClientRect()
        return { width: r.width, inside: r.right <= box.right + 0.5 }
      }),
    }
  })

layout('board lanes share the width', () => {
  for (const viewport of [AT_1280, AT_900]) {
    test(`all four lanes are whole at ${viewport.name}`, async () => {
      const b = await board(await open(viewport))
      expect(b.lanes.length).toBe(4)
      for (const lane of b.lanes) {
        expect(lane.inside).toBe(true)
        expect(lane.width).toBeGreaterThanOrEqual(191.5)
      }
      expect(b.overflow).toBe(0)
      expect([b.left, b.right]).toEqual([false, false])
    })
  }

  for (const viewport of [AT_1280, AT_900]) {
    test(`the table's loading board draws lanes as wide as the loaded ones at ${viewport.name}`, async () => {
      const page = await open(viewport)
      const loaded = await board(page)
      const bones = await page.raw.evaluate(() => {
        const root = document.querySelector<HTMLElement>('[data-testid="wk-bones"]')!
        const edge = root.getBoundingClientRect().right
        return [...root.querySelectorAll('[data-slot="board-bones-lane"]')].map((lane) => {
          const r = lane.getBoundingClientRect()
          return { width: r.width, inside: r.right <= edge + 0.5 }
        })
      })
      expect(bones.length).toBe(4)
      for (const [i, lane] of bones.entries()) {
        expect(lane.inside).toBe(true)
        expect(Math.abs(lane.width - loaded.lanes[i]!.width)).toBeLessThanOrEqual(0.5)
      }
    })
  }

  test('a board too narrow for its lanes fades the edge that hides some', async () => {
    const page = await open(CLIPPED)
    const start = await board(page)
    expect(start.overflow).toBeGreaterThan(0)
    expect([start.left, start.right]).toEqual([false, true])
    expect(start.mask).toContain('linear-gradient')
    await page.raw.evaluate(() => {
      document.querySelector('[data-testid="wk-board"] [data-slot="scroll-area"]')!.scrollLeft =
        9999
    })
    await page.settle()
    const end = await board(page)
    expect([end.left, end.right]).toEqual([true, false])
  })
})

layout('a content column gives way before a column leaves', () => {
  test('Project, Origin and Seat stay at 1280x800, with no sideways scroll', async () => {
    const page = await open(AT_1280)
    const table = await page.raw.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-testid="wk-table"]')!
      const scroller = root.querySelector<HTMLElement>('[data-slot="table-scroller"]')!
      return {
        heads: [...root.querySelectorAll<HTMLElement>('thead th')]
          .filter((th) => getComputedStyle(th).display !== 'none')
          .map((th) => ({ text: th.textContent ?? '', width: th.getBoundingClientRect().width })),
        overflow: scroller.scrollWidth - scroller.clientWidth,
      }
    })
    const names = table.heads.map((head) => head.text)
    for (const name of ['Project', 'Origin', 'Seat']) {
      expect(names.some((text) => text.startsWith(name))).toBe(true)
    }
    expect(table.heads[0]!.width).toBeGreaterThanOrEqual(215.5)
    expect(table.overflow).toBe(0)
  })
})

layout('the phone at 390', () => {
  test('a loading row draws its two values on one line around the separator', async () => {
    const page = await open(PHONE)
    const bars = await page.raw.evaluate(() => {
      const row = document.querySelector('[data-testid="wk-loading"] tbody tr')!
      return ['1', '2'].map((line) => {
        const cell = row.querySelector(`[data-phone-meta="${line}"]`)!
        const r = cell.querySelector('[data-slot="skeleton"]')!.getBoundingClientRect()
        return {
          top: r.top,
          left: r.left,
          right: r.right,
          cell: cell.getBoundingClientRect().height,
        }
      })
    })
    const [first, second] = [bars[0]!, bars[1]!]
    expect(first.right - first.left).toBeGreaterThanOrEqual(63.5)
    expect(Math.abs(first.top - second.top)).toBeLessThanOrEqual(0.5)
    expect(second.left).toBeGreaterThan(first.right)
    expect(second.cell).toBeLessThanOrEqual(first.cell + 1)
  })

  test('the view row says + View and + Filter in words, inside the window', async () => {
    const page = await open(PHONE)
    const doors = await page.raw.evaluate(() => {
      const bar = document.querySelector('[data-testid="wk-bar"]')!
      return [...bar.querySelectorAll<HTMLElement>('button')]
        .filter((button) => /View$|Filter$/.test(button.textContent ?? ''))
        .map((button) => ({
          text: button.textContent ?? '',
          words: [...button.querySelectorAll('span'), button].some(
            (el) => el.textContent!.length > 1 && el.getBoundingClientRect().width > 24,
          ),
          right: button.getBoundingClientRect().right,
        }))
    })
    expect(doors.map((door) => door.text)).toEqual(['View', '+ Filter'])
    for (const door of doors) {
      expect(door.words).toBe(true)
      expect(door.right).toBeLessThanOrEqual(PHONE.width)
    }
  })

  test('a strip with states="cell" leaves no cell blank', async () => {
    const page = await open(PHONE)
    const figures = (id: string) =>
      page.raw.evaluate(
        (testid) =>
          [...document.querySelectorAll(`[data-testid="${testid}"] [data-slot="stat-figure"]`)].map(
            (el) => el.textContent ?? '',
          ),
        id,
      )
    expect(await figures('wk-stats-cell')).toEqual(Array.from({ length: 4 }, () => 'Not loaded'))
    expect(await figures('wk-stats')).toEqual(Array.from({ length: 4 }, () => ''))
  })
})
