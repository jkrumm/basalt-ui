/**
 * A flat `RowList`: a row is 32, 48 or 72 px, its loading row the same; a name is whole while the
 * box has room; under 512 px a 32 px row with a second line stacks onto two, one without stays 32 px at a fine pointer.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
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
const WIDE: Viewport = { name: 'wide', width: 1000, height: 1400 }

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'row-list-flat',
      css: join(FIXTURE_DIR, 'row-list-flat.css'),
      entry: join(FIXTURE_DIR, 'row-list-flat-fixture.tsx'),
      sheets: [BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

async function open(
  viewport: Viewport = WIDE,
  pointer: 'fine' | 'coarse' = 'fine',
): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', pointer)
  await page.raw.waitForSelector('[data-testid="loaded-72-400"] [data-slot="row-list-row"]')
  await page.settle()
  return page
}

const measure = (page: LayoutPage, box: string) =>
  page.raw.evaluate((id) => {
    const loaded = document.querySelector(`[data-testid="loaded-${id}"]`)!
    const loading = document.querySelector(`[data-testid="loading-${id}"]`)!
    return {
      rows: [...loaded.querySelectorAll('[data-slot="row-list-row"]')].map(
        (el) => el.getBoundingClientRect().height,
      ),
      skeleton: [...loading.querySelectorAll('[data-slot="row-list-skeleton"]')].map(
        (el) => el.getBoundingClientRect().height,
      ),
      cutNames: [...loaded.querySelectorAll('[data-slot="row-list-target"] > span')].filter(
        (el) => el.scrollWidth > el.clientWidth,
      ).length,
    }
  }, box)

layout('a flat list under the pointer and the keys', () => {
  test('J moves to the next row, and the "..." button opens its menu', async () => {
    const page = await open()
    const names = page.raw.locator('[data-testid="shown"] [data-row-focus]')
    await names.first().focus()
    await page.raw.keyboard.press('j')
    expect(await page.raw.evaluate(() => document.activeElement?.textContent)).toBe(
      'Drafts have their own tab',
    )
    const row = page.raw.locator('[data-testid="shown"] [data-slot="row-list-row"]').nth(3)
    await row.hover()
    await row.getByRole('button', { name: /Actions for/ }).click()
    await page.raw.getByRole('menuitem', { name: 'Stop' }).waitFor()
    const ends = await row.evaluate((el) => ({
      value: el.querySelector('[data-slot="row-list-value"]')!.getBoundingClientRect().right,
      more: el.querySelector('[data-slot="row-list-more"]')!.getBoundingClientRect().left,
    }))
    expect(ends.value).toBeLessThanOrEqual(ends.more)
    const lefts = await page.raw.evaluate(() =>
      [...document.querySelectorAll('[data-testid="shown"] [data-slot="row-list-place"]')].map(
        (el) => el.getBoundingClientRect().left,
      ),
    )
    expect(new Set(lefts).size).toBe(1)
    await page.raw.keyboard.press('Escape')
    await row.hover()
    await page.raw
      .locator('[data-testid="shown"]')
      .screenshot({ path: '/tmp/flat-shown-12650.png' })
  })
})

layout("a flat row with labelLines 'all' at 390 px", () => {
  test('shows every word and grows to hold it', async () => {
    const page = await open({ name: 'phone', width: 390, height: 1400 })
    const got = await page.raw.evaluate(() =>
      [...document.querySelectorAll('[data-testid="whole"] [data-slot="row-list-row"]')].map(
        (row) => {
          const name = row.querySelector('[data-slot="row-list-target"] > span')!
          const box = row.getBoundingClientRect()
          return {
            whole: name.scrollWidth <= name.clientWidth && name.scrollHeight <= name.clientHeight,
            inside: name.getBoundingClientRect().bottom <= box.bottom,
            row: box.height,
          }
        },
      ),
    )
    expect(got.map((row) => row.whole && row.inside)).toEqual([true, true, true])
    expect(got[0]!.row).toBeGreaterThan(72)
    expect(got[1]!.row).toBeGreaterThan(48)
    // A short name keeps the height of its size.
    expect(got[2]!.row).toBe(32)
    await page.raw
      .locator('[data-testid="whole"]')
      .screenshot({ path: '/tmp/flat-whole-14043.png' })
  })
})

layout('a flat row in a box under 512 px', () => {
  test('keeps its chart under the figure, inside the row', async () => {
    const page = await open()
    const got = await page.raw.evaluate(() => {
      const row = document.querySelector('[data-testid="narrow-chart"] [data-slot="row-list-row"]')!
      const box = (selector: string) => row.querySelector(selector)!.getBoundingClientRect()
      return {
        row: row.getBoundingClientRect(),
        meter: box('[data-slot="row-list-chart"] [data-name="meter"]'),
        value: box('[data-slot="row-list-value"]'),
      }
    })
    expect(got.row.height).toBe(48)
    expect(got.meter.width).toBeGreaterThanOrEqual(48)
    expect(got.meter.top).toBeGreaterThanOrEqual(got.value.bottom - 4)
    expect(got.meter.bottom).toBeLessThanOrEqual(got.row.bottom)
    expect(Math.round(got.meter.right)).toBe(Math.round(got.value.right))
  })
})

layout('a flat row with a detail and facts in a box of 360 px', () => {
  test('gives the line to the detail first and cuts the facts', async () => {
    const page = await open()
    const got = await page.raw.evaluate(() =>
      [...document.querySelectorAll('[data-testid="facts"] [data-slot="row-list-detail"]')].map(
        (line) => {
          const [detail, facts] = [...line.children] as HTMLElement[]
          return {
            line: line.clientWidth,
            detail: detail!.clientWidth,
            whole: detail!.scrollWidth <= detail!.clientWidth,
            facts: facts!.clientWidth,
          }
        },
      ),
    )
    const [long, short] = got
    // A detail longer than the line takes all of it but the gap; a short one stays whole.
    expect(long!.detail).toBeGreaterThanOrEqual(long!.line - 4)
    expect(short!.whole).toBe(true)
    expect(short!.facts).toBeGreaterThan(0)
  })
})

layout('a flat row of one line in a box of 360 px', () => {
  for (const [pointer, heights] of [
    ['fine', [48, 32, 32]],
    ['coarse', [48, 48, 48]],
  ] as const) {
    test(`is 32 px only at a fine pointer: ${pointer}`, async () => {
      const page = await open(WIDE, pointer)
      const got = await page.raw.evaluate(() =>
        [...document.querySelectorAll('[data-testid="one-line"] [data-slot="row-list-row"]')].map(
          (row) => {
            const box = row.getBoundingClientRect()
            const value = row.querySelector('[data-slot="row-list-value"]')!.getBoundingClientRect()
            return {
              height: box.height,
              off: value.top + value.height / 2 - (box.top + box.height / 2),
            }
          },
        ),
      )
      expect(got.map((row) => row.height)).toEqual([...heights])
      if (pointer === 'fine') {
        for (const row of got.slice(1)) expect(Math.abs(row.off)).toBeLessThanOrEqual(1)
      }
    })
  }
})

layout('a flat list with a long value in a folded group', () => {
  for (const width of [360, 560]) {
    test(`keeps room for every name at ${width} px`, async () => {
      const page = await open()
      const got = await page.raw.evaluate((id) => {
        const box = document.querySelector(`[data-testid="${id}"]`)!
        return {
          names: [...box.querySelectorAll('[data-slot="row-list-target"] > span')].map(
            (el) => el.scrollWidth <= el.clientWidth && el.clientWidth > 0,
          ),
          value: Math.max(
            ...[...box.querySelectorAll('[data-slot="row-list-value"]')].map(
              (el) => el.getBoundingClientRect().width,
            ),
          ),
        }
      }, `long-value-${width}`)
      expect(got.names).toEqual([true, true])
      // Beside place and seat (the 560 px box) the figure's share is half.
      expect(got.value).toBeLessThanOrEqual(width * (width < 512 ? 0.4 : 0.2))
    })
  }
})

layout('a flat list keeps its places', () => {
  test('a button moves no column, and a group head holds its room while loading', async () => {
    const page = await open()
    const got = await page.raw.evaluate(() => {
      const all = (id: string, selector: string) =>
        [...document.querySelectorAll(`[data-testid="${id}"] ${selector}`)].map((el) =>
          el.getBoundingClientRect(),
        )
      const offset = (id: string, row: string) =>
        all(id, row)[0]!.top -
        document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect().top
      return {
        places: all('mixed', '[data-slot="row-list-place"]').map((r) => r.left),
        loaded: offset('grouped-loaded', '[data-slot="row-list-row"]'),
        loading: offset('grouped-loading', '[data-slot="row-list-skeleton"]'),
      }
    })
    expect(new Set(got.places).size).toBe(1)
    expect(got.loading).toBe(got.loaded)
  })
})

layout('a flat row holds its height from loading to loaded', () => {
  for (const [size, wide, narrow, narrowSkeleton] of [
    [32, 32, 48, 32],
    [48, 48, 48, 48],
    [72, 72, 72, 72],
  ] as const) {
    test(`${size} px`, async () => {
      const page = await open()
      for (const [width, height, loading] of [
        [900, wide, wide],
        [400, narrow, narrowSkeleton],
      ] as const) {
        const got = await measure(page, `${size}-${width}`)
        expect(got.rows).toEqual([height, height, height])
        expect(got.skeleton).toEqual([loading, loading, loading])
        if (width === 900) expect(got.cutNames).toBe(0)
      }
    })
  }
})

layout('a flat row with detailLines 2', () => {
  test('draws two lines of detail and holds them, at every size and width', async () => {
    const page = await open({ name: 'wide', width: 1280, height: 1400 })
    const got = await page.raw.evaluate(() =>
      [...document.querySelectorAll('[data-testid^="wraps-"] [data-slot="row-list-row"]')].map(
        (row) => {
          const words = row.querySelector('[data-slot="row-list-detail"] > span')!
          const detail = row.querySelector('[data-slot="row-list-detail"]')!
          const box = row.getBoundingClientRect()
          return {
            lines: Math.round(
              words.getBoundingClientRect().height /
                Number.parseFloat(getComputedStyle(words).lineHeight),
            ),
            held:
              detail.getBoundingClientRect().top >= box.top &&
              detail.getBoundingClientRect().bottom <= box.bottom,
          }
        },
      ),
    )
    expect(got).toEqual(Array.from({ length: 6 }, () => ({ lines: 2, held: true })))
  })
})

layout("an act's row of 72 px", () => {
  for (const width of [390, 1800]) {
    test(`wraps the name onto two lines, 12 px before a wide value, at ${width}`, async () => {
      const page = await open({ name: 'acts', width, height: 1400 })
      const got = await page.raw.evaluate(() => {
        const row = document.querySelector('[data-testid="acts"] [data-slot="row-list-row"]')!
        const label = row.querySelector('[data-slot="row-list-label"]')!
        const name = label.querySelector('[data-slot="row-list-target"] > span')!
        const text = document.createRange()
        text.selectNodeContents(row.querySelector('[data-slot="row-list-value"]')!)
        return {
          lines:
            name.getBoundingClientRect().height /
            Number.parseFloat(getComputedStyle(name).lineHeight),
          gap: text.getBoundingClientRect().left - label.getBoundingClientRect().right,
          row: row.getBoundingClientRect().height,
        }
      })
      expect(Math.round(got.lines)).toBe(2)
      expect(got.gap).toBeGreaterThanOrEqual(12)
      expect(got.row).toBe(72)
    })
  }
})
