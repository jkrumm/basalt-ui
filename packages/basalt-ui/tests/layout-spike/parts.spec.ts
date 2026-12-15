/**
 * The ten layout files, one to one, on Playwright's component gallery: same test names, same assertion calls.
 * Each section names its original file in its marker; bench.ts counts `expect` calls between markers.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { SHELL_SLOTS } from '../layout/shell-slots'
import { DESKTOP_1440, PHONE, PHONE_SMALL, PLAYGROUND_PORT, TABLET_768 } from './shared'
import type { Viewport } from './shared'

const TOUCH = { isMobile: true, hasTouch: true }
const MOUSE = { isMobile: false, hasTouch: false }

type Mount = (story: string, props?: Record<string, unknown>) => Promise<unknown>

const settle = (page: Page): Promise<void> =>
  page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  )

async function story(
  { page, mount }: { page: Page; mount: Mount },
  viewport: Viewport,
  id: string,
  props?: Record<string, unknown>,
): Promise<void> {
  await page.setViewportSize(viewport)
  await mount(id, props)
}

// == file: static-tabs ==
test.describe('static-tabs', () => {
  test.use(TOUCH)

  test.describe('static tabs', () => {
    const shown = (page: Page): Promise<boolean[]> =>
      page.$$eval('[role=tabpanel]', (panels) =>
        panels.map((panel) => getComputedStyle(panel).display !== 'none'),
      )

    test('with the script the first panel shows and a click moves it', async ({ page, mount }) => {
      await story({ page, mount }, DESKTOP_1440, 'static-tabs', { script: true })
      await settle(page)
      expect(await shown(page)).toEqual([true, false, false])
      await page.click('[role=tab][data-tab="npm"]')
      expect(await shown(page)).toEqual([false, true, false])
    })

    test('the arrow keys, Home and End move the shown panel and the focus', async ({
      page,
      mount,
    }) => {
      await story({ page, mount }, DESKTOP_1440, 'static-tabs', { script: true })
      await settle(page)
      await page.focus('[role=tab][data-tab="bun"]')
      await page.keyboard.press('ArrowRight')
      expect(await shown(page)).toEqual([false, true, false])
      await page.keyboard.press('End')
      expect(await shown(page)).toEqual([false, false, true])
      expect(await page.evaluate(() => document.activeElement?.getAttribute('data-tab'))).toBe(
        'pnpm',
      )
      await page.keyboard.press('Home')
      expect(await shown(page)).toEqual([true, false, false])
    })

    test('without the script every panel shows under its name and the tab row is hidden', async ({
      page,
      mount,
    }) => {
      await story({ page, mount }, DESKTOP_1440, 'static-tabs', { script: false })
      await settle(page)
      expect(await shown(page)).toEqual([true, true, true])
      const row = await page.$eval('[role=tablist]', (el) => getComputedStyle(el).display)
      expect(row).toBe('none')
      const name = await page.$eval(
        '[role=tabpanel]',
        (el) => getComputedStyle(el, '::before').content,
      )
      expect(name).toBe('"bun"')
    })
  })
})

// == file: page-bar-tabs ==
test.describe('page-bar-tabs', () => {
  test.use(MOUSE)

  const VIEWPORTS: readonly Viewport[] = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'narrow desktop', width: 1100, height: 900 },
  ]

  async function openParts(page: Page, viewport: Viewport): Promise<void> {
    await page.setViewportSize(viewport)
    await page.goto(`http://127.0.0.1:${PLAYGROUND_PORT}/ref/parts`)
    await page.getByRole('tab', { name: /^Catalogue/ }).waitFor({ state: 'attached' })
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await settle(page)
  }

  const read = (page: Page) =>
    page.evaluate(() => {
      const home = document.querySelector<HTMLElement>('[data-slot="page-bar-tabs"]')!
      const list = home.querySelector<HTMLElement>('[data-slot="tabs-list"]')!
      const clip = list.getBoundingClientRect()
      const add = home
        .querySelector<HTMLElement>('[aria-label="Add view"]')!
        .getBoundingClientRect()
      const end = document.querySelector('[data-slot="page-bar-end"]')!
      return {
        whole: [...list.querySelectorAll('[role="tab"]')].map((tab) => {
          const box = tab.getBoundingClientRect()
          return box.left >= clip.left - 1 && box.right <= clip.right + 1
        }),
        arrows: [...home.querySelectorAll<HTMLElement>('[data-slot="page-bar-tabs-arrow"]')].map(
          (arrow) => arrow.dataset['side'],
        ),
        addRight: add.right,
        endLeft: Math.min(...[...end.children].map((child) => child.getBoundingClientRect().left)),
      }
    })

  test.describe('PageBar: a view row too full for the band', () => {
    for (const viewport of VIEWPORTS) {
      test(`${viewport.width}: every view is reached by the arrows, and nothing covers + View`, async ({
        page,
      }) => {
        await openParts(page, viewport)
        const first = await read(page)
        expect(first.whole.length).toBe(6)
        expect(first.addRight, '+ View ends before the row actions').toBeLessThanOrEqual(
          first.endLeft,
        )
        expect(first.whole.every(Boolean), 'the fixture overflows').toBe(false)
        expect(first.arrows).toEqual(['right'])

        const seen = first.whole.slice()
        for (let press = 0; press < 6; press++) {
          const arrow = page.locator('[data-slot="page-bar-tabs-arrow"][data-side="right"] button')
          if ((await arrow.count()) === 0) break
          await arrow.click()
          await settle(page)
          ;(await read(page)).whole.forEach((whole, i) => {
            seen[i] ||= whole
          })
        }
        expect(seen.every(Boolean), 'each tab was whole at some stop').toBe(true)
        const last = await read(page)
        expect(last.whole.at(-1), 'the last view is whole at the end').toBe(true)
        expect(last.arrows).toEqual(['left'])
      })

      test(`${viewport.width}: a tab the arrow keys reach is not under an arrow`, async ({
        page,
      }) => {
        await openParts(page, viewport)
        await page.getByRole('tab', { name: /^All rows/ }).focus()
        for (const key of [
          ...Array<string>(5).fill('ArrowRight'),
          ...Array<string>(5).fill('ArrowLeft'),
        ]) {
          await page.keyboard.press(key)
          await settle(page)
          const covered = await page.evaluate(() => {
            const tab = document.activeElement!.getBoundingClientRect()
            return [
              ...document.querySelectorAll('[data-slot="page-bar-tabs-arrow"] button'),
            ].filter((arrow) => {
              const box = arrow.getBoundingClientRect()
              return box.left < tab.right - 1 && box.right > tab.left + 1
            }).length
          })
          expect(covered, key).toBe(0)
        }
      })
    }
  })
})

// == file: option-list ==
test.describe('option-list', () => {
  test.use(MOUSE)

  async function open(page: Page, mount: Mount, viewport: Viewport): Promise<void> {
    await story({ page, mount }, viewport, 'option-list')
    await page.waitForSelector('[data-slot="combobox-content"] [data-slot="option-row"]')
    await settle(page)
  }

  type Window = { rows: number; scroller: number; inView: boolean; active: string | null }

  const windowOf = (page: Page): Promise<Window> =>
    page.evaluate(() => {
      const scroller = document.querySelector<HTMLElement>(
        '[data-slot="combobox-content"] [data-slot="virtual-list"]',
      )!
      const box = scroller.getBoundingClientRect()
      const active = document.querySelector<HTMLElement>(
        '[data-slot="option-row"][data-highlighted]',
      )
      const at = active?.getBoundingClientRect()
      return {
        rows: document.querySelectorAll('[data-slot="option-row"]').length,
        scroller: box.height,
        inView: at !== undefined && at.top >= box.top - 0.5 && at.bottom <= box.bottom + 0.5,
        active: active?.querySelector('[data-slot="option-label"]')?.textContent ?? null,
      }
    })

  test.describe('option list, windowed', () => {
    for (const viewport of [DESKTOP_1440, PHONE]) {
      test(`ten thousand options mount under 60 rows at ${viewport.name}`, async ({
        page,
        mount,
      }) => {
        await open(page, mount, viewport)
        const first = await windowOf(page)
        expect(first.scroller).toBeGreaterThan(100)
        expect(first.rows).toBeGreaterThan(5)
        expect(first.rows).toBeLessThan(60)
      })
    }

    test('the list opens at the selected row, far past the first window', async ({
      page,
      mount,
    }) => {
      await open(page, mount, DESKTOP_1440)
      const shown = await page.evaluate(() => {
        const scroller = document.querySelector<HTMLElement>(
          '[data-slot="combobox-content"] [data-slot="virtual-list"]',
        )!
        const box = scroller.getBoundingClientRect()
        const row = [...document.querySelectorAll<HTMLElement>('[data-slot="option-row"]')].find(
          (el) =>
            el.querySelector('[data-slot="option-label"]')?.textContent?.startsWith('Part 500 '),
        )
        const at = row?.getBoundingClientRect()
        return at !== undefined && at.top >= box.top - 0.5 && at.bottom <= box.bottom + 0.5
      })
      expect(shown).toBe(true)
    })

    test('the first key typed into a closed combobox already filters the list it opens', async ({
      page,
      mount,
    }) => {
      await open(page, mount, DESKTOP_1440)
      await page.focus('input[aria-label="City"]')
      await page.keyboard.type('y')
      const cityLabels = (): Promise<(string | null)[]> =>
        page.evaluate(() =>
          [...document.querySelectorAll('[data-slot="combobox-content"]')]
            .filter((popup) => popup.querySelector('[data-slot="virtual-list"]') === null)
            .flatMap((popup) => [...popup.querySelectorAll('[data-slot="option-label"]')])
            .map((el) => el.textContent),
        )
      await page.waitForFunction(
        () => document.querySelectorAll('[data-slot="combobox-content"]').length === 2,
        undefined,
        { timeout: 5000 },
      )
      await settle(page)
      const labels = await cityLabels()
      expect(labels).toEqual(['Lyon'])
    })

    test('the arrow keys walk past the window with the active row in view', async ({
      page,
      mount,
    }) => {
      await open(page, mount, DESKTOP_1440)
      await page.focus('input[aria-label="Part"]')
      for (let i = 0; i < 60; i += 1) await page.keyboard.press('ArrowDown')
      await settle(page)
      const after = await windowOf(page)
      expect(after.active).not.toBeNull()
      expect(after.inView).toBe(true)
      expect(after.rows).toBeLessThan(60)
    })
  })
})

// == file: ui-context-menu ==
test.describe('ui-context-menu', () => {
  test.use(MOUSE)

  const POPUP = '[data-slot="context-menu-content"]'
  const byId = (id: string): string => `[data-testid="${id}"]`

  async function open(page: Page, mount: Mount, viewport: Viewport): Promise<void> {
    await story({ page, mount }, viewport, 'ui-context-menu')
    await page.waitForSelector(byId('cm-row'))
    await settle(page)
  }

  type Box = { x: number; y: number; width: number; height: number }
  const boxOf = async (page: Page, selector: string): Promise<Box> =>
    (await page.locator(selector).boundingBox()) as Box

  const labels = (page: Page): Promise<string[]> =>
    page.evaluate(() =>
      [...document.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent ?? ''),
    )

  async function watchContextMenu(page: Page): Promise<void> {
    await page.evaluate(() => {
      ;(window as unknown as { seen: boolean[] }).seen = []
      document.addEventListener('contextmenu', (e) =>
        queueMicrotask(() =>
          (window as unknown as { seen: boolean[] }).seen.push(e.defaultPrevented),
        ),
      )
    })
  }
  const prevented = (page: Page): Promise<boolean[]> =>
    page.evaluate(() => (window as unknown as { seen: boolean[] }).seen)

  test.describe('ContextMenu', () => {
    for (const viewport of [DESKTOP_1440, PHONE]) {
      test.describe(`${viewport.name} ${viewport.width}`, () => {
        test('a right click opens the "..." entries at the pointer and marks the trigger', async ({
          page,
          mount,
        }) => {
          await open(page, mount, viewport)
          await page.click(byId('cm-more'))
          await page.waitForSelector('[data-slot="menu-content"]')
          const fromButton = await labels(page)
          await page.keyboard.press('Escape')
          await page.waitForSelector('[data-slot="menu-content"]', { state: 'detached' })

          const row = await boxOf(page, byId('cm-row'))
          const at = { x: row.x + 20, y: row.y + 12 }
          const before = await page.evaluate(
            (sel) => getComputedStyle(document.querySelector(sel)!).backgroundColor,
            byId('cm-row'),
          )
          await page.mouse.click(at.x, at.y, { button: 'right' })
          await page.waitForSelector(POPUP)
          await settle(page)
          expect(await labels(page)).toEqual(fromButton)
          const popup = await boxOf(page, POPUP)
          expect(Math.abs(popup.x - at.x)).toBeLessThanOrEqual(6)
          expect(Math.abs(popup.y - at.y)).toBeLessThanOrEqual(6)
          const after = await page.evaluate(
            (sel) => getComputedStyle(document.querySelector(sel)!).backgroundColor,
            byId('cm-row'),
          )
          expect(after).not.toBe(before)
          expect(await page.getAttribute(byId('cm-row'), 'data-popup-open')).toBe('')
        })

        test('near the corner the popup flips and stays inside the viewport', async ({
          page,
          mount,
        }) => {
          await open(page, mount, viewport)
          const corner = await boxOf(page, byId('cm-corner'))
          await page.mouse.click(corner.x + corner.width - 4, corner.y + corner.height - 4, {
            button: 'right',
          })
          await page.waitForSelector(POPUP)
          await settle(page)
          const popup = await boxOf(page, POPUP)
          const { innerWidth, innerHeight } = await page.evaluate(() => ({
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
          }))
          expect(popup.x).toBeGreaterThanOrEqual(-0.5)
          expect(popup.y).toBeGreaterThanOrEqual(-0.5)
          expect(popup.x + popup.width).toBeLessThanOrEqual(innerWidth + 0.5)
          expect(popup.y + popup.height).toBeLessThanOrEqual(innerHeight + 0.5)
        })

        test('Shift+right click and a click in a text field keep the browser menu', async ({
          page,
          mount,
        }) => {
          await open(page, mount, viewport)
          await watchContextMenu(page)
          const row = await boxOf(page, byId('cm-row'))
          await page.keyboard.down('Shift')
          await page.mouse.click(row.x + 20, row.y + 12, { button: 'right' })
          await page.keyboard.up('Shift')
          const field = await boxOf(page, byId('cm-field'))
          await page.mouse.click(field.x + 10, field.y + 10, { button: 'right' })
          await settle(page)
          expect(await prevented(page)).toEqual([false, false])
          expect(await page.locator(POPUP).count()).toBe(0)
        })

        test('Shift+F10 opens it on the focused part, Escape closes it and returns focus', async ({
          page,
          mount,
        }) => {
          await open(page, mount, viewport)
          await page.focus(byId('cm-row'))
          await page.keyboard.press('Shift+F10')
          await page.waitForSelector(POPUP)
          await settle(page)
          const firstFocused = await page.evaluate(
            () => document.activeElement?.getAttribute('role') === 'menuitem',
          )
          expect(firstFocused).toBe(true)
          await page.keyboard.press('Escape')
          await page.waitForSelector(POPUP, { state: 'detached' })
          await settle(page)
          expect(
            await page.evaluate(() => document.activeElement?.getAttribute('data-testid')),
          ).toBe('cm-row')
        })
      })
    }
  })
})

// == file: ui-date ==
test.describe('ui-date', () => {
  test.use(MOUSE)

  const VIEWPORTS: Viewport[] = [DESKTOP_1440, TABLET_768, PHONE, PHONE_SMALL]
  const CALENDAR = '[data-slot="popover-content"]'
  const axeSource = readFileSync(
    join(import.meta.dirname, '../../../../node_modules/axe-core/axe.min.js'),
    'utf8',
  )

  async function open(page: Page, mount: Mount, viewport: Viewport): Promise<void> {
    await story({ page, mount }, viewport, 'ui-date')
    await page.clock.setFixedTime(new Date('2026-11-12T12:00:00Z'))
    await page.waitForSelector('#ud-day')
    await settle(page)
  }

  async function show(page: Page, trigger: string): Promise<void> {
    await page.click(trigger)
    await page.waitForSelector(CALENDAR)
    await settle(page)
  }

  const text = (page: Page, testid: string): Promise<string> =>
    page.evaluate(
      (id) => document.querySelector(`[data-testid="${id}"]`)!.textContent ?? '',
      testid,
    )

  const focusedDay = (page: Page): Promise<string | null> =>
    page.evaluate(
      () => document.activeElement?.closest('[data-day]')?.getAttribute('data-day') ?? null,
    )

  test.describe('DatePicker and DateRangePicker', () => {
    for (const viewport of VIEWPORTS) {
      test.describe(`${viewport.name} ${viewport.width}`, () => {
        for (const trigger of ['#ud-day', '#ud-range']) {
          test(`${trigger}: the calendar opens inside the viewport and the page does not scroll sideways`, async ({
            page,
            mount,
          }) => {
            await open(page, mount, viewport)
            await show(page, trigger)
            const { rect, innerWidth, innerHeight, scrollWidth } = await page.evaluate((sel) => {
              const r = document.querySelector(sel)!.getBoundingClientRect()
              return {
                rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom },
                innerWidth: window.innerWidth,
                innerHeight: window.innerHeight,
                scrollWidth: document.documentElement.scrollWidth,
              }
            }, CALENDAR)
            expect(rect.left).toBeGreaterThanOrEqual(-0.5)
            expect(rect.right).toBeLessThanOrEqual(innerWidth + 0.5)
            expect(rect.top).toBeGreaterThanOrEqual(-0.5)
            expect(rect.bottom).toBeLessThanOrEqual(innerHeight + 0.5)
            expect(scrollWidth).toBeLessThanOrEqual(innerWidth)
          })

          test(`${trigger}: axe finds nothing serious or critical with the popover open`, async ({
            page,
            mount,
          }) => {
            await open(page, mount, viewport)
            await show(page, trigger)
            await page.addScriptTag({ content: axeSource })
            const violations = await page.evaluate(async () => {
              const axe = (
                window as unknown as {
                  axe: {
                    run: () => Promise<{
                      violations: { id: string; impact: string; nodes: { html: string }[] }[]
                    }>
                  }
                }
              ).axe
              const result = await axe.run()
              return result.violations
                .filter((v) => v.impact === 'serious' || v.impact === 'critical')
                .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html).join(' | ')}`)
            })
            expect(violations).toEqual([])
          })
        }

        test('arrow keys move focus by day and Escape closes with focus back on the trigger', async ({
          page,
          mount,
        }) => {
          await open(page, mount, viewport)
          await show(page, '#ud-day')
          expect(await focusedDay(page)).toBe('2026-11-15')
          await page.keyboard.press('ArrowRight')
          expect(await focusedDay(page)).toBe('2026-11-16')
          await page.keyboard.press('ArrowDown')
          expect(await focusedDay(page)).toBe('2026-11-23')
          await page.keyboard.press('ArrowLeft')
          expect(await focusedDay(page)).toBe('2026-11-22')
          await page.keyboard.press('Escape')
          await page.waitForSelector(CALENDAR, { state: 'detached' })
          expect(await page.evaluate(() => document.activeElement?.id)).toBe('ud-day')
        })

        test('clicking the 20th reports the 20th, shows it, and closes the calendar', async ({
          page,
          mount,
        }) => {
          await open(page, mount, viewport)
          await show(page, '#ud-day')
          await page.click('[data-day="2026-11-20"] button')
          await page.waitForSelector(CALENDAR, { state: 'detached' })
          expect(await text(page, 'ud-day-out')).toBe('2026-11-20')
          expect(await text(page, 'ud-day-out')).not.toContain('19')
          expect(
            await page.evaluate(() => document.getElementById('ud-day')!.textContent),
          ).toContain('Nov 20')
        })

        test('a range reports nothing after the first click and one range after the second', async ({
          page,
          mount,
        }) => {
          await open(page, mount, viewport)
          await show(page, '#ud-range')
          await page.click('[data-day="2026-11-10"] button')
          await settle(page)
          expect(await text(page, 'ud-range-out')).toBe('none')
          await page.click('[data-day="2026-11-20"] button')
          await page.waitForSelector(CALENDAR, { state: 'detached' })
          expect(await text(page, 'ud-range-out')).toBe('2026-11-10..2026-11-20')
        })
      })
    }
  })
})

// == file: meter-links ==
test.describe('meter-links', () => {
  test.use(MOUSE)

  test.describe('linked meter parts', () => {
    test('legend links take Tab and Enter; the track and legend navigate on click', async ({
      page,
      mount,
    }) => {
      await story({ page, mount }, PHONE, 'meter-links')
      await page.waitForSelector('[data-meter-legend] a')
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('3 Running')
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('2 Held')
      await page.keyboard.press('Enter')
      expect(await page.evaluate(() => location.hash)).toBe('#held')
      await page.locator('[data-part="Running"] a').click()
      expect(await page.evaluate(() => location.hash)).toBe('#running')
      expect(
        await page.evaluate(() => document.activeElement?.closest('[aria-hidden="true"]')),
      ).toBeNull()
      await page.getByRole('link', { name: '2 Held' }).click()
      expect(await page.evaluate(() => location.hash)).toBe('#held')
    })
  })
})

// == file: toast-shell ==
test.describe('toast-shell', () => {
  test.use(TOUCH)

  const SPEC = {
    sections: [
      { label: 'Home', items: [{ key: 'home', label: 'Home', active: true }] },
      { label: 'Rooms', items: [{ key: 'rooms', label: 'Rooms' }] },
      { label: 'Scenes', items: [{ key: 'scenes', label: 'Scenes' }] },
    ],
  }
  const DESKTOP: Viewport = { name: 'desktop 1800', width: 1800, height: 1200 }
  type Basalt = { basaltNotify: (kind: 'success', payload: { message: string }) => void }

  async function open(page: Page, mount: Mount, viewport: Viewport): Promise<void> {
    await story({ page, mount }, viewport, 'toast-shell', { spec: SPEC })
    await settle(page)
  }

  test.describe('toast above the section bar', () => {
    test('on a phone a toast ends above the bar and every bar destination stays tappable', async ({
      page,
      mount,
    }) => {
      await open(page, mount, PHONE)
      await page.evaluate(() => {
        ;(window as unknown as Basalt).basaltNotify('success', { message: 'Chill' })
      })
      await page.waitForSelector('[data-slot="toast"]')
      await settle(page)
      const info = await page.evaluate(() => {
        const toast = document.querySelector('[data-slot="toast"]')!.getBoundingClientRect()
        const barTop = document
          .querySelector('[data-slot="shell-phone-bar-host"]')!
          .getBoundingClientRect().top
        const tabs = [...document.querySelectorAll('[data-slot="shell-phone-bar"] > *')].map(
          (el) => {
            const r = el.getBoundingClientRect()
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
            return hit !== null && el.contains(hit)
          },
        )
        return { toastBottom: toast.bottom, barTop, tabs }
      })
      expect(info.toastBottom).toBeLessThanOrEqual(info.barTop)
      expect(info.tabs.length).toBe(SPEC.sections.length)
      expect(info.tabs.every(Boolean)).toBe(true)
    })

    test('on a desktop the toast keeps its 1rem offset and no bar height is published', async ({
      page,
      mount,
    }) => {
      await open(page, mount, DESKTOP)
      await page.evaluate(() => {
        ;(window as unknown as Basalt).basaltNotify('success', { message: 'Chill' })
      })
      await page.waitForSelector('[data-slot="toast"]')
      await settle(page)
      const info = await page.evaluate(() => ({
        gap:
          window.innerHeight -
          document.querySelector('[data-slot="toast-viewport"]')!.getBoundingClientRect().bottom,
        bar: document.documentElement.style.getPropertyValue('--basalt-phone-bar-h'),
      }))
      expect(info.gap).toBeCloseTo(16, 0)
      expect(info.bar).toBe('0px')
    })
  })
})

// == file: remote-pad ==
test.describe('remote-pad', () => {
  test.use(TOUCH)

  test.describe('RemotePad key layout', () => {
    for (const width of [390, 1800]) {
      test(`equal gaps in a ${width}px container`, async ({ page, mount }) => {
        await story({ page, mount }, { name: `${width}px`, width, height: 844 }, 'remote-pad')
        const gaps = await page.evaluate(() => {
          const [up, left, select, right, down] = ['up', 'left', 'select', 'right', 'down'].map(
            (key) => document.querySelector(`[data-key="${key}"]`)!.getBoundingClientRect(),
          )
          return [
            select!.top - up!.bottom,
            select!.left - left!.right,
            right!.left - select!.right,
            down!.top - select!.bottom,
          ]
        })
        for (const gap of gaps) expect(gap).toBeCloseTo(8, 1)
      })
    }
  })
})

// == file: shell-slots ==
test.describe('shell-slots', () => {
  const CONCEPT_SLOTS = [
    'shell-skip',
    'shell-header',
    'shell-titlebar',
    'shell-lead',
    'shell-trail',
    'shell-breadcrumb',
    'shell-rail',
    'shell-rail-footer',
    'shell-rail-block',
    'shell-main',
    'page',
    'page-bar',
    'shell-aside',
    'shell-phone-bar',
  ] as const

  test.describe('SHELL_SLOTS', () => {
    for (const name of CONCEPT_SLOTS) {
      test(`the concept slot ${name} is a key`, () => {
        expect(Object.keys(SHELL_SLOTS)).toContain(name)
      })
    }

    test('every v3 selector is exactly its own data-slot', () => {
      for (const [name, entry] of Object.entries(SHELL_SLOTS)) {
        expect(entry.v3, name).toBe(`[data-slot="${name}"]`)
      }
    })

    test('every v2 selector is a non-empty string or null', () => {
      for (const [name, entry] of Object.entries(SHELL_SLOTS)) {
        if (entry.v2 === null) continue
        expect(typeof entry.v2, name).toBe('string')
        expect(entry.v2.length, name).toBeGreaterThan(0)
      }
    })
  })
})

// == file: kit-expr14-stat-card ==
test.describe('kit-expr14-stat-card', () => {
  test.use(MOUSE)

  async function open(page: Page, mount: Mount): Promise<void> {
    await story({ page, mount }, PHONE, 'kit-expr14-stat-card')
    await page.waitForSelector('[data-testid="k14-stat"] [data-slot="stat-figure"]')
    await settle(page)
  }

  const figure = (
    page: Page,
  ): Promise<{ text: string; scrollWidth: number; clientWidth: number }> =>
    page.evaluate(() => {
      const span = document.querySelector<HTMLElement>(
        '[data-testid="k14-stat"] [data-slot="stat-figure"] > span',
      )!
      return {
        text: span.textContent ?? '',
        scrollWidth: span.scrollWidth,
        clientWidth: span.clientWidth,
      }
    })

  test.describe('a StatCard string value at 358 px is not ellipsised when it fits smaller', () => {
    test('the short name "Gate flake" beside its delta pill and status is whole', async ({
      page,
      mount,
    }) => {
      await open(page, mount)
      const f = await figure(page)
      expect(f.text.startsWith('Gate flake')).toBe(true)
      expect(f.scrollWidth).toBeLessThanOrEqual(f.clientWidth)
    })
  })
})
