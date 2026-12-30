/**
 * The ten layout files the Vitest tier replaces, one to one: same test names, same assertion calls. Each section
 * names its original file in its marker.
 *
 * Browser Mode gives one document to a test file, and the fixtures carry different global sheets, so every test shows
 * its story in a frame of its own: the gallery page (gallery.html). Input goes through the frame's locator, reads
 * through its document.
 */
import { afterEach, describe, expect, test, vi } from 'vitest'
import { locators, page, userEvent } from 'vitest/browser'
import type { Locator } from 'vitest/browser'
import { closeFrames, mountStory, openFrame } from './frame'
import type { Frame } from './frame'
// @ts-expect-error Vite's `?raw` import has no declaration under the package's tsconfig.
import axeSource from '../../../../node_modules/axe-core/axe.min.js?raw'
import { axeViolations } from './axe'
import type { AxePage } from './axe'
import { SHELL_SLOTS } from '../layout/shell-slots'
import { DESKTOP_1440, PHONE, PHONE_SMALL, TABLET_768 } from './shared'
import type { Viewport } from './shared'

declare module 'vitest/browser' {
  interface LocatorSelectors {
    getByCss: (css: string) => Locator
  }
}
locators.extend({ getByCss: (css: string) => css })

/** The story frame as input sees it. */
const input = () => page.frameLocator(page.getByTestId('story'))
const at = (css: string): Locator => input().getByCss(css)

async function story(
  viewport: Viewport,
  id: string,
  { props, coarse = false }: { props?: Record<string, unknown>; coarse?: boolean } = {},
): Promise<Frame> {
  const frame = await openFrame(viewport, '/gallery.html', coarse)
  await mountStory(frame, id, props)
  return frame
}

afterEach(closeFrames)

/** The frame as the page `axeViolations` reads: axe and its run belong to the frame's window, not the test's. */
const axePage = ({ win, doc }: Frame): AxePage => ({
  raw: {
    async addScriptTag({ content }) {
      const script = doc.createElement('script')
      script.textContent = content
      doc.head.append(script)
    },
    evaluate: (fn, run) => new win.Function('run', `return (${fn.toString()})(run)`)(run),
  },
})

const settle = ({ win }: Frame): Promise<void> =>
  new Promise<void>((r) => win.requestAnimationFrame(() => win.requestAnimationFrame(() => r())))

const shownNow = ({ doc }: Frame, selector: string): Promise<unknown> =>
  vi.waitUntil(() => doc.querySelector(selector)?.checkVisibility(), { timeout: 5000 })

const gone = ({ doc }: Frame, selector: string): Promise<unknown> =>
  vi.waitUntil(() => doc.querySelector(selector) === null, { timeout: 5000 })

const focus = ({ doc }: Frame, selector: string): void =>
  doc.querySelector<HTMLElement>(selector)!.focus()

// == file: static-tabs ==
describe('static-tabs', () => {
  describe('static tabs', () => {
    const open = (script: boolean): Promise<Frame> =>
      story(DESKTOP_1440, 'static-tabs', { props: { script }, coarse: true })
    const shown = ({ doc, win }: Frame): boolean[] =>
      [...doc.querySelectorAll('[role=tabpanel]')].map(
        (panel) => win.getComputedStyle(panel).display !== 'none',
      )

    test('with the script the first panel shows and a click moves it', async () => {
      const frame = await open(true)
      await settle(frame)
      expect(shown(frame)).toEqual([true, false, false])
      await at('[role=tab][data-tab="npm"]').click()
      expect(shown(frame)).toEqual([false, true, false])
    })

    test('the arrow keys, Home and End move the shown panel and the focus', async () => {
      const frame = await open(true)
      await settle(frame)
      focus(frame, '[role=tab][data-tab="bun"]')
      await userEvent.keyboard('{ArrowRight}')
      expect(shown(frame)).toEqual([false, true, false])
      await userEvent.keyboard('{End}')
      expect(shown(frame)).toEqual([false, false, true])
      expect(frame.doc.activeElement?.getAttribute('data-tab')).toBe('pnpm')
      await userEvent.keyboard('{Home}')
      expect(shown(frame)).toEqual([true, false, false])
    })

    test('without the script every panel shows under its name and the tab row is hidden', async () => {
      const frame = await open(false)
      await settle(frame)
      expect(shown(frame)).toEqual([true, true, true])
      const row = frame.win.getComputedStyle(frame.doc.querySelector('[role=tablist]')!).display
      expect(row).toBe('none')
      const name = frame.win.getComputedStyle(
        frame.doc.querySelector('[role=tabpanel]')!,
        '::before',
      ).content
      expect(name).toBe('"bun"')
    })
  })
})

// == file: page-bar-tabs ==
describe('page-bar-tabs', () => {
  const VIEWPORTS: readonly Viewport[] = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'narrow desktop', width: 1100, height: 900 },
  ]
  const ARROW = '[data-slot="page-bar-tabs-arrow"][data-side="right"] button'

  const tabNamed = ({ doc }: Frame, name: RegExp): HTMLElement | undefined =>
    [...doc.querySelectorAll<HTMLElement>('[role="tab"]')].find((tab) =>
      name.test(tab.textContent ?? ''),
    )

  async function openParts(viewport: Viewport): Promise<Frame> {
    const frame = await openFrame(viewport, '/ref/parts', false)
    await vi.waitUntil(() => tabNamed(frame, /^Catalogue/), { timeout: 10_000 })
    await frame.doc.fonts.ready
    await settle(frame)
    return frame
  }

  const read = ({ doc }: Frame) => {
    const home = doc.querySelector<HTMLElement>('[data-slot="page-bar-tabs"]')!
    const list = home.querySelector<HTMLElement>('[data-slot="tabs-list"]')!
    const clip = list.getBoundingClientRect()
    const add = home.querySelector<HTMLElement>('[aria-label="Add view"]')!.getBoundingClientRect()
    const end = doc.querySelector('[data-slot="page-bar-end"]')!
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
  }

  describe('PageBar: the counts arrive after the first render', () => {
    test('390: the selected last tab stays whole', async () => {
      const frame = await story(PHONE, 'page-bar-late-counts')
      await shownNow(frame, '[role="tab"][aria-selected="true"]')
      await frame.doc.fonts.ready
      await settle(frame)
      const cut = (): number => {
        const list = frame.doc.querySelector('[data-slot="tabs-list"]')!.getBoundingClientRect()
        const tab = frame.doc.querySelector('[role="tab"][aria-selected="true"]')!
        return tab.getBoundingClientRect().right - list.right
      }
      const list = frame.doc.querySelector<HTMLElement>('[data-slot="tabs-list"]')!
      const before = list.scrollWidth
      expect(cut(), 'whole before the counts').toBeLessThanOrEqual(1)
      frame.win.dispatchEvent(new frame.win.Event('fixture:counts'))
      await vi.waitUntil(() => list.scrollWidth > before)
      await settle(frame)
      expect(cut(), 'whole after the counts').toBeLessThanOrEqual(1)
    })
  })

  describe('PageBar: a control in a custom tabs slot', () => {
    test('390: nothing masks the focus ring or the end of the control', async () => {
      const frame = await story(PHONE, 'page-bar-custom-slot')
      await shownNow(frame, '[data-slot="page-bar-tabs"] button')
      await settle(frame)
      const button = frame.doc.querySelector('[data-slot="page-bar-tabs"] button')!
      const masked: string[] = []
      for (let el: Element | null = button; el !== null; el = el.parentElement) {
        if (frame.win.getComputedStyle(el).maskImage !== 'none') masked.push(el.outerHTML)
      }
      expect(masked).toEqual([])
    })
  })

  describe('PageBar: the tab list fades what it cuts on a phone', () => {
    test('390: the fade is on the list', async () => {
      const frame = await story(PHONE, 'page-bar-late-counts')
      frame.doc.querySelector('main')!.classList.add('@container')
      await shownNow(frame, '[data-slot="tabs-list"]')
      await settle(frame)
      const list = frame.doc.querySelector('[data-slot="tabs-list"]')!
      expect(frame.win.getComputedStyle(list).maskImage).toContain('linear-gradient')
    })
  })

  describe('PageBar: a view row too full for the band', () => {
    for (const viewport of VIEWPORTS) {
      test(`${viewport.width}: every view is reached by the arrows, and nothing covers + View`, async () => {
        const frame = await openParts(viewport)
        const first = read(frame)
        expect(first.whole.length).toBe(6)
        expect(first.addRight, '+ View ends before the row actions').toBeLessThanOrEqual(
          first.endLeft,
        )
        expect(first.whole.every(Boolean), 'the fixture overflows').toBe(false)
        expect(first.arrows).toEqual(['right'])

        const seen = first.whole.slice()
        for (let press = 0; press < 6; press++) {
          if (frame.doc.querySelectorAll(ARROW).length === 0) break
          await at(ARROW).click()
          await settle(frame)
          read(frame).whole.forEach((whole, i) => {
            seen[i] ||= whole
          })
        }
        expect(seen.every(Boolean), 'each tab was whole at some stop').toBe(true)
        const last = read(frame)
        expect(last.whole.at(-1), 'the last view is whole at the end').toBe(true)
        expect(last.arrows).toEqual(['left'])
      })

      test(`${viewport.width}: a tab the arrow keys reach is not under an arrow`, async () => {
        const frame = await openParts(viewport)
        tabNamed(frame, /^All rows/)!.focus()
        for (const key of [
          ...Array<string>(5).fill('ArrowRight'),
          ...Array<string>(5).fill('ArrowLeft'),
        ]) {
          await userEvent.keyboard(`{${key}}`)
          await settle(frame)
          const tab = frame.doc.activeElement!.getBoundingClientRect()
          const covered = [
            ...frame.doc.querySelectorAll('[data-slot="page-bar-tabs-arrow"] button'),
          ].filter((arrow) => {
            const box = arrow.getBoundingClientRect()
            return box.left < tab.right - 1 && box.right > tab.left + 1
          }).length
          expect(covered, key).toBe(0)
        }
      })
    }
  })
})

// == file: option-list ==
describe('option-list', () => {
  async function open(viewport: Viewport): Promise<Frame> {
    const frame = await story(viewport, 'option-list')
    await shownNow(frame, '[data-slot="combobox-content"] [data-name="option-row"]')
    await settle(frame)
    return frame
  }

  const windowOf = ({ doc }: Frame) => {
    const scroller = doc.querySelector<HTMLElement>(
      '[data-slot="combobox-content"] [data-slot="virtual-list"]',
    )!
    const box = scroller.getBoundingClientRect()
    const active = doc.querySelector<HTMLElement>('[data-name="option-row"][data-highlighted]')
    const at = active?.getBoundingClientRect()
    return {
      rows: doc.querySelectorAll('[data-name="option-row"]').length,
      scroller: box.height,
      inView: at !== undefined && at.top >= box.top - 0.5 && at.bottom <= box.bottom + 0.5,
      active: active?.querySelector('[data-slot="option-label"]')?.textContent ?? null,
    }
  }

  describe('option list, windowed', () => {
    for (const viewport of [DESKTOP_1440, PHONE]) {
      test(`ten thousand options mount under 60 rows at ${viewport.name}`, async () => {
        const frame = await open(viewport)
        const first = windowOf(frame)
        expect(first.scroller).toBeGreaterThan(100)
        expect(first.rows).toBeGreaterThan(5)
        expect(first.rows).toBeLessThan(60)
      })
    }

    test('the list opens at the selected row, far past the first window', async () => {
      const { doc } = await open(DESKTOP_1440)
      const scroller = doc.querySelector<HTMLElement>(
        '[data-slot="combobox-content"] [data-slot="virtual-list"]',
      )!
      const box = scroller.getBoundingClientRect()
      const row = [...doc.querySelectorAll<HTMLElement>('[data-name="option-row"]')].find((el) =>
        el.querySelector('[data-slot="option-label"]')?.textContent?.startsWith('Part 500 '),
      )
      const at = row?.getBoundingClientRect()
      const shown = at !== undefined && at.top >= box.top - 0.5 && at.bottom <= box.bottom + 0.5
      expect(shown).toBe(true)
    })

    test('the first key typed into a closed combobox already filters the list it opens', async () => {
      const frame = await open(DESKTOP_1440)
      const { doc } = frame
      focus(frame, 'input[aria-label="City"]')
      await userEvent.keyboard('y')
      const cityLabels = (): (string | null)[] =>
        [...doc.querySelectorAll('[data-slot="combobox-content"]')]
          .filter((popup) => popup.querySelector('[data-slot="virtual-list"]') === null)
          .flatMap((popup) => [...popup.querySelectorAll('[data-slot="option-label"]')])
          .map((el) => el.textContent)
      await vi.waitUntil(
        () => doc.querySelectorAll('[data-slot="combobox-content"]').length === 2,
        { timeout: 5000 },
      )
      await settle(frame)
      const labels = cityLabels()
      expect(labels).toEqual(['Lyon'])
    })

    test('the arrow keys walk past the window with the active row in view', async () => {
      const frame = await open(DESKTOP_1440)
      focus(frame, 'input[aria-label="Part"]')
      for (let i = 0; i < 60; i += 1) await userEvent.keyboard('{ArrowDown}')
      await settle(frame)
      const after = windowOf(frame)
      expect(after.active).not.toBeNull()
      expect(after.inView).toBe(true)
      expect(after.rows).toBeLessThan(60)
    })
  })
})

// == file: ui-context-menu ==
describe('ui-context-menu', () => {
  const POPUP = '[data-name="context-menu-content"]'
  const byId = (id: string): string => `[data-testid="${id}"]`

  async function open(viewport: Viewport): Promise<Frame> {
    const frame = await story(viewport, 'ui-context-menu')
    await shownNow(frame, byId('cm-row'))
    await settle(frame)
    return frame
  }

  const boxOf = ({ doc }: Frame, selector: string) => {
    const { x, y, width, height } = doc.querySelector(selector)!.getBoundingClientRect()
    return { x, y, width, height }
  }

  const labels = ({ doc }: Frame): string[] =>
    [...doc.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent ?? '')

  function watchContextMenu({ doc }: Frame): boolean[] {
    const seen: boolean[] = []
    doc.addEventListener('contextmenu', (e) => queueMicrotask(() => seen.push(e.defaultPrevented)))
    return seen
  }

  const background = ({ doc, win }: Frame, selector: string): string =>
    win.getComputedStyle(doc.querySelector(selector)!).backgroundColor

  describe('an open popup beside its trigger', () => {
    test('leaves a fused group and an only card as they are', async () => {
      const frame = await open(DESKTOP_1440)
      const { doc, win } = frame
      const shape = () => {
        const corner = win.getComputedStyle(doc.querySelector(byId('cm-last'))!)
        return {
          radius: [corner.borderTopLeftRadius, corner.borderTopRightRadius],
          card: boxOf(frame, byId('cm-card')).height,
        }
      }
      const closed = shape()
      expect(closed.radius[0]).toBe('0px')
      expect(closed.card).toBeGreaterThan(90)

      await at(byId('cm-last')).click()
      await shownNow(frame, '[role="menu"]')
      expect(shape()).toEqual(closed)

      await userEvent.keyboard('{Escape}')
      await gone(frame, '[role="menu"]')
      await at(byId('cm-card')).click({ button: 'right' })
      await shownNow(frame, POPUP)
      expect(shape()).toEqual(closed)
    })
  })

  describe('ContextMenu', () => {
    for (const viewport of [DESKTOP_1440, PHONE]) {
      describe(`${viewport.name} ${viewport.width}`, () => {
        test('a right click opens the "..." entries at the pointer and marks the trigger', async () => {
          const frame = await open(viewport)
          await at(byId('cm-more')).click()
          await shownNow(frame, '[data-slot="menu-content"]')
          const fromButton = labels(frame)
          await userEvent.keyboard('{Escape}')
          await gone(frame, '[data-slot="menu-content"]')

          const row = boxOf(frame, byId('cm-row'))
          const pointer = { x: row.x + 20, y: row.y + 12 }
          const before = background(frame, byId('cm-row'))
          await at(byId('cm-row')).click({ button: 'right', position: { x: 20, y: 12 } })
          await shownNow(frame, POPUP)
          await settle(frame)
          expect(labels(frame)).toEqual(fromButton)
          const popup = boxOf(frame, POPUP)
          expect(Math.abs(popup.x - pointer.x)).toBeLessThanOrEqual(6)
          expect(Math.abs(popup.y - pointer.y)).toBeLessThanOrEqual(6)
          const after = background(frame, byId('cm-row'))
          expect(after).not.toBe(before)
          expect(frame.doc.querySelector(byId('cm-row'))!.getAttribute('data-open')).toBe('')
        })

        test('near the corner the popup flips and stays inside the viewport', async () => {
          const frame = await open(viewport)
          const corner = boxOf(frame, byId('cm-corner'))
          await at(byId('cm-corner')).click({
            button: 'right',
            position: { x: corner.width - 4, y: corner.height - 4 },
          })
          await shownNow(frame, POPUP)
          await settle(frame)
          const popup = boxOf(frame, POPUP)
          const { innerWidth, innerHeight } = frame.win
          expect(popup.x).toBeGreaterThanOrEqual(-0.5)
          expect(popup.y).toBeGreaterThanOrEqual(-0.5)
          expect(popup.x + popup.width).toBeLessThanOrEqual(innerWidth + 0.5)
          expect(popup.y + popup.height).toBeLessThanOrEqual(innerHeight + 0.5)
        })

        test('Shift+right click and a click in a text field keep the browser menu', async () => {
          const frame = await open(viewport)
          const prevented = watchContextMenu(frame)
          await at(byId('cm-row')).click({
            button: 'right',
            modifiers: ['Shift'],
            position: { x: 20, y: 12 },
          })
          await at(byId('cm-field')).click({ button: 'right', position: { x: 10, y: 10 } })
          await settle(frame)
          expect(prevented).toEqual([false, false])
          expect(frame.doc.querySelectorAll(POPUP).length).toBe(0)
        })

        test('Shift+F10 opens it on the focused part, Escape closes it and returns focus', async () => {
          const frame = await open(viewport)
          focus(frame, byId('cm-row'))
          await userEvent.keyboard('{Shift>}{F10}{/Shift}')
          await shownNow(frame, POPUP)
          await settle(frame)
          const firstFocused = frame.doc.activeElement?.getAttribute('role') === 'menuitem'
          expect(firstFocused).toBe(true)
          await userEvent.keyboard('{Escape}')
          await gone(frame, POPUP)
          await settle(frame)
          expect(frame.doc.activeElement?.getAttribute('data-testid')).toBe('cm-row')
        })
      })
    }
  })
})

// == file: ui-date ==
describe('ui-date', () => {
  const VIEWPORTS: Viewport[] = [DESKTOP_1440, TABLET_768, PHONE, PHONE_SMALL]
  const CALENDAR = '[data-slot="popover-content"]'

  async function open(viewport: Viewport): Promise<Frame> {
    const frame = await story(viewport, 'ui-date')
    // `vi.setSystemTime` pins the test's own realm, not the frame's: pin the frame's clock.
    const RealDate = frame.win.Date
    const now = new RealDate('2026-11-12T12:00:00Z').getTime()
    frame.win.Date = class extends RealDate {
      constructor(...args: unknown[]) {
        super(...((args.length > 0 ? args : [now]) as [number]))
      }
      static override now(): number {
        return now
      }
    } as unknown as DateConstructor
    await shownNow(frame, '#ud-day')
    await settle(frame)
    return frame
  }

  async function show(frame: Frame, trigger: string): Promise<void> {
    await at(trigger).click()
    await shownNow(frame, CALENDAR)
    await settle(frame)
  }

  const text = ({ doc }: Frame, testid: string): string =>
    doc.querySelector(`[data-testid="${testid}"]`)!.textContent ?? ''

  const focusedDay = ({ doc }: Frame): string | null =>
    doc.activeElement?.closest('[data-day]')?.getAttribute('data-day') ?? null

  describe('DatePicker and DateRangePicker', () => {
    for (const viewport of VIEWPORTS) {
      describe(`${viewport.name} ${viewport.width}`, () => {
        for (const trigger of ['#ud-day', '#ud-range']) {
          test(`${trigger}: the calendar opens inside the viewport and the page does not scroll sideways`, async () => {
            const frame = await open(viewport)
            await show(frame, trigger)
            const rect = frame.doc.querySelector(CALENDAR)!.getBoundingClientRect()
            const { innerWidth, innerHeight } = frame.win
            const scrollWidth = frame.doc.documentElement.scrollWidth
            expect(rect.left).toBeGreaterThanOrEqual(-0.5)
            expect(rect.right).toBeLessThanOrEqual(innerWidth + 0.5)
            expect(rect.top).toBeGreaterThanOrEqual(-0.5)
            expect(rect.bottom).toBeLessThanOrEqual(innerHeight + 0.5)
            expect(scrollWidth).toBeLessThanOrEqual(innerWidth)
          })

          test(`${trigger}: axe finds nothing serious or critical with the popover open`, async () => {
            const frame = await open(viewport)
            await show(frame, trigger)
            const violations = await axeViolations(axePage(frame), axeSource)
            expect(
              violations.map(
                (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html).join(' | ')}`,
              ),
            ).toEqual([])
          })
        }

        test('arrow keys move focus by day and Escape closes with focus back on the trigger', async () => {
          const frame = await open(viewport)
          await show(frame, '#ud-day')
          expect(focusedDay(frame)).toBe('2026-11-15')
          await userEvent.keyboard('{ArrowRight}')
          expect(focusedDay(frame)).toBe('2026-11-16')
          await userEvent.keyboard('{ArrowDown}')
          expect(focusedDay(frame)).toBe('2026-11-23')
          await userEvent.keyboard('{ArrowLeft}')
          expect(focusedDay(frame)).toBe('2026-11-22')
          await userEvent.keyboard('{Escape}')
          await gone(frame, CALENDAR)
          expect(frame.doc.activeElement?.id).toBe('ud-day')
        })

        test('clicking the 20th reports the 20th, shows it, and closes the calendar', async () => {
          const frame = await open(viewport)
          await show(frame, '#ud-day')
          await at('[data-day="2026-11-20"] button').click()
          await gone(frame, CALENDAR)
          expect(text(frame, 'ud-day-out')).toBe('2026-11-20')
          expect(text(frame, 'ud-day-out')).not.toContain('19')
          expect(frame.doc.getElementById('ud-day')!.textContent).toContain('Nov 20')
        })

        test('a range reports nothing after the first click and one range after the second', async () => {
          const frame = await open(viewport)
          await show(frame, '#ud-range')
          await at('[data-day="2026-11-10"] button').click()
          await settle(frame)
          expect(text(frame, 'ud-range-out')).toBe('none')
          await at('[data-day="2026-11-20"] button').click()
          await gone(frame, CALENDAR)
          expect(text(frame, 'ud-range-out')).toBe('2026-11-10..2026-11-20')
        })
      })
    }
  })
})

// == file: meter-links ==
describe('meter-links', () => {
  describe('linked meter parts', () => {
    test('legend links take Tab and Enter; the track and legend navigate on click', async () => {
      const frame = await story(PHONE, 'meter-links')
      const { doc, win } = frame
      await shownNow(frame, '[data-meter-legend] a')
      win.focus()
      await userEvent.keyboard('{Tab}')
      expect(doc.activeElement?.textContent).toBe('3 Running')
      await userEvent.keyboard('{Tab}')
      expect(doc.activeElement?.textContent).toBe('2 Held')
      await userEvent.keyboard('{Enter}')
      expect(win.location.hash).toBe('#held')
      await at('[data-part="Running"] a').click()
      expect(win.location.hash).toBe('#running')
      expect(doc.activeElement?.closest('[aria-hidden="true"]')).toBeNull()
      await input().getByRole('link', { name: '2 Held' }).click()
      expect(win.location.hash).toBe('#held')
    })

    test('a thumb gets 44 px on every legend link, wrapped or not, and keeps the track', async () => {
      const frame = await story(PHONE, 'meter-legend', { coarse: true })
      const { doc } = frame
      await shownNow(frame, '[data-meter-legend] a')
      await settle(frame)
      const reach = [...doc.querySelectorAll('[data-meter-legend] a')].map((link) => {
        const box = link.getBoundingClientRect()
        const x = box.left + box.width / 2
        let high = 0
        for (let y = box.top - 44; y < box.bottom + 44; y++)
          if (link.contains(doc.elementFromPoint(x, y + 0.5))) high++
        return high
      })
      // Sampled by the pixel: a box on a fraction answers 44 or 45.
      expect(reach.length).toBe(4)
      expect(Math.min(...reach)).toBeGreaterThanOrEqual(44)
      for (const segment of doc.querySelectorAll('[data-part] a')) {
        const box = segment.getBoundingClientRect()
        const at = doc.elementFromPoint(box.left + box.width / 2, box.bottom - 0.5)
        expect(at).toBe(segment)
      }
    })
  })
})

// == file: toast-shell ==
describe('toast-shell', () => {
  const SPEC = {
    sections: [
      { label: 'Home', items: [{ key: 'home', label: 'Home', active: true }] },
      { label: 'Rooms', items: [{ key: 'rooms', label: 'Rooms' }] },
      { label: 'Scenes', items: [{ key: 'scenes', label: 'Scenes' }] },
    ],
  }
  const DESKTOP: Viewport = { name: 'desktop 1800', width: 1800, height: 1200 }
  type Basalt = { basaltNotify: (kind: 'success', payload: { message: string }) => void }

  async function open(viewport: Viewport): Promise<Frame> {
    const frame = await story(viewport, 'toast-shell', { props: { spec: SPEC }, coarse: true })
    await settle(frame)
    return frame
  }

  describe('toast above the section bar', () => {
    test('on a phone a toast ends above the bar and every bar destination stays tappable', async () => {
      const frame = await open(PHONE)
      const { doc } = frame
      ;(frame.win as unknown as Basalt).basaltNotify('success', { message: 'Chill' })
      await shownNow(frame, '[data-slot="toast"]')
      await settle(frame)
      const toast = doc.querySelector('[data-slot="toast"]')!.getBoundingClientRect()
      const barTop = doc
        .querySelector('[data-slot="shell-phone-bar-host"]')!
        .getBoundingClientRect().top
      const tabs = [...doc.querySelectorAll('[data-slot="shell-phone-bar"] > *')].map((el) => {
        const r = el.getBoundingClientRect()
        const hit = doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return hit !== null && el.contains(hit)
      })
      const info = { toastBottom: toast.bottom, barTop, tabs }
      expect(info.toastBottom).toBeLessThanOrEqual(info.barTop)
      expect(info.tabs.length).toBe(SPEC.sections.length)
      expect(info.tabs.every(Boolean)).toBe(true)
    })

    test('on a desktop the toast keeps its 1rem offset and no bar height is published', async () => {
      const frame = await open(DESKTOP)
      const { doc, win } = frame
      ;(win as unknown as Basalt).basaltNotify('success', { message: 'Chill' })
      await shownNow(frame, '[data-slot="toast"]')
      await settle(frame)
      const info = {
        gap:
          win.innerHeight -
          doc.querySelector('[data-slot="toast-region"]')!.getBoundingClientRect().bottom,
        bar: doc.documentElement.style.getPropertyValue('--basalt-phone-bar-h'),
      }
      expect(info.gap).toBeCloseTo(16, 0)
      expect(info.bar).toBe('0px')
    })
  })
})

// == file: remote-pad ==
describe('remote-pad', () => {
  describe('RemotePad key layout', () => {
    for (const width of [390, 1800]) {
      test(`equal gaps in a ${width}px container`, async () => {
        const { doc } = await story({ name: `${width}px`, width, height: 844 }, 'remote-pad', {
          coarse: true,
        })
        const [up, left, select, right, down] = ['up', 'left', 'select', 'right', 'down'].map(
          (key) => doc.querySelector(`[data-key="${key}"]`)!.getBoundingClientRect(),
        )
        const gaps = [
          select!.top - up!.bottom,
          select!.left - left!.right,
          right!.left - select!.right,
          down!.top - select!.bottom,
        ]
        for (const gap of gaps) expect(gap).toBeCloseTo(8, 1)
      })
    }
  })
})

// == file: shell-slots ==
describe('shell-slots', () => {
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

  describe('SHELL_SLOTS', () => {
    for (const name of CONCEPT_SLOTS) {
      test(`the concept slot ${name} is a key`, () => {
        expect(Object.keys(SHELL_SLOTS)).toContain(name)
      })
    }

    test('every v3 selector is exactly its own data-slot', () => {
      for (const [name, selector] of Object.entries(SHELL_SLOTS)) {
        expect(selector, name).toBe(`[data-slot="${name}"]`)
      }
    })
  })
})

// == file: kit-expr14-stat-card ==
describe('kit-expr14-stat-card', () => {
  async function open(): Promise<Frame> {
    const frame = await story(PHONE, 'kit-expr14-stat-card')
    await shownNow(frame, '[data-testid="k14-stat"] [data-slot="stat-figure"]')
    await settle(frame)
    return frame
  }

  const figure = ({ doc }: Frame) => {
    const span = doc.querySelector<HTMLElement>(
      '[data-testid="k14-stat"] [data-slot="stat-figure"] > span',
    )!
    return {
      text: span.textContent ?? '',
      scrollWidth: span.scrollWidth,
      clientWidth: span.clientWidth,
    }
  }

  describe('a StatCard string value at 358 px is not ellipsised when it fits smaller', () => {
    test('the short name "Gate flake" beside its delta pill and status is whole', async () => {
      const frame = await open()
      const f = figure(frame)
      expect(f.text.startsWith('Gate flake')).toBe(true)
      expect(f.scrollWidth).toBeLessThanOrEqual(f.clientWidth)
    })
  })
})
