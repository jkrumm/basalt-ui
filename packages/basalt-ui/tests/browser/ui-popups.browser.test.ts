/**
 * P4b (docs/v3/concepts/primitives-distribution.md section 4, rows 15 to 17): the `Popover`,
 * `Tooltip` and `Menu` primitives in real Chrome at 1440, 768, 390 and 320. Asserted here because
 * happy-dom has no geometry, no stacking and no real focus: each popup opens inside the viewport,
 * axe finds nothing serious or critical with it open, Escape closes it and gives focus back, a
 * closed popup is no longer hit-testable (the page answers at its former rect), a trigger-less menu
 * on a virtual anchor opens at the point, focuses its first item and returns focus on close, a
 * tooltip opens on keyboard focus (the touch-equivalent), and Escape closes only the top overlay
 * when a popover sits in a dialog.
 */
import { describe, expect, test } from 'vitest'
// @ts-expect-error Vite's `?raw` import has no declaration under the package's tsconfig.
import axeSource from '../../../../node_modules/axe-core/axe.min.js?raw'
import { axeViolations } from './axe'
import { DESKTOP_1440, PHONE, PHONE_SMALL, TABLET_768 } from './shared'
import type { Viewport } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'

const VIEWPORTS: Viewport[] = [DESKTOP_1440, TABLET_768, PHONE, PHONE_SMALL]

type Popup = { name: string; trigger: string; popup: string }
const POPUPS: Popup[] = [
  {
    name: 'popover',
    trigger: 'up-open-popover',
    popup: '[data-slot="popover-content"]',
  },
  {
    name: 'menu',
    trigger: 'up-open-menu',
    popup: '[data-slot="menu-content"]',
  },
  { name: 'tooltip', trigger: 'up-tip', popup: '[data-slot="tooltip-content"]' },
]

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory('ui-popups', viewport, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="up-open-popover"]')
  await page.settle()
  return page
}

const byId = (id: string): string => `[data-testid="${id}"]`

/** Opens a popup the way a person does: a click, or keyboard focus for the tooltip. */
async function show(page: LayoutPage, popup: Popup): Promise<void> {
  if (popup.name === 'tooltip') {
    // UI SDK opens on focus a key brought, not on focus from code
    await page.raw.focus(byId(popup.trigger))
    await page.raw.keyboard.press('Shift+Tab')
    await page.raw.keyboard.press('Tab')
  } else await page.raw.click(byId(popup.trigger))
  await page.raw.waitForSelector(popup.popup)
  await page.settle()
}

async function hide(page: LayoutPage, popup: Popup): Promise<void> {
  await page.raw.keyboard.press('Escape')
  await page.raw.waitForSelector(popup.popup, { state: 'detached' })
  await page.settle()
}

type Rect = {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

const rectOf = (page: LayoutPage, selector: string): Promise<Rect> =>
  page.raw.evaluate((sel) => {
    const r = document.querySelector(sel)!.getBoundingClientRect()
    return {
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
    }
  }, selector)

/** The portal nodes axe's `region` rule reports. */
const outsideLandmarks = (page: LayoutPage): Promise<string[]> =>
  axeViolations(page, axeSource, {
    options: { runOnly: { type: 'rule', values: ['region'] } },
    impacts: 'all',
  }).then((violations) =>
    violations
      .flatMap((v) => v.nodes.map((n) => n.html))
      .filter((html) => html.includes('data-base-ui-portal')),
  )

/** The two rules an open list popup can break. */
const openViolations = (page: LayoutPage): Promise<string[]> =>
  axeViolations(page, axeSource, {
    options: { runOnly: { type: 'rule', values: ['aria-hidden-focus', 'aria-dialog-name'] } },
    impacts: 'all',
  }).then((violations) =>
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`),
  )

const activeTestId = (page: LayoutPage): Promise<string | null> =>
  page.raw.evaluate(() => {
    const el = document.activeElement
    return el?.getAttribute('data-testid') ?? el?.getAttribute('data-slot') ?? null
  })

const slotAt = (page: LayoutPage, x: number, y: number): Promise<string | null> =>
  page.raw.evaluate(
    ({ x, y }) =>
      document
        .elementFromPoint(x, y)
        ?.closest('[data-slot^="popover"],[data-slot^="menu"],[data-slot="tooltip-content"]')
        ?.getAttribute('data-slot') ?? null,
    { x, y },
  )

/** The list popups: the open gesture, and whether Base UI makes the popup a dialog (`region` exempts those). */
const LISTS = [
  { name: 'select', trigger: '[data-testid="up-select"] [role="combobox"]' },
  { name: 'searchable select', trigger: '[data-testid="up-search-select"] [role="combobox"]' },
  { name: 'button combobox', trigger: '[data-testid="up-button-combobox"] [role="combobox"]' },
  { name: 'combobox', trigger: '[data-testid="up-combobox"] input' },
  { name: 'autocomplete', trigger: '[data-testid="up-autocomplete"] input', key: 'ArrowDown' },
  { name: 'model picker', trigger: '[data-testid="up-model"] button' },
]

describe('list popups', () => {
  for (const list of LISTS) {
    test(`${list.name}: axe reports no content outside a landmark while it is open`, async () => {
      const page = await open(DESKTOP_1440)
      await page.raw.click(list.trigger)
      if (list.key !== undefined) await page.raw.keyboard.press(list.key)
      await page.raw.waitForSelector('[role="option"]')
      await page.settle()
      expect(await outsideLandmarks(page)).toEqual([])
    })

    test(`${list.name}: axe reports no hidden focus and no unnamed dialog while it is open`, async () => {
      const page = await open(DESKTOP_1440)
      await page.raw.click(list.trigger)
      if (list.key !== undefined) await page.raw.keyboard.press(list.key)
      await page.raw.waitForSelector('[role="option"]')
      await page.settle()
      expect(await openViolations(page)).toEqual([])
    })
  }
})

/** A list whose search field sits in its popup: the field goes with the list, so the button takes focus. */
describe('a list with its search field inside', () => {
  for (const list of LISTS.filter(({ name }) => /searchable|button|model/.test(name))) {
    for (const key of ['Escape', 'Enter']) {
      test(`${list.name}: ${key} closes it and focus returns to the button`, async () => {
        const page = await open(DESKTOP_1440)
        await page.raw.click(list.trigger)
        await page.raw.waitForSelector('[role="option"]')
        await page.settle()
        await page.raw.keyboard.type('pear')
        await page.settle()
        expect(await page.count('[role="option"]')).toBe(1)
        await page.raw.keyboard.press(key)
        await page.raw.waitForSelector('[role="option"]', { state: 'hidden' })
        await page.settle()
        expect(
          await page.raw.evaluate(
            (sel) => document.activeElement === document.querySelector(sel),
            list.trigger,
          ),
        ).toBe(true)
      })
    }

    test(`${list.name}: a press on another field keeps the focus there`, async () => {
      const page = await open(DESKTOP_1440)
      const other = '[data-testid="up-autocomplete"] input'
      await page.raw.click(list.trigger)
      await page.raw.waitForSelector('[role="option"]')
      await page.settle()
      await page.raw.focus(other)
      await page.raw.keyboard.press('Escape')
      await page.settle()
      expect(
        await page.raw.evaluate(
          (sel) => document.activeElement === document.querySelector(sel),
          other,
        ),
      ).toBe(true)
    })
  }
})

const hidden = (page: LayoutPage, selector: string): Promise<boolean> =>
  page.raw.evaluate(
    (sel) => document.querySelector(sel)!.closest('[aria-hidden="true"]') !== null,
    selector,
  )

describe('list popups over the page', () => {
  test('a combobox in a dialog leaves the page behind the dialog hidden', async () => {
    const page = await open(DESKTOP_1440)
    await page.raw.click(byId('up-open-dialog'))
    await page.raw.click('[data-testid="up-dialog-combobox"] input')
    await page.raw.waitForSelector('[role="option"]')
    await page.settle()
    expect(await hidden(page, byId('up-open-menu'))).toBe(true)
    expect(await hidden(page, byId('up-nested-popover'))).toBe(false)
    expect(await openViolations(page)).toEqual([])
  })

  test('a modal combobox keeps the page hidden, as it asks for', async () => {
    const page = await open(DESKTOP_1440)
    await page.raw.click('[data-testid="up-modal-combobox"] input')
    await page.raw.waitForSelector('[role="option"]')
    await page.settle()
    // UI SDK makes the page inert, which hides it from assistive tech as `aria-hidden` did
    expect(
      await page.raw.evaluate(
        (sel) => document.querySelector(sel)!.closest('[inert], [aria-hidden="true"]') !== null,
        byId('up-open-menu'),
      ),
    ).toBe(true)
  })

  test('a dialog opened over an open combobox still hides the page', async () => {
    const page = await open(DESKTOP_1440)
    await page.raw.click('[data-testid="up-combobox"] input')
    await page.raw.waitForSelector('[role="option"]')
    await page.settle()
    expect(await hidden(page, byId('up-open-menu'))).toBe(false)
    await page.raw.evaluate(
      (sel) => (document.querySelector(sel) as HTMLElement).click(),
      byId('up-open-dialog'),
    )
    await page.raw.waitForSelector('[data-slot="dialog-content"]')
    await page.settle()
    expect(await hidden(page, byId('up-open-menu'))).toBe(true)
  })
})

describe('Popover, Tooltip and Menu', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      for (const popup of POPUPS) {
        describe(popup.name, () => {
          test('opens inside the viewport and the page does not scroll sideways', async () => {
            const page = await open(viewport)
            await show(page, popup)
            const rect = await rectOf(page, popup.popup)
            const { innerHeight, scrollWidth } = await page.raw.evaluate(() => ({
              innerHeight: window.innerHeight,
              scrollWidth: document.documentElement.scrollWidth,
            }))
            expect(rect.left).toBeGreaterThanOrEqual(-0.5)
            expect(rect.right).toBeLessThanOrEqual(page.viewport.width + 0.5)
            expect(rect.top).toBeGreaterThanOrEqual(-0.5)
            expect(rect.bottom).toBeLessThanOrEqual(innerHeight + 0.5)
            expect(scrollWidth).toBeLessThanOrEqual(page.viewport.width)
          })

          test('axe finds nothing serious or critical while it is open', async () => {
            const page = await open(viewport)
            await show(page, popup)
            const violations = await axeViolations(page, axeSource)
            expect(
              violations.map(
                (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html).join(' | ')}`,
              ),
            ).toEqual([])
            // A popup portals to <body>: outside every landmark, `region` reports its portal node.
            expect(await outsideLandmarks(page)).toEqual([])
          })

          test('Escape closes it, focus stays or returns to the trigger, and the former rect hits the page', async () => {
            const page = await open(viewport)
            await show(page, popup)
            const rect = await rectOf(page, popup.popup)
            const point = {
              x: rect.left + rect.width / 2,
              y: rect.top + rect.height / 2,
            }
            await hide(page, popup)
            expect(await slotAt(page, point.x, point.y)).toBeNull()
            expect(await activeTestId(page)).toBe(popup.trigger)
          })
        })
      }

      test('a menu is drawn in the top layer, above the page', async () => {
        const page = await open(viewport)
        await show(page, POPUPS[1]!)
        const top = await page.raw.evaluate(() =>
          document.querySelector('[data-slot="menu-content"]')!.matches(':popover-open'),
        )
        expect(top).toBe(true)
      })

      test('a submenu opens beside its row and Escape closes it before the menu', async () => {
        const page = await open(viewport)
        await show(page, POPUPS[1]!)
        await page.raw.click('[data-name="menu-sub"]')
        await page.raw.waitForFunction(
          () => document.querySelectorAll('[data-slot="menu-content"]').length === 2,
        )
        await page.settle()
        const [parent, sub] = await page.raw.evaluate(() =>
          [...document.querySelectorAll('[data-slot="menu-content"]')].map((el) => {
            const r = el.getBoundingClientRect()
            return {
              left: r.left,
              right: r.right,
              top: r.top,
              bottom: r.bottom,
            }
          }),
        )
        expect(sub!.left).toBeGreaterThanOrEqual(-0.5)
        expect(sub!.right).toBeLessThanOrEqual(page.viewport.width + 0.5)
        expect(parent!.left).toBeGreaterThanOrEqual(-0.5)
        await page.raw.keyboard.press('Escape')
        await page.settle()
        expect(await page.count('[data-slot="menu-content"]')).toBe(1)
        await page.raw.keyboard.press('Escape')
        await page.raw.waitForSelector('[data-slot="menu-content"]', {
          state: 'detached',
        })
      })

      test('Escape closes only the popover when it sits in a dialog, then the dialog', async () => {
        const page = await open(viewport)
        await page.raw.click(byId('up-open-dialog'))
        await page.raw.waitForSelector('[data-slot="dialog-content"]')
        await page.raw.click(byId('up-nested-popover'))
        await page.raw.waitForSelector('[data-slot="popover-content"]')
        await page.settle()
        await page.raw.keyboard.press('Escape')
        await page.raw.waitForSelector('[data-slot="popover-content"]', {
          state: 'detached',
        })
        expect(await page.count('[data-slot="dialog-content"]')).toBe(1)
        await page.raw.keyboard.press('Escape')
        await page.raw.waitForSelector('[data-slot="dialog-content"]', {
          state: 'detached',
        })
      })

      test('Menu on a virtual anchor opens at the point, focuses the first item and returns focus', async () => {
        const page = await open(viewport)
        await page.raw.click(byId('up-open-virtual'))
        await page.raw.waitForSelector('[data-slot="menu-content"]')
        await page.settle()
        const rect = await rectOf(page, '[data-slot="menu-content"]')
        expect(rect.left).toBeGreaterThanOrEqual(-0.5)
        expect(rect.right).toBeLessThanOrEqual(page.viewport.width + 0.5)
        // The popup hangs off the point (120, 260), 4 px below it at most, whatever the width.
        expect(Math.abs(rect.top - 264)).toBeLessThanOrEqual(8)
        expect(await activeTestId(page)).toBe('up-virtual-first')
        await page.raw.keyboard.press('Escape')
        await page.raw.waitForSelector('[data-slot="menu-content"]', {
          state: 'detached',
        })
        expect(await activeTestId(page)).toBe('up-open-virtual')
      })
    })
  }

  describe('keyboard, desktop fine pointer', () => {
    test('a tooltip opens on keyboard focus (the touch-equivalent) and closes on blur', async () => {
      const page = await open(DESKTOP_1440)
      await page.raw.focus(byId('up-open-popover'))
      await page.raw.keyboard.press('Tab')
      await page.raw.waitForSelector('[data-slot="tooltip-content"]')
      expect(await activeTestId(page)).toBe('up-tip')
      expect(
        await page.raw.evaluate(
          () => document.querySelector('[data-slot="tooltip-content"]')!.textContent,
        ),
      ).toBe('Copy link')
      await page.raw.keyboard.press('Tab')
      await page.raw.waitForSelector('[data-slot="tooltip-content"]', {
        state: 'detached',
      })
    })

    test('a menu opens with Enter, focuses its first item, arrows move, Escape returns focus', async () => {
      const page = await open(DESKTOP_1440)
      await page.raw.focus(byId('up-open-menu'))
      await page.raw.keyboard.press('Enter')
      await page.raw.waitForSelector('[data-slot="menu-content"]')
      await page.settle()
      const first = await page.raw.evaluate(() => document.activeElement?.textContent)
      expect(first).toBe('Rename')
      await page.raw.keyboard.press('ArrowDown')
      const second = await page.raw.evaluate(() => document.activeElement?.textContent)
      expect(second).toBe('Inbox')
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector('[data-slot="menu-content"]', {
        state: 'detached',
      })
      expect(await activeTestId(page)).toBe('up-open-menu')
    })

    // UI SDK moves focus into the list a frame after a press. Holding the frame back keeps focus on
    // the trigger, so Escape arrives where a fast user's or a test's does.
    for (const inDialog of [false, true]) {
      test(`Escape pressed before the first frame closes a menu${inDialog ? ' in a dialog, not the dialog' : ''}`, async () => {
        const page = await open(DESKTOP_1440)
        const trigger = byId(inDialog ? 'up-dialog-menu' : 'up-open-menu')
        if (inDialog) {
          await page.raw.click(byId('up-open-dialog'))
          await page.raw.waitForSelector(trigger)
          await page.settle()
        }
        await page.raw.evaluate(() => {
          window.requestAnimationFrame = () => 0
        })
        await page.raw.click(trigger)
        await page.raw.keyboard.press('Escape')
        await page.raw.waitForSelector('[data-slot="menu-content"]', { state: 'detached' })
        expect(await activeTestId(page)).toBe(inDialog ? 'up-dialog-menu' : 'up-open-menu')
        expect(
          await page.raw.evaluate(
            () => document.querySelector('[data-slot="dialog-content"]') !== null,
          ),
        ).toBe(inDialog)
      })
    }

    test('a popover moves focus in on open and gives it back on close', async () => {
      const page = await open(DESKTOP_1440)
      await page.raw.click(byId('up-open-popover'))
      await page.raw.waitForSelector('[data-slot="popover-content"]')
      await page.settle()
      expect(
        await page.raw.evaluate(
          () => document.activeElement?.closest('[data-slot="popover-content"]') !== null,
        ),
      ).toBe(true)
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector('[data-slot="popover-content"]', {
        state: 'detached',
      })
      expect(await activeTestId(page)).toBe('up-open-popover')
    })
  })
})
