/**
 * `PhotoGrid` in real Chrome over 50,000 photos: how many pictures are mounted at the top, the middle and
 * the end, what the keys and the pointer do, what a drag carries, and where the marks are drawn. Asserted
 * here because happy-dom has no geometry, no scrolling and no pictures.
 */
import { describe, expect, test } from 'vitest'
import { cursorFindings } from '../layout/cursor-sweep/findings'
import type { PhotoGridProbe } from '../layout/fixture/photo-grid-fixture'
import { DESKTOP_1440, PHONE } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'

type ProbeWindow = { photoGrid: PhotoGridProbe }

const GRID = '[data-slot="photo-grid"]'
const CELL = '[data-slot="photo-grid-cell"]'
const cell = (index: number): string => `${CELL}[data-index="${index}"]`

async function open(search = '', viewport = DESKTOP_1440): Promise<LayoutPage> {
  const page = await openStory('photo-grid', viewport, 'reduce', 'fine', search)
  await page.raw.waitForSelector(cell(0))
  await page.settle()
  return page
}

const state = (page: LayoutPage) =>
  page.raw.evaluate(() => {
    const { current, selection, opened, packs } = (window as unknown as ProbeWindow).photoGrid
    const focused = document.activeElement as HTMLElement | null
    return {
      current,
      count: selection.ids.size,
      first: [...selection.ids].slice(0, 12),
      opened,
      packs: packs.filter((ids) => ids.length > 1).map((ids) => ids.length),
      focused: focused?.dataset['index'] ?? null,
    }
  })

const select = (page: LayoutPage, count: number) =>
  page.raw.evaluate((n) => (window as unknown as ProbeWindow).photoGrid.select(n), count)

const setCurrent = (page: LayoutPage, id: string | null) =>
  page.raw.evaluate((next) => (window as unknown as ProbeWindow).photoGrid.setCurrent(next), id)

/** Scrolls to a share of the length and reports what is mounted once the grid has followed. */
async function scrollTo(page: LayoutPage, share: number) {
  await page.raw.$eval(
    GRID,
    (el, at) => {
      el.scrollTop = (el.scrollHeight - el.clientHeight) * at
    },
    share,
  )
  await page.raw.waitForFunction(() => {
    const box = document.querySelector('[data-slot="photo-grid"]')!.getBoundingClientRect()
    const at = document.elementFromPoint(box.left + 60, box.top + box.height / 2)
    return Boolean(at?.closest('[data-slot="photo-grid-cell"]'))
  })
  await page.settle()
  return page.raw.evaluate(() => ({
    images: document.querySelectorAll('[data-slot="photo-grid"] img').length,
    selected: document.querySelectorAll('[data-slot="photo-grid-cell"][data-selected]').length,
    cells: document.querySelectorAll('[data-slot="photo-grid-cell"]').length,
  }))
}

describe('PhotoGrid', () => {
  for (const viewport of [DESKTOP_1440, PHONE])
    test(`50,000 selected photos mount fewer than 150 pictures anywhere, ${viewport.name}`, async () => {
      const page = await open('', viewport)
      await select(page, 50_000)
      for (const share of [0, 0.5, 1]) {
        const { images, cells, selected } = await scrollTo(page, share)
        expect(images, `at ${share}`).toBeGreaterThan(5)
        expect(images, `at ${share}`).toBeLessThan(150)
        expect(selected).toBe(cells)
      }
      expect(await page.count(cell(49_999))).toBe(1)
    })

  test('a scroll that mounts nothing changes no state', async () => {
    const page = await open()
    const before = await page.raw.evaluate(
      () => (window as unknown as ProbeWindow).photoGrid.windows,
    )
    await page.raw.$eval(GRID, (el) => {
      el.scrollTop = 2
    })
    await page.settle()
    expect(
      await page.raw.evaluate(() => (window as unknown as ProbeWindow).photoGrid.windows),
    ).toBe(before)
  })

  test('onWindow names the photos in view first, and the pictures in view are asked for first', async () => {
    const page = await open()
    await scrollTo(page, 0.5)
    const seen = await page.raw.evaluate(() => {
      const { visible, mounted, px } = (window as unknown as ProbeWindow).photoGrid.window!
      const priority = (id: string) =>
        document.querySelector(`[data-index="${id.slice(1)}"] img`)?.getAttribute('fetchpriority')
      return {
        leads: visible.every((id, i) => mounted[i] === id),
        visible: visible.length,
        mounted: mounted.length,
        inDom: document.querySelectorAll('[data-slot="photo-grid-cell"]').length,
        px,
        high: visible.every((id) => priority(id) === 'high'),
        low: mounted.slice(visible.length).every((id) => priority(id) === 'low'),
      }
    })
    expect(seen).toMatchObject({ leads: true, high: true, low: true })
    expect(seen.mounted).toBe(seen.inDom)
    expect(seen.mounted).toBeGreaterThan(seen.visible)
    expect([320, 640, 1280]).toContain(seen.px)
  })

  test('a click picks, Shift ranges, Cmd or Ctrl toggles, the arrows move and Shift+arrows extend', async () => {
    const page = await open()
    await page.raw.click(cell(1))
    expect(await state(page)).toMatchObject({ current: 'p1', first: ['p1'], focused: '1' })
    await page.raw.click(cell(4), { modifiers: ['Shift'] })
    expect((await state(page)).first).toEqual(['p1', 'p2', 'p3', 'p4'])
    await page.raw.click(cell(3), { modifiers: ['ControlOrMeta'] })
    expect((await state(page)).first).toEqual(['p1', 'p2', 'p4'])
    await page.raw.click(cell(1))
    await page.raw.keyboard.press('ArrowRight')
    expect(await state(page)).toMatchObject({ current: 'p2', first: ['p1'], focused: '2' })
    await page.raw.keyboard.press('Shift+ArrowRight')
    expect(await state(page)).toMatchObject({ current: 'p3', first: ['p1', 'p2', 'p3'] })
    await page.raw.keyboard.press('ArrowDown')
    const below = await state(page)
    expect(Number(below.focused)).toBeGreaterThan(4)
    await page.raw.keyboard.press('ArrowUp')
    expect(Math.abs(Number((await state(page)).focused) - 3)).toBeLessThan(2)
    await page.raw.keyboard.press('ControlOrMeta+a')
    expect((await state(page)).count).toBe(50_000)
  })

  test('End and Home cross the whole grid with the focus and the current photo in view', async () => {
    const page = await open()
    await page.raw.click(cell(1))
    for (const [key, index] of [
      ['End', '49999'],
      ['Home', '0'],
    ] as const) {
      await page.raw.keyboard.press(key)
      await page.settle()
      expect((await state(page)).focused).toBe(index)
      const inside = await page.raw.evaluate(() => {
        const box = document.activeElement!.getBoundingClientRect()
        const grid = document.querySelector('[data-slot="photo-grid"]')!.getBoundingClientRect()
        return box.top >= grid.top - 0.5 && box.bottom <= grid.bottom + 0.5
      })
      expect(inside, key).toBe(true)
    }
  })

  test('Enter and a double click open with the box of the picture', async () => {
    const page = await open()
    await page.raw.click(cell(1))
    await page.raw.keyboard.press('Enter')
    await page.raw.dblclick(cell(3))
    const { opened } = await state(page)
    expect(opened.map(({ id }) => id)).toEqual(['p1', 'p3'])
    const picture = await page.box('picture', `${cell(3)} [data-picture]`)
    expect(opened[1]?.width).toBeCloseTo(picture.box.width, 0)
    expect(opened[1]?.height).toBeCloseTo(picture.box.height, 0)
  })

  test('a double click on a photo cut by the edge opens that photo, though the first click reveals it', async () => {
    const page = await open()
    const at = await page.raw.evaluate(() => {
      const grid = document.querySelector('[data-slot="photo-grid"]')!.getBoundingClientRect()
      const cut = [...document.querySelectorAll<HTMLElement>('[data-slot="photo-grid-cell"]')].find(
        (el) => {
          const box = el.getBoundingClientRect()
          return box.top < grid.bottom - 12 && box.bottom > grid.bottom + 12
        },
      )!
      const box = cut.getBoundingClientRect()
      return { index: cut.dataset['index']!, x: box.left + box.width / 2, y: grid.bottom - 6 }
    })
    await page.raw.evaluate(({ x, y }) => {
      const click = (type: string, detail: number) =>
        document
          .elementFromPoint(x, y)!
          .dispatchEvent(new MouseEvent(type, { bubbles: true, detail, clientX: x, clientY: y }))
      click('click', 1)
      return new Promise<void>((done) => {
        requestAnimationFrame(() => {
          click('click', 2)
          click('dblclick', 2)
          done()
        })
      })
    }, at)
    const { current, opened } = await state(page)
    expect(current).toBe(`p${at.index}`)
    expect(opened.map(({ id }) => id)).toEqual([`p${at.index}`])
  })

  test('one tab stop: Tab enters on one photo and Shift+Tab leaves', async () => {
    const page = await open()
    await page.raw.focus('main > button')
    await page.raw.keyboard.press('Tab')
    expect(await state(page)).toMatchObject({ focused: '0', current: 'p0', count: 0 })
    expect(await page.count(`${CELL}[tabindex="0"]`)).toBe(1)
    await page.raw.keyboard.press('Shift+Tab')
    expect((await state(page)).focused).toBeNull()
    await page.raw.keyboard.press('ArrowRight')
    expect((await state(page)).current).toBe('p0')
  })

  test('only the current photo stays mounted out of the window, and keeps the focus', async () => {
    const page = await open()
    await select(page, 50_000)
    await page.raw.click(cell(2), { modifiers: ['ControlOrMeta'] })
    await scrollTo(page, 0.5)
    expect(await page.count(cell(2))).toBe(1)
    expect(await page.count(cell(1))).toBe(0)
    expect((await state(page)).focused).toBe('2')
    const boxes = await page.raw.evaluate(() => {
      const { control, window: shown } = (window as unknown as ProbeWindow).photoGrid
      return {
        away: control!.boxOf('p2'),
        gone: control!.boxOf('p1'),
        here: control!.boxOf(shown!.visible[6]!) !== null,
      }
    })
    expect(boxes).toEqual({ away: null, gone: null, here: true })
  })

  test('a drag of another photo hands the focus back to the current one', async () => {
    const page = await open()
    await page.raw.click(cell(4))
    await page.raw.hover(cell(1))
    await page.raw.mouse.down()
    await page.raw.$eval(cell(1), (el) => {
      el.dispatchEvent(new DragEvent('dragstart', { bubbles: true }))
    })
    expect(await state(page)).toMatchObject({ current: 'p4', focused: '4' })
    await scrollTo(page, 0.5)
    await page.raw.mouse.up()
    expect((await state(page)).focused).toBe('4')
  })

  test('control.focus() focuses the current photo and leaves the scroll alone', async () => {
    const page = await open()
    await setCurrent(page, 'p2')
    await scrollTo(page, 0.5)
    const moved = await page.raw.evaluate(() => {
      const grid = document.querySelector('[data-slot="photo-grid"]')!
      const before = grid.scrollTop
      ;(window as unknown as ProbeWindow).photoGrid.control!.focus()
      return grid.scrollTop - before
    })
    expect(moved).toBe(0)
    expect((await state(page)).focused).toBe('2')
  })

  test('a selection made after mount is packed once and dragged by every selected cell', async () => {
    const page = await open()
    await select(page, 5000)
    await page.settle()
    await scrollTo(page, 0.05)
    await scrollTo(page, 0)
    expect((await state(page)).packs).toEqual([5000])
    const data = await page.raw.evaluate(() => {
      const { registered } = (window as unknown as ProbeWindow).photoGrid
      const of = (index: number) =>
        registered.get(document.querySelector(`[data-index="${index}"]`)!)
      return {
        shared: of(0) === of(7),
        ids: String(of(0)?.['ids']).split(' ').length,
        all: registered.size === document.querySelectorAll('[data-slot="photo-grid-cell"]').length,
      }
    })
    expect(data).toEqual({ shared: true, ids: 5000, all: true })
    await page.raw.click(cell(1))
    const own = await page.raw.evaluate(() => {
      const { registered } = (window as unknown as ProbeWindow).photoGrid
      return [1, 3].map(
        (index) => registered.get(document.querySelector(`[data-index="${index}"]`)!)?.['ids'],
      )
    })
    expect(own).toEqual(['p1', 'p3'])
  })

  test('ids that left the photos are not dragged', async () => {
    const page = await open()
    await select(page, 10)
    await page.raw.evaluate(() => (window as unknown as ProbeWindow).photoGrid.drop(4))
    await page.settle()
    const ids = await page.raw.evaluate(() =>
      (window as unknown as ProbeWindow).photoGrid.registered.get(
        document.querySelector('[data-index="0"]')!,
      ),
    )
    expect(ids).toEqual({ ids: 'p4 p5 p6 p7 p8 p9' })
  })

  test('a current photo that is not loaded yet comes into view once it is', async () => {
    const page = await open()
    const drop = (count: number) =>
      page.raw.evaluate((n) => (window as unknown as ProbeWindow).photoGrid.drop(n), count)
    await drop(50_000)
    await setCurrent(page, 'p4000')
    await page.settle()
    expect(await page.raw.$eval(GRID, (el) => el.scrollTop)).toBe(0)
    await drop(0)
    await page.raw.waitForSelector(cell(4000))
    await page.settle()
    const [photo, grid] = await page.raw.evaluate(
      (selectors) =>
        selectors.map((selector) => {
          const { top, bottom } = document.querySelector(selector)!.getBoundingClientRect()
          return { top, bottom }
        }),
      [cell(4000), GRID],
    )
    expect(photo!.top).toBeGreaterThanOrEqual(grid!.top)
    expect(photo!.bottom).toBeLessThanOrEqual(grid!.bottom)
  })

  test('a resize keeps the current photo in view', async () => {
    const page = await open()
    await setCurrent(page, 'p2400')
    await page.settle()
    for (const width of ['420px', '900px', '100%']) {
      await page.raw.$eval(
        'main',
        (el, next) => {
          el.style.width = next
        },
        width,
      )
      await page.settle()
      const inside = await page.raw.evaluate(() => {
        const box = document.querySelector('[data-current]')!.getBoundingClientRect()
        const grid = document.querySelector('[data-slot="photo-grid"]')!.getBoundingClientRect()
        return box.top >= grid.top - 0.5 && box.bottom <= grid.bottom + 0.5
      })
      expect(inside, width).toBe(true)
    }
  })

  test('a heading sticks at 32 px and selects its group', async () => {
    const page = await open()
    await page.raw.$eval(GRID, (el) => {
      el.scrollTop = 300
    })
    await page.settle()
    const heading = await page.raw.evaluate(() => {
      const el = document.querySelector('[data-section="0"]')!
      const grid = document.querySelector('[data-slot="photo-grid"]')!
      const box = el.getBoundingClientRect()
      return { at: box.top - grid.getBoundingClientRect().top, height: box.height }
    })
    expect(heading).toEqual({ at: 0, height: 32 })
    await page.raw.click('[data-section="0"]')
    expect(await state(page)).toMatchObject({ count: 60, current: null })
  })

  test('the photos and the headings show a pointer, the space around them does not', async () => {
    const page = await open()
    expect(await page.raw.evaluate(cursorFindings)).toEqual([])
    const cursor = (selector: string) =>
      page.raw.$eval(selector, (el) => getComputedStyle(el).cursor)
    expect(await cursor('[data-section="0"]')).toBe('pointer')
    expect(await cursor(GRID)).toBe('auto')
  })

  test('a control in the badges keeps its own click', async () => {
    const page = await open()
    await page.raw.click(`${cell(2)} button`)
    expect(await state(page)).toMatchObject({ current: null, count: 0 })
  })

  test('the marks stay out of the picture and inside the cell', async () => {
    const page = await open()
    await page.raw.click(cell(1))
    const gap = await page.raw.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
      const picture = box('[data-index="1"] [data-picture]')
      return {
        next: box('[data-index="2"] [data-picture]').left - picture.right,
        inset: picture.left - box('[data-index="1"]').left,
      }
    })
    expect(gap).toEqual({ next: 8, inset: 4 })
    expect(await page.computed(`${cell(4)} [data-picture]`, 'opacity')).toBe('0.35')
    expect(await page.computed(cell(1), 'contain')).toBe('strict')
  })

  test('the ring is an outline, so the focused photo keeps it in forced colors', async () => {
    const page = await open()
    const ring = (index: number) =>
      page.raw.$eval(cell(index), (el) => {
        const { outlineStyle, outlineWidth, outlineOffset, outlineColor, color } =
          getComputedStyle(el)
        return {
          line: [outlineStyle, outlineWidth, outlineOffset].join(' '),
          full: outlineColor === color,
        }
      })
    const line = 'solid 2px -3px'
    expect((await ring(0)).line).not.toContain('solid')
    await page.raw.focus(cell(0))
    await page.raw.keyboard.press('Shift+ArrowRight')
    expect(await state(page)).toMatchObject({ current: 'p1', focused: '1', count: 2 })
    expect(await ring(1)).toEqual({ line, full: true })
    expect(await ring(0)).toEqual({ line, full: false })
  })

  test('a picture that fails is asked once more, then shows a quiet glyph', async () => {
    const page = await open('?broken')
    await page.raw.waitForSelector(`${cell(0)} [data-failed]`)
    expect(await page.count(`${cell(0)} img`)).toBe(0)
    expect(await page.count(`${cell(1)} img`)).toBe(1)
  })

  test('columns fill the width without headings, and windowed={false} mounts every photo', async () => {
    const columns = await open('?columns')
    const widths = await columns.raw.evaluate(() => [
      ...new Set(
        [...document.querySelectorAll('[data-picture]')].map((el) =>
          Math.round(el.getBoundingClientRect().width),
        ),
      ),
    ])
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(2)
    expect(await columns.count('[data-section]')).toBe(0)
    const small = await open('?small')
    expect(await small.count(`${GRID} img`)).toBe(40)
  })
})
