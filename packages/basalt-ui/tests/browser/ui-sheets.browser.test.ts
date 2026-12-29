/**
 * The list overlays on a phone (Issue 3207): a Select opens as a bottom sheet on a compact viewport
 * with a coarse pointer and as the anchored popup everywhere else, `present` forces either, the
 * rows are selectable by touch, focus returns to the trigger, axe passes with the sheet open, and a
 * Select inside a Sheet opens a nested sheet that closes first.
 */
import { describe, expect, test } from 'vitest'
// @ts-expect-error Vite's `?raw` import has no declaration under the package's tsconfig.
import axeSource from '../../../../node_modules/axe-core/axe.min.js?raw'
import { axeViolations } from './axe'
import { DESKTOP_1440, PHONE } from './shared'
import type { Viewport } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { heightSpread, onlyRises, onlySinks, recordFrames } from '../layout/sheet-frames'

async function open(viewport: Viewport, pointer: 'fine' | 'coarse'): Promise<LayoutPage> {
  const page = await openStory('ui-sheets', viewport, 'reduce', pointer)
  await page.raw.waitForSelector('[data-name="select-trigger"]')
  await page.settle()
  return page
}

const IN = (id: string, selector: string): string => `[data-testid="${id}"] ${selector}`
const TRIGGER = (id: string): string => IN(id, '[data-name="select-trigger"]')
const CONTENT = '[data-slot="select-content"]'
const SHEET = '[data-name="sheet-content"]'

const focusSlot = (page: LayoutPage): Promise<string> =>
  page.raw.evaluate(() => (document.activeElement as HTMLElement | null)?.textContent ?? '')

const count = (page: LayoutPage, selector: string): Promise<number> =>
  page.raw.evaluate((sel) => document.querySelectorAll(sel).length, selector)

const BASE_UI_FOCUS_MACHINERY = ['[data-base-ui-focus-guard]', '[data-base-ui-inert]']
const openViolations = async (page: LayoutPage): Promise<string[]> => {
  // UI SDK fades a sheet in, under reduced motion too: colors are read once it has arrived.
  await page.raw.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)))
  return (
    await axeViolations(page, axeSource, {
      context: { exclude: BASE_UI_FOCUS_MACHINERY.map((selector) => [selector]) },
    })
  ).map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html).join(' | ')}`)
}

/** The sheet's box once its top has stopped moving: a snapped sheet springs to half after the open, and `settle` (two frames) reads it mid-spring. */
const restedSheet = (page: LayoutPage) =>
  page.raw.evaluate(
    (sel) =>
      new Promise<{ top: number; bottom: number; vh: number }>((resolve) => {
        let last = -1
        let still = 0
        let frames = 0
        const tick = () => {
          const r = document.querySelector(sel)!.getBoundingClientRect()
          still = r.top === last ? still + 1 : 0
          last = r.top
          frames++
          // at rest: the top holds ten frames inside the half band the test asserts; the frame cap ends a sheet that never gets there, and the assertions then fail
          const atHalf = r.top > innerHeight * 0.4 && r.top < innerHeight * 0.6
          if ((still >= 10 && atHalf) || frames > 600)
            resolve({ top: r.top, bottom: r.bottom, vh: innerHeight })
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
    '[data-name="sheet-content"]',
  )

describe('list overlays on a phone', () => {
  describe('390 coarse: one motion, one height', () => {
    const MENU_TRIGGER = '[data-testid="us-menu"] button'

    /** Open and close once with the transition playing; the first open is the one that used to pop in. */
    async function openClose(
      trigger: string,
      ready: string,
    ): Promise<{
      opening: Awaited<ReturnType<typeof recordFrames>>
      closing: Awaited<ReturnType<typeof recordFrames>>
    }> {
      const page = await openStory('ui-sheets', PHONE, 'no-preference', 'coarse')
      await page.raw.waitForSelector('[data-name="select-trigger"]')
      await page.settle()
      const opening = await recordFrames(page, SHEET, async () => {
        await page.raw.tap(trigger)
        await page.raw.waitForSelector(`${SHEET} ${ready}`)
      })
      const closing = await recordFrames(page, SHEET, async () => {
        await page.raw.keyboard.press('Escape')
      })
      return { opening, closing }
    }

    for (const [name, trigger, ready] of [
      ['a 4-option Select', TRIGGER('us-select'), '[role="option"]'],
      ['a Menu', MENU_TRIGGER, '[role="menuitem"]'],
    ] as const) {
      test(`${name} slides in from the bottom at its content's height and leaves at the same height`, async () => {
        const { opening, closing } = await openClose(trigger, ready)
        // It was seen mid-motion: first below its rest, then rising to it with no backtrack.
        const rest = opening.at(-1)!.top
        expect(opening[0]!.top).toBeGreaterThan(rest + 20)
        expect(onlyRises(opening)).toBe(true)
        // One height from the first frame to the last: no second resize after it mounted.
        expect(heightSpread(opening)).toBeLessThan(0.5)
        // And on the way out: the list unmounts under it, the sheet keeps its height and sinks.
        expect(onlySinks(closing)).toBe(true)
        expect(heightSpread(closing)).toBeLessThan(0.5)
        expect(closing[0]!.height).toBeCloseTo(opening.at(-1)!.height, 0)
      })
    }
  })

  describe('390 coarse: a sheet', () => {
    test('a Select opens as a bottom sheet holding the list', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap(TRIGGER('us-select'))
      await page.raw.waitForSelector(`${SHEET} ${CONTENT}`)
      await page.settle()
      const geo = await page.raw.evaluate(
        ([sheetSel, listSel]) => {
          const sheet = document.querySelector<HTMLElement>(sheetSel!)!.getBoundingClientRect()
          const list = document.querySelector<HTMLElement>(listSel!)!.getBoundingClientRect()
          return {
            sheetBottom: sheet.bottom,
            sheetLeft: sheet.left,
            sheetRight: sheet.right,
            vh: innerHeight,
            listH: list.height,
            options: document.querySelectorAll('[role="option"]').length,
            rowH: document.querySelector<HTMLElement>('[role="option"]')!.getBoundingClientRect()
              .height,
            popups: document.querySelectorAll('[data-slot="select-content"]').length,
          }
        },
        [SHEET, CONTENT],
      )
      expect(geo.sheetBottom).toBeCloseTo(geo.vh, 0)
      expect(geo.sheetLeft).toBe(0)
      expect(geo.sheetRight).toBe(page.viewport.width)
      expect(geo.options).toBe(4)
      expect(geo.rowH).toBeGreaterThanOrEqual(44)
      expect(geo.listH).toBeGreaterThan(100)
    })

    test('a row is selectable by touch, the sheet closes and focus returns to the trigger', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap(TRIGGER('us-select'))
      await page.raw.waitForSelector(`${SHEET} [role="option"]`)
      await page.settle()
      await page.raw.tap('[role="option"]:has-text("Gamma")')
      await page.settle()
      await page.raw.waitForSelector(SHEET, { state: 'detached' })
      expect(await page.raw.locator(TRIGGER('us-select')).innerText()).toContain('Gamma')
      const focused = await page.raw.evaluate(
        () => (document.activeElement as HTMLElement | null)?.getAttribute('data-slot') ?? '',
      )
      expect(focused).toBe('select-trigger')
    })

    test('the parts form and the searchable form open as sheets too', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap(TRIGGER('us-parts'))
      await page.raw.waitForSelector(`${SHEET} [role="option"]`)
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector(SHEET, { state: 'detached' })
      await page.raw.tap(TRIGGER('us-search'))
      await page.settle()
      await page.raw.waitForSelector(`${SHEET} [data-name="select-search"]`)
      await page.settle()
      await page.raw.fill('[data-name="select-search"]', 'Option 07')
      await page.settle()
      expect(await count(page, `${SHEET} [role="option"]`)).toBe(1)
      await page.raw.tap('[role="option"]')
      await page.raw.waitForSelector(SHEET, { state: 'detached' })
      expect(await page.raw.locator(TRIGGER('us-search')).innerText()).toContain('Option 07')
      expect(
        await page.raw.evaluate(
          (sel) => document.activeElement === document.querySelector(sel),
          TRIGGER('us-search'),
        ),
      ).toBe(true)
    })

    test('present="popup" keeps the anchored popup on a phone', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap(TRIGGER('us-forced'))
      await page.raw.waitForSelector(CONTENT)
      expect(await count(page, SHEET)).toBe(0)
    })

    test('axe passes with the sheet open', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap(TRIGGER('us-select'))
      await page.raw.waitForSelector(`${SHEET} [role="option"]`)
      await page.settle()
      expect(await openViolations(page)).toEqual([])
    })

    test('a Select inside a Sheet opens a nested sheet and the two close in order', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap('[data-testid="us-nested"] button')
      await page.raw.waitForSelector(SHEET)
      await page.settle()
      await page.raw.tap(`${SHEET} [data-name="select-trigger"]`)
      await page.raw.waitForSelector(`${SHEET} ${CONTENT}`)
      await page.settle()
      expect(await count(page, SHEET)).toBe(2)
      await page.raw.keyboard.press('Escape')
      await page.settle()
      await page.raw.waitForFunction((sel) => document.querySelectorAll(sel).length === 1, SHEET)
      expect(await count(page, CONTENT)).toBe(0)
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector(SHEET, { state: 'detached' })
    })
  })

  describe('a confirm from a sheet', () => {
    const QUESTION = '[data-slot="alert-dialog-content"]'

    async function dirty(
      viewport: Viewport,
      pointer: 'fine' | 'coarse',
      box: string,
    ): Promise<LayoutPage> {
      const page = await open(viewport, pointer)
      await page.raw.click(`[data-testid="${box}"] button`)
      await page.raw.waitForSelector(`${SHEET} input`)
      await page.settle()
      await page.raw.fill(`${SHEET} input`, 'Hex bolt M8')
      await page.settle()
      return page
    }

    for (const [name, viewport, pointer, box] of [
      ['390 coarse', PHONE, 'coarse', 'us-guard'],
      ['1440 fine', DESKTOP_1440, 'fine', 'us-guard'],
      ['390 coarse, modeless', PHONE, 'coarse', 'us-guard-modeless'],
      ['1440 fine, modeless', DESKTOP_1440, 'fine', 'us-guard-modeless'],
    ] as const) {
      test(`${name}: the question is seen and answered by pointer and by key`, async () => {
        const page = await dirty(viewport, pointer, box)
        await page.raw.keyboard.press('Escape')
        await page.raw.waitForSelector(QUESTION)
        await page.settle()
        // on top: the centre of the question is the question, not the sheet or its scrim
        const covered = await page.raw.evaluate((sel) => {
          const box = document.querySelector(sel)!.getBoundingClientRect()
          const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
          return hit?.closest(sel) === null
        }, QUESTION)
        expect(covered).toBe(false)

        await page.raw.click(`${QUESTION} button:has-text("Keep editing")`)
        await page.raw.waitForSelector(QUESTION, { state: 'detached' })
        expect(await page.raw.inputValue(`${SHEET} input`)).toBe('Hex bolt M8')

        await page.raw.click(`${SHEET} [data-panel="close"]`)
        await page.raw.waitForSelector(QUESTION)
        await page.settle()
        await page.raw.locator(`${QUESTION} button:has-text("Discard")`).focus()
        await page.raw.keyboard.press('Enter')
        await page.raw.waitForSelector(SHEET, { state: 'detached' })
        expect(await count(page, QUESTION)).toBe(0)
      })
    }
  })

  describe('390 coarse: a drag in a question over a sheet', () => {
    test('leaves the sheet where it stands', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap('[data-testid="us-guard"] button')
      await page.raw.waitForSelector(`${SHEET} input`)
      await page.settle()
      await page.raw.fill(`${SHEET} input`, 'Hex bolt M8')
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector('[data-slot="alert-dialog-content"]')
      await page.settle()
      const title = await page.raw.locator('[data-slot="alert-dialog-content"]').boundingBox()
      // a finger, as the document's own touch events: held down while the sheet is measured
      const moved = await page.raw.evaluate(
        async ([x, y, sel]) => {
          const target = document.elementFromPoint(x as number, y as number)!
          const fire = (type: string, at: number): void => {
            const touch = new Touch({ identifier: 1, target, clientX: x as number, clientY: at })
            const touches = type === 'touchend' ? [] : [touch]
            const init = { bubbles: true, cancelable: true, touches, changedTouches: [touch] }
            target.dispatchEvent(new TouchEvent(type, init))
          }
          const frame = () => new Promise((done) => requestAnimationFrame(done))
          const top = () => document.querySelector(sel as string)!.getBoundingClientRect().top
          const before = top()
          fire('touchstart', y as number)
          for (let i = 1; i <= 8; i++) {
            fire('touchmove', (y as number) + i * 40)
            await frame()
          }
          await frame()
          const during = top()
          fire('touchend', (y as number) + 320)
          return during - before
        },
        [title!.x + 12, title!.y + 8, SHEET] as const,
      )
      const control = await page.raw.evaluate(async (sel) => {
        document.querySelector<HTMLElement>('[data-slot="alert-dialog-content"] button')!.click()
        await new Promise((done) => setTimeout(done, 400))
        const target = document.querySelector(sel + ' [data-slot="drawer-title"]')!
        const r = target.getBoundingClientRect()
        const fire = (type: string, at: number): void => {
          const touch = new Touch({ identifier: 1, target, clientX: r.x + 4, clientY: at })
          const touches = type === 'touchend' ? [] : [touch]
          target.dispatchEvent(
            new TouchEvent(type, {
              bubbles: true,
              cancelable: true,
              touches,
              changedTouches: [touch],
            }),
          )
        }
        const frame = () => new Promise((done) => requestAnimationFrame(done))
        const top = () => document.querySelector(sel)!.getBoundingClientRect().top
        const before = top()
        fire('touchstart', r.y + 4)
        for (let i = 1; i <= 8; i++) {
          fire('touchmove', r.y + 4 + i * 40)
          await frame()
        }
        await frame()
        const during = top()
        fire('touchend', r.y + 324)
        return during - before
      }, SHEET)
      expect(moved).toBeCloseTo(0, 0)
      // the same finger on the sheet's own title does move it, so the gesture is a real one
      expect(control).toBeGreaterThan(100)
      await page.settle()
      expect(await count(page, SHEET)).toBe(1)
    })
  })

  describe('390 coarse: focus', () => {
    test('a sheet with a field opens with the focus on itself, the keyboard down', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap('[data-testid="us-guard"] button')
      await page.raw.waitForSelector(`${SHEET} input`)
      await page.settle()
      await page.raw.evaluate(() =>
        Promise.allSettled(document.getAnimations().map((a) => a.finished)),
      )
      const focused = await page.raw.evaluate(
        () => document.activeElement?.getAttribute('data-name') ?? document.activeElement?.tagName,
      )
      expect(focused).toBe('sheet-content')
    })
  })

  describe('390 coarse: every list fills its sheet', () => {
    const BUTTON = (id: string): string => `[data-testid="${id}"] button`
    for (const [name, trigger, list] of [
      ['a Select', TRIGGER('us-select'), CONTENT],
      ['a parts Select', TRIGGER('us-parts'), CONTENT],
      ['a searchable Select', TRIGGER('us-search'), '[data-slot="combobox-content"]'],
      ['a Menu', BUTTON('us-menu'), '[data-slot="menu-content"]'],
      [
        'a Combobox',
        '[data-testid="us-combo"] [role="combobox"]',
        '[data-slot="combobox-content"]',
      ],
      ['a button Combobox', BUTTON('us-combo-button'), '[data-slot="combobox-content"]'],
      ['a tall Popover', BUTTON('us-popover-tall'), '[data-slot="popover-content"]'],
      ['a DatePicker', BUTTON('us-date'), '[data-slot="popover-content"]'],
    ] as const) {
      test(`${name} is as wide as its sheet and paints no surface of its own`, async () => {
        const page = await open(PHONE, 'coarse')
        await page.raw.tap(trigger)
        await page.raw.waitForSelector(`${SHEET} ${list}`)
        await page.settle()
        const geo = await page.raw.evaluate(
          ([sheetSel, listSel]) => {
            const sheet = document.querySelector<HTMLElement>(sheetSel!)!
            const el = sheet.querySelector<HTMLElement>(listSel!)!
            const outer = sheet.getBoundingClientRect()
            const inner = el.getBoundingClientRect()
            return {
              sheet: [outer.left, outer.right],
              list: [inner.left, inner.right],
              listBg: getComputedStyle(el).backgroundColor,
              sheetBg: getComputedStyle(sheet).backgroundColor,
              color: getComputedStyle(el).color,
              ink: getComputedStyle(document.querySelector('main')!).color,
            }
          },
          [SHEET, list],
        )
        expect(geo.list[0]).toBeCloseTo(geo.sheet[0]!, 0)
        expect(geo.list[1]).toBeCloseTo(geo.sheet[1]!, 0)
        expect(['rgba(0, 0, 0, 0)', geo.sheetBg]).toContain(geo.listBg)
        expect(geo.color).toBe(geo.ink)
      })
    }
  })

  describe('390 coarse: Menu, Combobox, Popover, DatePicker', () => {
    const MENU_TRIGGER = '[data-testid="us-menu"] button'

    test('a Menu opens as an action sheet: 44 px rows, the destructive row last, focus returns', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap(MENU_TRIGGER)
      await page.raw.waitForSelector(`${SHEET} [role="menuitem"]`)
      await page.settle()
      const rows = await page.raw.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement>(
            '[data-name="sheet-content"] [role="menuitem"]',
          ),
        ].map((el) => ({ text: el.textContent ?? '', h: el.getBoundingClientRect().height })),
      )
      expect(rows.map((r) => r.text)).toEqual(['Rename', 'Move to', 'Delete'])
      for (const row of rows) expect(row.h, row.text).toBeGreaterThanOrEqual(44)
      await page.raw.tap(`${SHEET} [role="menuitem"]:has-text("Rename")`)
      await page.raw.waitForSelector(SHEET, { state: 'detached' })
      expect(await focusSlot(page)).toBe('Actions')
    })

    test('a submenu is a second sheet and closes before its parent', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap(MENU_TRIGGER)
      await page.raw.waitForSelector(`${SHEET} [role="menuitem"]`)
      await page.settle()
      await page.raw.tap(`${SHEET} [role="menuitem"]:has-text("Move to")`)
      await page.raw.waitForFunction((sel) => document.querySelectorAll(sel).length === 2, SHEET)
      await page.raw.tap('[role="menuitem"]:has-text("Archive")')
      await page.raw.waitForSelector(SHEET, { state: 'detached' })
    })

    test('a sheet menu opened by keyboard hands each sheet the focus', async () => {
      const page = await open(PHONE, 'coarse')
      const focusIn = (role: string): Promise<unknown> =>
        page.raw.waitForFunction(
          (wanted) => document.activeElement?.closest(`[role="${wanted}"]`) !== null,
          role,
        )
      await page.raw.focus(MENU_TRIGGER)
      await page.raw.keyboard.press('Enter')
      await focusIn('menu')
      await page.raw.keyboard.press('ArrowDown')
      await page.raw.waitForFunction(() => document.activeElement?.textContent === 'Move to')
      await page.raw.keyboard.press('ArrowRight')
      await page.raw.waitForFunction((sel) => document.querySelectorAll(sel).length === 2, SHEET)
      await page.raw.waitForFunction(
        (sel) =>
          [...document.querySelectorAll(sel)][1]
            ?.querySelector('[role="menu"]')
            ?.contains(document.activeElement) === true,
        SHEET,
      )
    })

    test('axe passes with the action sheet open', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap(MENU_TRIGGER)
      await page.raw.waitForSelector(`${SHEET} [role="menuitem"]`)
      await page.settle()
      expect(await openViolations(page)).toEqual([])
    })

    test('a Combobox opens a sheet with the search field on top; a row is chosen by touch', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap('[data-testid="us-combo"] [data-box="combobox"]')
      await page.raw.waitForSelector(`${SHEET} [data-name="select-search"]`)
      await page.settle()
      const top = await page.raw.evaluate(() => {
        const s = document.querySelector('[data-name="select-search"]')!.getBoundingClientRect()
        const o = document.querySelector('[role="option"]')!.getBoundingClientRect()
        return { searchTop: s.top, optionTop: o.top }
      })
      expect(top.searchTop).toBeLessThan(top.optionTop)
      // the sheet's search field is the desktop size and the density's height (iOS's focus zoom is stopped in the head)
      const field = await page.raw.evaluate(() => {
        const el = document.querySelector<HTMLElement>('[data-name="select-search"]')!
        return {
          font: Number.parseFloat(getComputedStyle(el).fontSize),
          height: el.getBoundingClientRect().height,
        }
      })
      expect(field.font).toBeLessThan(16)
      expect(field.height).toBeLessThan(40)
      await page.raw.fill('[data-name="select-search"]', 'Option 12')
      await page.settle()
      expect(await count(page, `${SHEET} [role="option"]`)).toBe(1)
      await page.raw.tap(`${SHEET} [role="option"]`)
      await page.raw.waitForSelector(SHEET, { state: 'detached' })
      expect(
        await page.raw.locator('[data-testid="us-combo"] [data-box="combobox"]').innerText(),
      ).toContain('Option 12')
      expect(
        await page.raw.evaluate(
          () =>
            document.activeElement?.getAttribute('data-box') ??
            document.activeElement?.outerHTML.slice(0, 200),
        ),
      ).toBe('combobox')
    })

    for (const [name, trigger] of [
      ['field', '[data-testid="us-combo"] [data-box="combobox"]'],
      ['button', '[data-testid="us-combo-button"] [data-slot="combobox-trigger"]'],
    ] as const) {
      test(`a long list in the ${name} form's sheet scrolls by touch to its last row`, async () => {
        const page = await open(PHONE, 'coarse')
        await page.raw.tap(trigger)
        await page.raw.waitForSelector(`${SHEET} [role="option"]`)
        await page.settle()
        // one gesture travels at most about a screen, and how far differs by host, so the finger
        // drags until the list stops moving
        const scrolled = (): Promise<number> =>
          page.raw.evaluate(() =>
            Math.max(
              ...[...document.querySelectorAll('[data-name="sheet-content"] *')].map(
                (el) => el.scrollTop,
              ),
            ),
          )
        const drags: number[] = []
        for (let drag = 0; drag < 20; drag++) {
          await page.raw.swipeUp(`${SHEET} [data-slot="combobox-content"]`, 300)
          await page.settle()
          drags.push(await scrolled())
          if (drags.length > 2 && drags.at(-1) === drags.at(-3)) break
        }
        const seen = await page.raw.evaluate(() => {
          const sheet = document
            .querySelector('[data-name="sheet-content"]')!
            .getBoundingClientRect()
          const inside = (el: Element): boolean => {
            const box = el.getBoundingClientRect()
            return box.top >= sheet.top && box.bottom <= sheet.bottom + 0.5
          }
          const footer = document.querySelector('[data-slot="combobox-footer"]')
          return {
            last: inside([...document.querySelectorAll('[role="option"]')].at(-1)!),
            footer: footer === null ? null : inside(footer),
          }
        })
        expect({ ...seen, drags: seen.last ? [] : drags }).toEqual({
          last: true,
          footer: name === 'button' ? true : null,
          drags: [],
        })
      })
    }

    test('axe passes with the combobox sheet open', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap('[data-testid="us-combo"] [data-box="combobox"]')
      await page.raw.waitForSelector(`${SHEET} [role="option"]`)
      await page.settle()
      expect(await openViolations(page)).toEqual([])
    })

    test('a Popover that fits stays anchored; one that does not becomes a sheet', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap('[data-testid="us-popover-short"] button')
      await page.raw.waitForSelector('[data-slot="popover-content"]')
      await page.settle()
      expect(await count(page, SHEET)).toBe(0)
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector('[data-slot="popover-content"]', { state: 'detached' })
      await page.raw.tap('[data-testid="us-popover-tall"] button')
      await page.raw.waitForSelector(`${SHEET} [data-slot="popover-content"]`)
      await page.settle()
      expect(await count(page, SHEET)).toBe(1)
      expect(await openViolations(page)).toEqual([])
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector(SHEET, { state: 'detached' })
      expect(await focusSlot(page)).toBe('Tall')
    })

    test('a DatePicker opens a calendar sheet with Done; Done closes and focus returns', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap('[data-testid="us-date"] button')
      await page.raw.waitForSelector(`${SHEET} [role="grid"]`)
      await page.settle()
      const geo = await page.raw.evaluate(() => {
        const cell = document.querySelector<HTMLElement>(
          '[data-name="sheet-content"] [role="gridcell"] button',
        )!
        const grid = document
          .querySelector<HTMLElement>('[data-name="sheet-content"] [role="grid"]')!
          .getBoundingClientRect()
        return { cell: cell.getBoundingClientRect().height, gridRight: grid.right }
      })
      expect(geo.cell).toBeGreaterThanOrEqual(44)
      expect(geo.gridRight).toBeLessThanOrEqual(page.viewport.width)
      expect(await openViolations(page)).toEqual([])
      await page.raw.tap(`${SHEET} button:has-text("Done")`)
      await page.raw.waitForSelector(SHEET, { state: 'detached' })
      expect(await page.raw.evaluate(() => document.activeElement?.getAttribute('data-slot'))).toBe(
        'date-picker',
      )
    })
  })

  describe('390 coarse: Dialog and Dock', () => {
    test('a Dialog that holds a form is a full-height sheet; a confirm stays centred', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap('[data-testid="us-dialog-confirm"] button')
      await page.raw.waitForSelector('[data-slot="dialog-content"]')
      await page.settle()
      const confirm = await page.raw.evaluate(() => {
        const r = document.querySelector('[data-slot="dialog-content"]')!.getBoundingClientRect()
        return { left: r.left, bottom: r.bottom, vh: innerHeight }
      })
      expect(confirm.left).toBeGreaterThan(0)
      expect(confirm.bottom).toBeLessThan(confirm.vh)
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector('[data-slot="dialog-content"]', { state: 'detached' })
      await page.raw.tap('[data-testid="us-dialog-form"] button')
      await page.raw.waitForSelector('[data-slot="dialog-content"]')
      await page.settle()
      const form = await page.raw.evaluate(() => {
        const el = document.querySelector('[data-slot="dialog-content"]')!
        const r = el.getBoundingClientRect()
        return {
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          vh: innerHeight,
          present: el.getAttribute('data-present'),
        }
      })
      expect(form.present).toBe('sheet')
      expect(form.left).toBe(0)
      expect(form.right).toBe(page.viewport.width)
      expect(form.bottom).toBeCloseTo(form.vh, 0)
      expect(form.top).toBeLessThan(form.vh * 0.1)
      expect(await openViolations(page)).toEqual([])
    })

    test('a Dock with a short record opens at its content height, one with a tall record rests at half', async () => {
      const page = await open(PHONE, 'coarse')
      await page.raw.tap('[data-testid="us-dock"] button')
      await page.raw.waitForSelector(SHEET)
      await page.settle()
      const short = await page.raw.evaluate(() => {
        const r = document.querySelector('[data-name="sheet-content"]')!.getBoundingClientRect()
        return { top: r.top, bottom: r.bottom, vh: innerHeight }
      })
      // the content fits the first snap, so it has no snap points: it hugs and its foot is the viewport's
      expect(short.top).toBeGreaterThan(short.vh * 0.6)
      expect(short.bottom).toBeCloseTo(short.vh, 0)
      expect(await openViolations(page)).toEqual([])
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector(SHEET, { state: 'detached' })
      expect(await focusSlot(page)).toBe('Open dock')

      await page.raw.tap('[data-testid="us-dock-tall"] button')
      await page.raw.waitForSelector(SHEET)
      const tall = await restedSheet(page)
      expect(tall.top).toBeGreaterThan(tall.vh * 0.4)
      expect(tall.top).toBeLessThan(tall.vh * 0.6)
      // a snapped sheet is 90dvh tall and rests with its top at half, so its foot is past the viewport
      expect(tall.bottom).toBeGreaterThan(tall.vh)
      expect(await openViolations(page)).toEqual([])
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector(SHEET, { state: 'detached' })
      expect(await focusSlot(page)).toBe('Open tall dock')
    })
  })

  describe('1440 fine: the anchored popup', () => {
    test('a Menu with no `align` is centred on its trigger', async () => {
      const page = await open(DESKTOP_1440, 'fine')
      const trigger = '[data-testid="us-menu"] button'
      await page.raw.click(trigger)
      await page.raw.waitForSelector('[data-slot="menu-content"]')
      await page.settle()
      const { placed, wanted } = await page.raw.evaluate((sel) => {
        const trigger = document.querySelector(sel)!.getBoundingClientRect()
        const menu = document.querySelector('[data-slot="menu-content"]')!.getBoundingClientRect()
        const centred = trigger.left + trigger.width / 2 - menu.width / 2
        // the collision padding keeps it 8px inside the window
        return {
          placed: menu.left,
          wanted: Math.min(Math.max(centred, 8), window.innerWidth - 8 - menu.width),
        }
      }, trigger)
      expect(Math.abs(placed - wanted)).toBeLessThan(1)
    })

    test('a Select opens the popup, no sheet', async () => {
      const page = await open(DESKTOP_1440, 'fine')
      await page.raw.click(TRIGGER('us-select'))
      await page.raw.waitForSelector(CONTENT)
      expect(await count(page, SHEET)).toBe(0)
    })

    test('a Select inside a right Sheet is a popup on a desktop', async () => {
      const page = await open(DESKTOP_1440, 'fine')
      await page.raw.click('[data-testid="us-nested"] button')
      await page.raw.waitForSelector(SHEET)
      await page.raw.click(`${SHEET} [data-name="select-trigger"]`)
      // a UI SDK popup renders in place, so it is inside the sheet's own DOM
      await page.raw.waitForSelector(`${SHEET} ${CONTENT}`)
      expect(await count(page, SHEET)).toBe(1)
      // Escape closes the popup alone, not the sheet around it
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector(`${SHEET} ${CONTENT}`, { state: 'hidden' })
      await page.settle()
      expect(await count(page, SHEET)).toBe(1)
    })

    test('present="sheet" forces a sheet on a desktop', async () => {
      const page = await open(DESKTOP_1440, 'fine')
      await page.raw.click('[data-testid="us-sheet-menu"] button')
      await page.raw.waitForSelector(`${SHEET} [role="menuitem"]`)
      expect(await count(page, SHEET)).toBe(1)
    })

    test('a Dialog form is centred and a Dock is the side panel', async () => {
      const page = await open(DESKTOP_1440, 'fine')
      await page.raw.click('[data-testid="us-dialog-form"] button')
      await page.raw.waitForSelector('[data-slot="dialog-content"]')
      await page.settle()
      const left = await page.raw.evaluate(
        () => document.querySelector('[data-slot="dialog-content"]')!.getBoundingClientRect().left,
      )
      expect(left).toBeGreaterThan(100)
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector('[data-slot="dialog-content"]', { state: 'detached' })
      await page.raw.click('[data-testid="us-dock"] button')
      await page.raw.waitForSelector('[data-slot="dock"]')
      expect(await count(page, SHEET)).toBe(0)
    })

    test('Menu, Combobox and DatePicker open their anchored popups', async () => {
      const page = await open(DESKTOP_1440, 'fine')
      await page.raw.click('[data-testid="us-menu"] button')
      await page.raw.waitForSelector('[data-slot="menu-content"]')
      expect(await count(page, SHEET)).toBe(0)
      await page.raw.keyboard.press('Escape')
      await page.raw.click('[data-testid="us-combo"] input')
      await page.raw.waitForSelector('[data-slot="combobox-content"]')
      expect(await count(page, SHEET)).toBe(0)
      await page.raw.keyboard.press('Escape')
      await page.raw.click('[data-testid="us-date"] button')
      await page.raw.waitForSelector('[data-slot="popover-content"]')
      expect(await count(page, SHEET)).toBe(0)
    })
  })
})
