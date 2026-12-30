/**
 * `ControlHome` and `filters` in real Chrome at 1440, 768, 390 and 320
 * (docs/v3/issues/g1/v3-ctl-4b-control-home.json): no sideways scroll with eight filters and with
 * none, a 44 px hit box on a coarse pointer, the override cue as text in the pill, row and inline
 * homes, a folded pill drawing the row form (and a select inside it not closing the popover), axe
 * clean with a pill's select open, and `filters.custom` counted as an escape.
 *
 * The page is self-contained like `controls-view`: `fixture/controls-home.css` is compiled with the
 * Tailwind CLI into a temp directory and `fixture/controls-home-fixture.tsx` is bundled in memory.
 *
 * Screenshots (1800x1200 and 390x844, dark and light) are written when `CONTROLS_HOME_SHOTS` names
 * a directory; they are not part of the gate.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import { axeViolations } from '../browser/axe'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  PHONE_SMALL,
  TABLET_768,
  closeLayoutSuite,
  compileFixtureDocument,
  expectNoHorizontalOverflow,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const VIEWPORTS: Viewport[] = [DESKTOP_1440, TABLET_768, PHONE, PHONE_SMALL]
const PRESENTATIONS = [
  ['pill', 'page'],
  ['row', 'row'],
  ['inline', 'inline'],
] as const
const HOMES = ['page-bar', 'view-mode', 'card-header', 'tool', 'aside', 'sheet'] as const
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const SHOTS = process.env['CONTROLS_HOME_SHOTS']

let documentPath = ''
let axeSource = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'controls-home',
      css: join(FIXTURE_DIR, 'controls-home.css'),
      entry: join(FIXTURE_DIR, 'controls-home-fixture.tsx'),
    }),
  )
  axeSource = readFileSync(join(REPO_ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
})

async function open(
  viewport: Viewport,
  scheme?: 'dark',
  pointer: 'fine' | 'coarse' = 'fine',
): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', pointer)
  await page.raw.waitForSelector('[data-testid="ch-aside-8"] [data-slot="control-view"]')
  if (scheme === 'dark') {
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
    // The color transition of every control runs for 150 ms after the scheme flips.
    await page.raw.waitForTimeout(300)
  }
  await page.settle()
  return page
}

/**
 * While a popup is open Base UI keeps focus inside it and marks the rest of the page inert, and parks
 * focusable `aria-hidden` sentinels beside the popup. axe reads both as `aria-hidden-focus` although
 * focus cannot reach them; they are excluded (as in `ui-select`), the popup and its trigger judged.
 */
const BASE_UI_FOCUS_MACHINERY = ['[data-base-ui-focus-guard]', '[data-base-ui-inert]']

const INTERACTIVE =
  'button, input:not([type="hidden"]), select, [role="switch"], [role="radio"], [role="combobox"], [role="checkbox"], [role="slider"]'

layout('ControlHome', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      test('no horizontal overflow, and every frame holds its controls', async () => {
        const page = await open(viewport)
        expectNoHorizontalOverflow(await page.horizontalOverflow(), 'ControlHome', viewport)
        const wide = await page.raw.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('[data-testid^="ch-"]')]
            .map((frame) => {
              const edge = frame.getBoundingClientRect().right
              const out = [...frame.querySelectorAll<HTMLElement>('*')].filter((el) => {
                const r = el.getBoundingClientRect()
                return r.width > 0 && r.right > edge + 0.5
              })
              return out.length === 0
                ? null
                : `${frame.dataset['testid']}: ${out
                    .slice(0, 3)
                    .map((el) => el.getAttribute('data-slot') ?? el.tagName)
                    .join(', ')}`
            })
            .filter((line) => line !== null),
        )
        expect(wide).toEqual([])
      })

      for (const home of HOMES) {
        test(`${home}: eight filters all draw, none draws nothing`, async () => {
          const page = await open(viewport)
          if (home === 'page-bar') {
            // A page-bar slot of three filters or more is one Filter trigger, a popover from
            // `@regular` up and a sheet below it; its body holds one section per spec.
            const frame = '[data-testid="ch-page-bar-8"]'
            expect(await page.count(`${frame} [data-slot="filter-set-pill"]`)).toBe(0)
            // The folded set is as high as its trigger: no line box under it grows the bar.
            const set = (await page.box('filter set', `${frame} [data-slot="filter-set"]`)).box
            const button = await page.raw
              .locator(`${frame} [data-filter-trigger]:visible`)
              .boundingBox()
            expect(set.height).toBeCloseTo(button!.height, 1)
            await page.raw.click(`${frame} [data-filter-trigger]:visible`)
            await page.raw.waitForSelector('[data-slot="filter-menu"]')
            expect(
              await page.raw.evaluate(
                () =>
                  document.querySelector('[data-slot="filter-menu"]')!.firstElementChild!
                    .childElementCount,
              ),
            ).toBe(8)
          } else {
            expect(
              await page.count(`[data-testid="ch-${home}-8"] [data-slot="control-view"]`),
            ).toBe(8)
          }
          expect(await page.count(`[data-testid="ch-${home}-0"] [data-home]`)).toBe(0)
          expect(await page.count(`[data-testid="ch-${home}-0"] [data-slot="control-view"]`)).toBe(
            0,
          )
        })
      }

      for (const [presentation, kind] of PRESENTATIONS) {
        test(`${presentation}: an override says Local as text, and Reset restores the global`, async () => {
          const page = await open(viewport)
          const probe = `[data-testid="ch-${kind}-override"]`
          const cue = await page.raw.evaluate((sel) => {
            const badge = document.querySelector<HTMLElement>(`${sel} [data-slot="override-badge"]`)
            const reset = document.querySelector<HTMLElement>(`${sel} [data-slot="override-reset"]`)
            if (!badge || !reset) return null
            const style = getComputedStyle(badge)
            return {
              text: badge.innerText,
              title: badge.title,
              visible: style.display !== 'none' && style.visibility === 'visible',
              resetName: reset.getAttribute('aria-label') ?? reset.innerText,
              value: document.querySelector(`${sel} [data-slot="select-value"]`)?.textContent,
              presentation: document
                .querySelector<HTMLElement>(`${sel} [data-slot="control-view"]`)
                ?.getAttribute('data-presentation'),
            }
          }, probe)
          expect(cue).not.toBeNull()
          expect(cue!.text).toBe('Local')
          expect(cue!.visible).toBe(true)
          expect(cue!.title).toBe('Overrides global: Last 24 hours')
          expect(cue!.resetName).toBe(
            presentation === 'row' ? 'Use global' : 'Reset Range to global',
          )
          expect(cue!.value).toBe('Last 7 days')
          expect(cue!.presentation).toBe(presentation)

          await page.raw.click(`${probe} [data-slot="override-reset"]`)
          await page.settle()
          const after = await page.raw.evaluate(
            (sel) => ({
              badge: document.querySelector(`${sel} [data-slot="override-badge"]`) !== null,
              value: document.querySelector(`${sel} [data-slot="select-value"]`)?.textContent,
            }),
            probe,
          )
          expect(after).toEqual({ badge: false, value: 'Last 24 hours' })
        })

        test(`${presentation}: a control that follows its global shows no cue`, async () => {
          const page = await open(viewport)
          const probe = `[data-testid="ch-${kind}-bound"]`
          expect(await page.count(`${probe} [data-slot="override-badge"]`)).toBe(0)
          expect(await page.count(`${probe} [data-slot="override-reset"]`)).toBe(0)
        })
      }

      test('a folded pill renders the row form, and a select inside keeps the popover open', async () => {
        const page = await open(viewport)
        const frame = '[data-testid="ch-fold"]'
        expect(
          await page.count(`${frame} [data-slot="control-view"][data-presentation="pill"]`),
        ).toBe(1)
        await page.raw.click(`${frame} button:has-text("More filters")`)
        await page.raw.waitForSelector('[data-slot="popover-content"] [data-slot="control-view"]')
        const inside = await page.raw.evaluate(() => {
          const popup = document.querySelector('[data-slot="popover-content"]')!
          return {
            pills: popup.querySelectorAll('[data-presentation="pill"]').length,
            rows: popup.querySelectorAll('[data-slot="control-view"][data-presentation="row"]')
              .length,
            frames: popup.querySelectorAll('[data-slot="filter-row"]').length,
          }
        })
        expect(inside).toEqual({ pills: 0, rows: 3, frames: 1 })

        // A nested portal must not read as an outside click: pick an option, the popover stays.
        await page.raw.click('[data-slot="popover-content"] [data-slot="select-trigger"]')
        await page.raw.waitForSelector(
          '[data-slot="select-content"][data-open] [data-name="option-row"]',
        )
        await page.raw.click(
          '[data-slot="select-content"][data-open] [data-name="option-row"]:nth-child(2)',
        )
        await page.settle()
        const after = await page.raw.evaluate(() => ({
          popup: document.querySelector('[data-slot="popover-content"]') !== null,
          value: document.querySelector('[data-slot="popover-content"] [data-slot="select-value"]')
            ?.textContent,
        }))
        expect(after.popup).toBe(true)
        expect(after.value).toBe('Staging')
      })

      test('a coarse pointer gets a 44 px hit box on every interactive element', async () => {
        const page = await open(viewport, undefined, 'coarse')
        const { short, checked } = await page.raw.evaluate((selector) => {
          const HIT = 44
          const short: string[] = []
          let checked = 0
          for (const input of document.querySelectorAll<HTMLElement>(selector)) {
            // An input inside a number field or a chips box is judged by the box that takes the tap.
            const el =
              input instanceof HTMLInputElement
                ? (input.closest<HTMLElement>(
                    '[data-slot="number-input"], [data-slot="combobox-chips"]',
                  ) ?? input)
                : input
            // A text field cannot own a pseudo-element: its hit target is its own box, which keeps the density's height on a phone (WCAG 2.5.8's 24 px); a button, a stepper and a switch reach 44 through `::after`.
            const textEntry =
              (input instanceof HTMLInputElement &&
                !['button', 'submit', 'reset', 'checkbox', 'radio', 'range'].includes(
                  input.type,
                )) ||
              input instanceof HTMLTextAreaElement
            const need = textEntry ? 24 : HIT
            const r = el.getBoundingClientRect()
            if (r.width < 4 || r.height < 4) continue
            const style = getComputedStyle(el)
            if (style.visibility === 'hidden' || style.pointerEvents === 'none') continue
            const after = getComputedStyle(el, '::after')
            const aw = parseFloat(after.width)
            const ah = parseFloat(after.height)
            const w = Math.max(r.width, Number.isNaN(aw) || after.content === 'none' ? 0 : aw)
            const h = Math.max(r.height, Number.isNaN(ah) || after.content === 'none' ? 0 : ah)
            checked++
            // A switch or checkbox is judged by height; its width may be the track.
            // A switch is judged by height (its width may be the track), and so is a segmented option or an icon of the layout toggle's track: adjacent options may not overlap, so each keeps its own width.
            const heightOnly =
              el.getAttribute('role') === 'switch' ||
              el.getAttribute('data-name') === 'segmented-item' ||
              el.closest('[data-slot="page-bar-layout"]') !== null
            if (h + 0.5 < need || (w + 0.5 < HIT && !heightOnly))
              short.push(
                `${el.tagName.toLowerCase()}[${el.getAttribute('data-slot') ?? ''}] "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 24)}" ${w.toFixed(0)}x${h.toFixed(0)}`,
              )
          }
          return { short, checked }
        }, INTERACTIVE)
        expect(checked).toBeGreaterThan(40)
        expect(short).toEqual([])
      })

      test('a page bar with three view tabs and one filter shows every tab', async () => {
        const page = await open(viewport)
        const seen = await page.raw.evaluate(() => {
          const bar = document.querySelector('[data-testid="bar-lone"]')!
          const strip = bar.querySelector('[data-slot="page-bar-tabs"]')!.getBoundingClientRect()
          const shown = (selector: string): boolean =>
            (bar.querySelector<HTMLElement>(selector)?.getClientRects().length ?? 0) > 0
          const tabs = [...bar.querySelectorAll('[role="tab"]')]
          return {
            tabs: tabs.length,
            cut: tabs
              .filter((tab) => tab.getBoundingClientRect().right > strip.right + 0.5)
              .map((tab) => tab.textContent),
            input: shown('[data-slot="select-trigger"]'),
            button: shown('[data-slot="filter-count"]'),
          }
        })
        // The page's container is `@regular` from the tablet up, and under it on a phone.
        const phone = viewport.width < 600
        // At 320 three tabs and the button do not fit one line, and the tabs scroll.
        if (viewport.width < 390) seen.cut.length = 0
        expect(seen).toEqual({ tabs: 3, cut: [], input: !phone, button: phone })
        if (!phone) return
        await page.raw.click('[data-testid="bar-lone"] [data-slot="filter-count"]')
        await page.raw.waitForSelector('[data-slot="filter-sheet"] [data-slot="select-trigger"]')
      })

      test('many view tabs scroll before a filter is cut', async () => {
        if (viewport.width < 600) return
        const page = await open(viewport)
        const seen = await page.raw.evaluate(() =>
          [1, 2].map((count) => {
            const controls =
              '[data-slot="page-bar-controls"] :is(button, [data-slot="select-trigger"])'
            const bar = document.querySelector(`[data-testid="bar-many-${count}"]`)!
            const strip = bar.querySelector('[data-slot="page-bar-tabs"]')!.getBoundingClientRect()
            const list = bar.querySelector('[data-slot="tabs-list"]')!
            const whole = [...bar.querySelectorAll<HTMLElement>(controls)]
              .filter((button) => button.getClientRects().length > 0)
              .filter((button) => {
                const box = button.getBoundingClientRect()
                const row = bar.querySelector('[data-slot="page-bar-end"]')!.getBoundingClientRect()
                const text = button.querySelector('span')
                return (
                  box.left >= strip.right - 0.5 &&
                  box.left >= row.left - 0.5 &&
                  box.right <= row.right + 0.5 &&
                  (text === null || text.scrollWidth <= text.clientWidth + 0.5)
                )
              }).length
            return {
              whole,
              tabsScroll: list.scrollWidth > list.clientWidth,
              tabsKeep: strip.width > 120,
            }
          }),
        )
        expect(seen).toEqual([
          { whole: 1, tabsScroll: true, tabsKeep: true },
          { whole: 2, tabsScroll: true, tabsKeep: true },
        ])
      })

      test('long filters fold once the view tabs are down to their floor', async () => {
        if (viewport.width < 768) return
        const page = await open(viewport)
        const seen = await page.raw.evaluate(() => {
          const bar = document.querySelector('[data-testid="bar-narrow"]')!
          const end = bar.querySelector('[data-slot="page-bar-end"]')!.getBoundingClientRect()
          const strip = bar.querySelector('[data-slot="page-bar-tabs"]')!.getBoundingClientRect()
          const fold = bar.querySelector('[data-fold-trigger]')!.getBoundingClientRect()
          return {
            strip: Math.round(strip.width),
            foldShown: fold.width > 0 && fold.right <= end.right + 0.5,
            apart: end.left >= strip.right - 0.5,
          }
        })
        expect(seen).toMatchObject({ foldShown: true, apart: true })
        expect(seen.strip).toBeGreaterThanOrEqual(128)
      })

      test('a field and a pill are as wide as their words', async () => {
        const page = await open(viewport)
        const cut = await page.raw.evaluate(() => {
          const out: string[] = []
          const measure = document.createElement('canvas').getContext('2d')!
          const fields = document.querySelectorAll<HTMLInputElement>(
            '[data-testid="bar-words"] input, [data-testid="ch-words"] input',
          )
          for (const input of fields) {
            if (input.getClientRects().length === 0) continue
            const style = getComputedStyle(input)
            measure.font = style.font
            // `clientWidth` of a search input leaves out more than its padding.
            const room = ['borderLeftWidth', 'borderRightWidth', 'paddingLeft', 'paddingRight']
              .map((side) => parseFloat(style[side as 'paddingLeft']))
              .reduce((left, taken) => left - taken, input.offsetWidth)
            const need = measure.measureText(input.placeholder).width
            if (need > room)
              out.push(`${input.placeholder}: ${need.toFixed(0)} in ${room.toFixed(0)}`)
          }
          for (const text of document.querySelectorAll(
            '[data-testid="ch-words"] [data-slot="filter-set-pill"] button > span',
          ))
            if (text.getClientRects().length > 0 && text.scrollWidth > text.clientWidth)
              out.push(`pill: ${text.textContent}`)
          return out
        })
        // A phone has not the room for every word: there the field takes its column.
        if (viewport.width >= TABLET_768.width) expect(cut).toEqual([])
        expectNoHorizontalOverflow(await page.horizontalOverflow(), 'words', viewport)
      })

      test('a pill squeezed by a narrow bar comes back whole when it widens', async () => {
        if (viewport.width < 1440) return
        const page = await open(viewport)
        const pills = (width: string): Promise<number[]> =>
          page.raw.evaluate(async (next) => {
            const bar = document.querySelector<HTMLElement>('[data-testid="bar-squeeze"]')!
            bar.style.width = next
            for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame)
            return [...bar.querySelectorAll<HTMLElement>('[data-slot="filter-set-pill"]')].map(
              (pill) => pill.offsetWidth,
            )
          }, width)
        // The tabs still overflow at 60rem, so no free space reaches the pill: only its claim does.
        const whole = await pills('60rem')
        // 31rem is still `@regular`, and leaves the pill less than its own width.
        await pills('31rem')
        expect(await pills('60rem')).toEqual(whole)
      })

      test('the layout choice of a page bar is on screen at every width', async () => {
        const page = await open(viewport)
        const bar = '[data-testid="bar-layout"]'
        const shown = (name: string): Promise<boolean> =>
          page.raw.isVisible(`${bar} button[aria-label="${name}"]`)
        const phone = viewport.width < 600
        expect([await shown('View'), await shown('Board')]).toEqual([phone, !phone])
        if (!phone) return
        await page.raw.click(`${bar} button[aria-label="View"]`)
        await page.raw.click('[role="menuitemradio"]:has-text("List")')
        await page.raw.waitForSelector(`${bar} button[aria-label="List"][aria-pressed="true"]`, {
          state: 'attached',
        })
      })

      test('filters.custom is counted, and its control keeps the home frame', async () => {
        const page = await open(viewport)
        const seen = await page.raw.evaluate(() => ({
          escapes: (window as unknown as { basaltEscapes: number }).basaltEscapes,
          custom: document.querySelectorAll(
            '[data-testid="ch-custom"] [data-escape="filters.custom"]',
          ).length,
          input: document.querySelectorAll(
            '[data-testid="ch-custom"] input[aria-label="Free text"]',
          ).length,
        }))
        expect(seen).toEqual({ escapes: 1, custom: 1, input: 1 })
      })

      test('the closed page names each filter trigger by the word it shows', async () => {
        const page = await open(viewport)
        const violations = await axeViolations(page, axeSource, {
          context: '[data-filter-trigger]',
          // Experimental in axe, so off unless enabled: this rule is the one under test.
          options: { rules: { 'label-content-name-mismatch': { enabled: true } } },
          impacts: 'all',
        })
        expect(
          violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html).join(' | ')}`),
        ).toEqual([])
      })

      for (const scheme of [undefined, 'dark'] as const) {
        test(`axe finds nothing serious or critical with a pill's select open${scheme ? ` in ${scheme}` : ''}`, async () => {
          const page = await open(viewport, scheme)
          await page.raw.click('[data-testid="ch-page-bound"] [data-slot="select-trigger"]')
          await page.raw.waitForSelector(
            '[data-slot="select-content"][data-open] [data-name="option-row"]',
          )
          const violations = await axeViolations(page, axeSource, {
            context: { exclude: BASE_UI_FOCUS_MACHINERY.map((selector) => [selector]) },
          })
          expect(
            violations.map(
              (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html).join(' | ')}`,
            ),
          ).toEqual([])
        })
      }
    })
  }

  if (SHOTS !== undefined && SHOTS !== '') {
    describe('screenshots', () => {
      for (const [name, viewport] of [
        ['desktop', { name: 'shot', width: 1800, height: 1200 }],
        ['phone', { name: 'shot', width: 390, height: 844 }],
      ] as const) {
        for (const scheme of ['light', 'dark'] as const) {
          test(`${name} ${scheme}`, async () => {
            mkdirSync(SHOTS, { recursive: true })
            const page = await open(viewport, scheme === 'dark' ? 'dark' : undefined)
            await page.raw.screenshot({
              path: join(SHOTS, `controls-home-${name}-${scheme}.png`),
              fullPage: true,
            })
          })
        }
      }
    })
  }
})
