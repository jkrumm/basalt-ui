/**
 * The table's phone projection at 390 (`phone: 'cards'`, the default): a list row. The title over up to
 * two muted meta values (plus a second line for a `card: 'meta'` column left out) with no header prefix, the
 * answering meter at the right edge centred over the lines, every other column behind the tap; `phone: 'fields'` still prints each value with its header.
 * Fixture: `fixture/kit-expr14-phone-list-fixture.tsx`.
 */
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
import type { LayoutPage } from './harness'
import type { Viewport } from './harness/engine'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''
beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'kit-expr14 phone-list',
      css: join(FIXTURE_DIR, 'kit-expr14.css'),
      entry: join(FIXTURE_DIR, 'kit-expr14-phone-list-fixture.tsx'),
      sheets: [join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css'), BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

async function open(): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, PHONE, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="pl-list"] tbody tr')
  await page.settle()
  return page
}

type Box = { left: number; right: number; top: number; bottom: number }
type Row = {
  row: Box
  title: Box & { text: string }
  metas: (Box & { text: string; before: string; headerText: boolean })[]
  value: Box & { hasMeter: boolean }
  drawn: number
  alpha: Box | null
}

const centre = (b: Box): number => (b.top + b.bottom) / 2

const rowOf = (page: LayoutPage): Promise<Row> =>
  page.raw.evaluate(() => {
    const box = (el: Element): Box => {
      const r = el.getBoundingClientRect()
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
    }
    const tr = document.querySelector('[data-testid="pl-list"] tbody tr')!
    const cells = [...tr.querySelectorAll<HTMLElement>('[data-slot="table-cell"]')]
    const shown = cells.filter((cell) => getComputedStyle(cell).display !== 'none')
    const title = tr.querySelector<HTMLElement>('[data-place="title"]')!
    const value = tr.querySelector<HTMLElement>('[data-phone-value]')!
    return {
      row: box(tr),
      title: { ...box(title), text: title.textContent ?? '' },
      metas: [...tr.querySelectorAll<HTMLElement>('[data-phone-meta]')].map((cell) => ({
        ...box(cell),
        text: cell.textContent ?? '',
        before: getComputedStyle(cell, '::before').content,
        headerText: ['Alpha', 'Beta', 'Gamma'].some((h) => (cell.textContent ?? '').includes(h)),
      })),
      value: {
        ...box(value),
        hasMeter: value.querySelector('[data-slot="meter"], [data-name="meter"]') !== null,
      },
      drawn: shown.length,
      alpha: (() => {
        const hidden = tr.querySelector('[data-col="c"]')
        return hidden && getComputedStyle(hidden).display !== 'none' ? box(hidden) : null
      })(),
    }
  })

layout('phone: cards is a list row at 390', () => {
  test('the title sits above two muted values that carry no header text', async () => {
    const r = await rowOf(await open())
    expect(r.metas.length).toBe(2)
    for (const meta of r.metas) {
      expect(meta.top).toBeGreaterThanOrEqual(r.title.bottom - 1)
      expect(meta.headerText).toBe(false)
      expect(meta.before.includes(':')).toBe(false)
    }
    expect(r.title.right).toBeLessThanOrEqual(r.value.left)
  })

  test('only the title, two values and the answer are drawn; the third figure is not', async () => {
    const r = await rowOf(await open())
    expect(r.drawn).toBe(4)
    expect(r.alpha).toBeNull()
  })

  test('the answering meter ends 16 px from the row edge and sits within the row, centred', async () => {
    const r = await rowOf(await open())
    expect(r.value.hasMeter).toBe(true)
    expect(Math.abs(r.row.right - r.value.right - 16)).toBeLessThanOrEqual(1)
    expect(r.value.top).toBeGreaterThanOrEqual(r.row.top)
    expect(r.value.bottom).toBeLessThanOrEqual(r.row.bottom)
    expect(Math.abs(centre(r.value) - centre(r.row))).toBeLessThanOrEqual(2)
  })

  test('a row is at least 56 px tall and holds the title on one line', async () => {
    const r = await rowOf(await open())
    expect(r.row.bottom - r.row.top).toBeGreaterThanOrEqual(56)
    expect(r.title.bottom - r.title.top).toBeLessThan(28)
    for (const meta of r.metas) expect(meta.bottom - meta.top).toBeLessThan(28)
  })

  test('a tap on the row opens the record, which lists the columns the row leaves out', async () => {
    const page = await open()
    await page.raw.click('[data-testid="pl-list"] tbody tr [data-place="title"]')
    await page.raw.waitForSelector('[role="dialog"]')
    const text = await page.raw.evaluate(
      () => document.querySelector('[role="dialog"]')?.textContent ?? '',
    )
    expect(text).toContain('Gamma')
    expect(text).toContain('Load')
  })
})

layout('phone: cards shows every column that named meta at 390', () => {
  test('two on a line, the third under them, all inside the row beside the centred answer', async () => {
    const page = await open()
    const r = await page.raw.evaluate(() => {
      const box = (el: Element): Box => {
        const b = el.getBoundingClientRect()
        return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }
      }
      const tr = document.querySelector('[data-testid="pl-work"] tbody tr')!
      return {
        row: box(tr),
        value: box(tr.querySelector('[data-phone-value]')!),
        metas: [...tr.querySelectorAll<HTMLElement>('[data-phone-meta]')].map((cell) => ({
          ...box(cell),
          text: cell.textContent ?? '',
          display: getComputedStyle(cell).display,
          dot: cell.querySelector('[data-slot="status"]') !== null,
        })),
      }
    })
    expect(r.metas.map((m) => m.text)).toEqual(['Running', 'A lead works on it', 'basalt-ui'])
    expect(r.metas.map((m) => m.dot)).toEqual([true, false, false])
    const [state, why, repo] = [r.metas[0]!, r.metas[1]!, r.metas[2]!]
    expect([state.display, repo.display]).not.toContain('none')
    expect(Math.abs(centre(state) - centre(why))).toBeLessThanOrEqual(2)
    expect(repo.top).toBeGreaterThanOrEqual(state.bottom - 1)
    expect(repo.bottom).toBeLessThanOrEqual(r.row.bottom)
    expect(why.right).toBeLessThanOrEqual(r.value.left)
    expect(Math.abs(centre(r.value) - centre(r.row))).toBeLessThanOrEqual(2)
  })
})

layout('phone: cards with onRowActivate keeps every column reachable at 390', () => {
  test('the Details door shows on the row and opens the sheet with the column the row leaves out', async () => {
    const page = await open()
    const door = '[data-testid="pl-activate"] tbody tr [data-slot="table-expand"] button'
    await page.raw.waitForSelector(door, { state: 'visible' })
    await page.raw.click(door)
    await page.raw.waitForSelector('[role="dialog"]')
    const text = await page.raw.evaluate(
      () => document.querySelector('[role="dialog"]')?.textContent ?? '',
    )
    expect(text).toContain('Gamma')
  })
})

layout('phone: fields keeps the label-and-value grid at 390', () => {
  test('every value is printed with its column header', async () => {
    const page = await open()
    const labels = await page.raw.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          '[data-testid="pl-fields"] tbody tr:first-child [data-slot="table-cell"][data-label]',
        ),
      ].map((cell) => ({
        display: getComputedStyle(cell).display,
        before: getComputedStyle(cell, '::before').content,
      })),
    )
    expect(labels.length).toBe(4)
    for (const label of labels) expect(label.display).toBe('block')
    expect(labels.map((l) => l.before)).toEqual(['"Alpha: "', '"Beta: "', '"Gamma: "', '"Load: "'])
  })
})

layout('phone: cards keeps a money change whole at 390', () => {
  test('the change span clips neither its words nor its pill', async () => {
    const page = await open()
    const spans = await page.raw.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          '[data-testid="pl-money"] [data-slot="table-cell-stack-change"]',
        ),
      ].map((span) => ({
        scroll: span.scrollWidth,
        client: span.clientWidth,
        right: span.getBoundingClientRect().right,
        badge: span.querySelector('[data-slot="delta-badge"]')!.getBoundingClientRect().right,
      })),
    )
    expect(spans.length).toBe(3)
    for (const span of spans) {
      expect(span.scroll).toBeLessThanOrEqual(span.client + 0.5)
      expect(span.badge).toBeLessThanOrEqual(span.right + 0.5)
    }
  })
})

const PHONE_360: Viewport = { name: 'android 360', width: 360, height: 800 }

async function openMarket(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="pl-market"] tbody tr')
  await page.settle()
  return page
}

layout('phone: cards keeps a change badge whole in its cell', () => {
  for (const viewport of [PHONE, PHONE_360]) {
    test(`every badge fits its cell at ${viewport.width} px`, async () => {
      const page = await openMarket(viewport)
      const badges = await page.raw.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement>(
            '[data-testid="pl-market"] [data-slot="delta-badge"]',
          ),
        ].map((badge) => {
          const cell = badge.closest<HTMLElement>('[data-slot="table-cell"]')!
          const b = badge.getBoundingClientRect()
          const c = cell.getBoundingClientRect()
          return {
            width: b.width,
            scroll: cell.scrollWidth,
            client: cell.clientWidth,
            badgeLeft: b.left,
            badgeRight: b.right,
            cellLeft: c.left,
            cellRight: c.right,
          }
        }),
      )
      expect(badges.length).toBeGreaterThanOrEqual(3)
      for (const badge of badges) {
        expect(badge.width).toBeGreaterThan(0)
        expect(badge.scroll).toBeLessThanOrEqual(badge.client + 0.5)
        expect(badge.badgeLeft).toBeGreaterThanOrEqual(badge.cellLeft - 0.5)
        expect(badge.badgeRight).toBeLessThanOrEqual(badge.cellRight + 0.5)
      }
    })

    test(`a row without a change keeps its height at ${viewport.width} px`, async () => {
      // 78.25 px is the height of this row on master, before the badge fix: the fix must not move it
      const page = await openMarket(viewport)
      const heights = await page.raw.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('[data-testid="pl-market"] tbody tr')]
          .filter((tr) => tr.querySelector('[data-slot="delta-badge"]') === null)
          .map((tr) => tr.getBoundingClientRect().height),
      )
      expect(heights.length).toBe(1)
      expect(Math.abs(heights[0]! - 78.25)).toBeLessThanOrEqual(2)
    })
  }
})

const read = (page: LayoutPage, id: string) =>
  page.raw.evaluate((testid) => {
    const rows = [...document.querySelectorAll<HTMLElement>(`[data-testid="${testid}"] tbody tr`)]
    return rows.map((tr) => {
      const row = tr.getBoundingClientRect()
      const value = tr.querySelector('[data-phone-value]')!.getBoundingClientRect()
      const metas = [...tr.querySelectorAll<HTMLElement>('[data-phone-meta]')].map((cell) => {
        const b = cell.getBoundingClientRect()
        return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }
      })
      const changes = [
        ...tr.querySelectorAll<HTMLElement>('[data-slot="table-cell-stack-change"]'),
      ].map((span) => ({
        scroll: span.scrollWidth,
        client: span.clientWidth,
        right: span.getBoundingClientRect().right,
        badge: span.querySelector('[data-slot="delta-badge"]')!.getBoundingClientRect().right,
      }))
      return {
        row: { right: row.right, bottom: row.bottom },
        value: { left: value.left, right: value.right },
        metas,
        changes,
      }
    })
  }, id)

layout('phone: cards keeps every change whole beside another meta value at 390', () => {
  test('two long changes both read whole, the second on a line of its own', async () => {
    const rows = await read(await open(), 'pl-two-changes')
    expect(rows.length).toBe(3)
    for (const r of rows) {
      expect(r.changes.length).toBe(2)
      for (const ch of r.changes) {
        expect(ch.scroll).toBeLessThanOrEqual(ch.client + 0.5)
        expect(ch.badge).toBeLessThanOrEqual(ch.right + 0.5)
      }
      const [first, second] = [r.metas[0]!, r.metas[1]!]
      expect(second.top).toBeGreaterThanOrEqual(first.bottom - 1)
      expect(second.bottom).toBeLessThanOrEqual(r.row.bottom)
      for (const meta of r.metas) expect(meta.right).toBeLessThanOrEqual(r.value.left + 0.5)
    }
  })

  test('a long first value gives way to a change beside it', async () => {
    const rows = await read(await open(), 'pl-long-first')
    expect(rows.length).toBe(3)
    for (const r of rows) {
      expect(r.changes.length).toBe(1)
      const ch = r.changes[0]!
      expect(ch.scroll).toBeLessThanOrEqual(ch.client + 0.5)
      expect(ch.badge).toBeLessThanOrEqual(ch.right + 0.5)
      expect(r.metas[1]!.right).toBeLessThanOrEqual(r.value.left + 0.5)
    }
  })

  test('a change in the first value reads whole beside a plain second one', async () => {
    const rows = await read(await open(), 'pl-first-change')
    expect(rows.length).toBe(3)
    for (const r of rows) {
      expect(r.changes.length).toBe(1)
      const ch = r.changes[0]!
      expect(ch.scroll).toBeLessThanOrEqual(ch.client + 0.5)
      expect(ch.badge).toBeLessThanOrEqual(r.metas[0]!.right + 0.5)
    }
  })

  test('a change wider than the row leaves the answer inside the row', async () => {
    const rows = await read(await open(), 'pl-huge-change')
    expect(rows.length).toBe(3)
    for (const r of rows) {
      expect(r.metas[1]!.right).toBeLessThanOrEqual(r.value.left + 0.5)
      expect(r.value.right).toBeLessThanOrEqual(r.row.right + 0.5)
    }
  })
})

layout('phone: cards keeps a second value readable beside a long first one', () => {
  for (const viewport of [PHONE, PHONE_360]) {
    test(`the second value reads whole at ${viewport.width} px`, async () => {
      const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
      await page.raw.waitForSelector('[data-testid="pl-long-text"] tbody tr')
      await page.settle()
      const [row] = await page.raw.evaluate(() =>
        [...document.querySelectorAll('[data-testid="pl-long-text"] tbody tr')].map((tr) => {
          const size = (slot: string) => {
            const cell = tr.querySelector<HTMLElement>(`[data-phone-meta="${slot}"]`)!
            return { client: cell.clientWidth, scroll: cell.scrollWidth }
          }
          return { first: size('1'), second: size('2') }
        }),
      )
      expect(row!.second.client).toBeGreaterThan(0)
      expect(row!.second.scroll).toBeLessThanOrEqual(row!.second.client + 1)
      expect(row!.first.client).toBeGreaterThanOrEqual(80)
    })
  }
})

layout('phone: cards never clips a meta value beside a wide answer', () => {
  for (const viewport of [PHONE, PHONE_360]) {
    test(`a stage and a change both read whole at ${viewport.width} px`, async () => {
      const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
      await page.raw.waitForSelector('[data-testid="pl-accounts"] tbody tr')
      await page.settle()
      const cut = await page.raw.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement>(
            '[data-testid="pl-accounts"] tbody [data-phone-meta], [data-testid="pl-accounts"] tbody [data-phone-meta] *',
          ),
        ]
          // 1 px is the screen-reader text of a delta pill, cut on purpose
          .filter((el) => el.clientWidth > 1 && el.scrollWidth > el.clientWidth + 1)
          .map(
            (el) =>
              `${el.closest('tr')!.textContent} | ${el.textContent} ${el.scrollWidth}>${el.clientWidth}`,
          ),
      )
      expect(cut).toEqual([])
    })
  }
})
