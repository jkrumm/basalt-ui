/**
 * `BarList` and `EventList` in real Chrome at 1440, 768, 390 and 320 (docs/v3/issues/g1/
 * v3-cards-2-lists.json). Geometry happy-dom cannot hold: one card height across the five phases
 * for each list, a scroller that is a keyboard stop only while it scrolls (and axe agrees), a
 * truncating label that never widens the card, a row that is a link only when it has an `href`, and
 * a page with no sideways scroll.
 *
 * The page is self-contained like `ui-status`: `fixture/cards-lists.css` is compiled with the
 * Tailwind CLI into a temp directory and `fixture/cards-lists-fixture.tsx` is bundled in memory, both
 * inlined into a document served beside the shared fixture.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  PHONE_SMALL,
  TABLET_768,
  closeLayoutSuite,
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
const PHASES = ['ready', 'loading', 'stale', 'empty', 'error'] as const
const KINDS = ['bar', 'event', 'row'] as const
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const TOLERANCE = 0.5

let documentPath = ''
let axeSource = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'cards-lists-'))
  const cssOut = join(scratch, 'cards-lists.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'cards-lists.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0) throw new Error(`cards-lists: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'cards-lists-fixture.tsx')],
    target: 'browser',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  })
  if (!build.success)
    throw new Error(`cards-lists: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs[0]!.text()

  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>cards-lists</title><style>${readFileSync(cssOut, 'utf8')}</style></head>` +
      `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`,
  )
  axeSource = readFileSync(join(REPO_ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(
  viewport: Viewport,
  scheme?: 'dark',
  pointer: 'fine' | 'coarse' = 'fine',
): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', pointer)
  await page.raw.waitForSelector('[data-slot="bar-list"]')
  if (scheme === 'dark') {
    await page.raw.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  }
  await page.settle()
  // The scroller measures after paint; give the observer a frame.
  await page.raw.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))))
  await page.settle()
  return page
}

const within = (id: string, selector: string): string => `[data-testid="${id}"] ${selector}`

layout('BarList and EventList', () => {
  test('on a touch pointer a bar row, its skeleton and the body take one 44 px step', async () => {
    const page = await open(PHONE, undefined, 'coarse')
    const read = await page.raw.evaluate(() => {
      const heights = (id: string, selector: string): number[] =>
        [...document.querySelectorAll(`[data-testid="${id}"] ${selector}`)].map(
          (el) => el.getBoundingClientRect().height,
        )
      return {
        rows: heights('cl-bar-ready', '[data-slot="bar-list-row"] > *'),
        skeleton: heights(
          'cl-bar-loading',
          '[data-slot="card-phase"] [aria-hidden="true"].overflow-clip > *',
        ),
        bodies: ['cl-bar-ready', 'cl-bar-loading'].flatMap((id) =>
          heights(id, '[data-slot="inset"]'),
        ),
      }
    })
    // Five body rows by default, in 12 px of padding above and below.
    expect(read.bodies).toEqual([5 * 44 + 24, 5 * 44 + 24])
    expect(read.rows.length).toBeGreaterThan(0)
    expect(read.skeleton.length).toBeGreaterThan(0)
    for (const height of [...read.rows, ...read.skeleton]) {
      expect(height).toBeGreaterThanOrEqual(44 - TOLERANCE)
    }
  })

  test('a one-line RowList row, its skeleton and the body take 44 px on touch and 40 px on a fine pointer', async () => {
    for (const [pointer, step] of [
      ['coarse', 44],
      ['fine', 40],
    ] as const) {
      const page = await open(PHONE, undefined, pointer)
      const read = await page.raw.evaluate(() => {
        const heights = (id: string, selector: string): number[] =>
          [...document.querySelectorAll(`[data-testid="${id}"] ${selector}`)].map(
            (el) => el.getBoundingClientRect().height,
          )
        return {
          rows: heights('cl-row-one-ready', '[data-slot="row-list-target"]'),
          skeleton: heights(
            'cl-row-one-loading',
            '[data-slot="card-phase"] [aria-hidden="true"].overflow-clip > *',
          ),
          bodies: ['cl-row-one-ready', 'cl-row-one-loading'].flatMap((id) =>
            heights(id, '[data-slot="inset"]'),
          ),
        }
      })
      expect(read.bodies).toEqual([5 * step + 24, 5 * step + 24])
      expect(read.rows.length).toBeGreaterThan(0)
      expect(read.skeleton.length).toBeGreaterThan(0)
      for (const height of [...read.rows, ...read.skeleton]) {
        expect(Math.abs(height - step)).toBeLessThanOrEqual(TOLERANCE)
      }
    }
  })

  // 1800 is the wide desktop an entry must also read whole on; the other checks stop at 1440.
  for (const viewport of [{ ...DESKTOP_1440, width: 1800 }, ...VIEWPORTS]) {
    test(`an event with no title reads whole at ${viewport.width}: nothing clipped, its line breaks kept`, async () => {
      const page = await open(viewport)
      const read = await page.raw.evaluate(() => {
        const line = document.querySelector<HTMLElement>(
          '[data-testid="cl-event-note"] [data-slot="event-list-line"]',
        )!
        const style = getComputedStyle(line)
        return {
          clipped:
            line.scrollWidth > line.clientWidth + 1 || line.scrollHeight > line.clientHeight + 1,
          whiteSpace: style.whiteSpace,
          lines: line.getBoundingClientRect().height / parseFloat(style.lineHeight),
        }
      })
      expect(read.clipped).toBe(false)
      expect(read.whiteSpace).toBe('pre-line')
      expect(read.lines).toBeGreaterThanOrEqual(2)
    })
  }

  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      for (const kind of KINDS) {
        test(`${kind} list: card height is equal across ready, loading, stale, empty and error`, async () => {
          const page = await open(viewport)
          const heights: [string, number][] = []
          for (const phase of PHASES) {
            const { box } = await page.box(
              phase,
              within(`cl-${kind}-${phase}`, '[data-slot="card"]'),
            )
            heights.push([phase, box.height])
          }
          const first = heights[0]![1]
          for (const [phase, height] of heights) {
            expect(
              Math.abs(height - first),
              `${kind} ${phase} is ${height}px, ready is ${first}px`,
            ).toBeLessThanOrEqual(TOLERANCE)
          }
        })

        test(`${kind} list: every phase prints its own data-phase`, async () => {
          const page = await open(viewport)
          for (const phase of PHASES) {
            const printed = await page.raw.getAttribute(
              within(`cl-${kind}-${phase}`, '[data-slot="card-phase"]'),
              'data-phase',
            )
            expect(printed).toBe(phase)
          }
        })

        test(`${kind} list: the scroller is a region, and a keyboard stop only while it scrolls`, async () => {
          const page = await open(viewport)
          const long = within(`cl-${kind}-ready`, '[data-slot="list-scroll"]')
          const short = within(`cl-${kind}-short`, '[data-slot="list-scroll"]')
          const longInfo = await page.scroll(long)
          const shortInfo = await page.scroll(short)
          expect(longInfo.scrollHeight, 'the long list overflows').toBeGreaterThan(
            longInfo.clientHeight,
          )
          expect(shortInfo.scrollHeight, 'the short list fits').toBeLessThanOrEqual(
            shortInfo.clientHeight,
          )
          expect(await page.raw.getAttribute(long, 'tabindex')).toBe('0')
          expect(await page.raw.getAttribute(long, 'role')).toBe('region')
          expect(await page.raw.getAttribute(short, 'tabindex')).toBeNull()
          expect(await page.raw.getAttribute(short, 'role')).toBe('region')
        })
      }

      test('a RowList draws no rule between its rows and its labels truncate inside the card', async () => {
        const page = await open(viewport)
        const widths = await page.raw.evaluate(
          (selector) =>
            [...document.querySelectorAll<HTMLElement>(selector)].map(
              (row) => getComputedStyle(row).borderBottomWidth,
            ),
          within('cl-row-ready', '[data-slot="row-list-row"]'),
        )
        expect(widths.length).toBeGreaterThan(0)
        expect(new Set(widths)).toEqual(new Set(['0px']))
        const card = await page.box('card', within('cl-row-ready', '[data-slot="card"]'))
        const label = await page.box(
          'long label',
          within('cl-row-ready', '[data-slot="row-list-label"][title^="a-very-long"]'),
        )
        expect(label.box.right, 'the long label stays inside the card').toBeLessThanOrEqual(
          card.box.right + TOLERANCE,
        )
      })

      test('a RowList with inline actions keeps its buttons beside a truncating link, inside the card', async () => {
        const page = await open(viewport, undefined, 'coarse')
        const row = within('cl-row-actions', '[data-slot="row-list-row"]')
        const read = await page.raw.evaluate((selector) => {
          const rect = (el: Element | null): { left: number; right: number; width: number } => {
            const r = el!.getBoundingClientRect()
            return { left: r.left, right: r.right, width: r.width }
          }
          return [...document.querySelectorAll(selector)].map((li) => ({
            row: rect(li),
            target: rect(li.querySelector('[data-slot="row-list-target"]')),
            buttons: [...li.querySelectorAll('[data-slot="row-list-actions"] button')].map(rect),
          }))
        }, row)
        expect(read.length).toBeGreaterThan(0)
        for (const { row: li, target, buttons } of read) {
          expect(buttons, 'two buttons per row').toHaveLength(2)
          for (const button of buttons) {
            expect(button.width, 'a button keeps its size').toBeGreaterThanOrEqual(24 - TOLERANCE)
            expect(button.right, 'inside the row').toBeLessThanOrEqual(li.right + TOLERANCE)
            expect(button.left, 'beside the link').toBeGreaterThanOrEqual(target.left)
          }
          expect(buttons[0]!.left, 'the first button is after the label text').toBeGreaterThan(
            target.left + 40,
          )
        }
        expectNoHorizontalOverflow(await page.horizontalOverflow(), 'the inline actions', viewport)
      })

      test('an event with a target opens from its whole row and by Enter, its fold stays above', async () => {
        const page = await open(viewport)
        const probe = within('cl-event-link', '[data-slot="event-list-row"]')
        await page.raw.evaluate(
          (selector) => document.querySelector(selector)!.scrollIntoView({ block: 'center' }),
          probe,
        )
        // What a tap lands on: the row's bare bottom corner, its body text and its fold.
        const read = await page.raw.evaluate((selector) => {
          const slotAt = (el: Element, x: number, y: number): string | null =>
            document.elementFromPoint(x, y)?.closest('[data-slot]')?.getAttribute('data-slot') ??
            (el.contains(document.elementFromPoint(x, y)) ? 'row' : null)
          return [...document.querySelectorAll(selector)].map((row) => {
            const box = row.getBoundingClientRect()
            const body = row.querySelector('[data-slot="event-list-body"]')!.getBoundingClientRect()
            const fold = row.querySelector('[data-slot="event-list-fold"]')?.getBoundingClientRect()
            return {
              corner: slotAt(row, box.left + 4, box.bottom - 4),
              body: slotAt(row, body.left + 4, body.top + body.height / 2),
              fold: fold && slotAt(row, fold.left + fold.width / 2, fold.top + fold.height / 2),
              time: row.querySelector('[data-slot="event-list-time"]') !== null,
            }
          })
        }, probe)
        const target = 'event-list-target'
        expect(read).toEqual([
          { corner: target, body: target, fold: undefined, time: false },
          { corner: target, body: target, fold: 'event-list-fold', time: false },
        ])
        const button = within('cl-event-link', 'button[data-slot="event-list-target"]')
        await page.raw.focus(button)
        await page.raw.keyboard.press('Enter')
        expect(await page.raw.evaluate(() => document.body.getAttribute('data-opened'))).toBe(
          'button',
        )
      })

      test('the active RowList row is one surface under its link and its buttons, without moving them', async () => {
        const page = await open(viewport)
        const row = within('cl-row-active', '[data-slot="row-list-row"]')
        const read = await page.raw.evaluate((selector) => {
          const rect = (el: Element): { left: number; right: number } => {
            const r = el.getBoundingClientRect()
            return { left: r.left, right: r.right }
          }
          return [...document.querySelectorAll(selector)].map((li) => ({
            fill: getComputedStyle(li).backgroundColor,
            row: rect(li),
            target: rect(li.querySelector('[data-slot="row-list-target"]')!),
            button: rect(li.querySelector('[data-slot="row-list-actions"] button')!),
          }))
        }, row)
        const [first, active] = [read[0]!, read[1]!]
        expect(first.fill, 'a row that is not current has no surface').toBe('rgba(0, 0, 0, 0)')
        expect(active.fill, 'the current row has one').not.toBe(first.fill)
        expect(active.row.left, 'the surface starts where the link does').toBeCloseTo(
          active.target.left,
          0,
        )
        expect(active.row.right, 'and covers the button').toBeGreaterThanOrEqual(
          active.button.right,
        )
        expect(active.target.left, 'the link does not move').toBeCloseTo(first.target.left, 0)
        expect(active.button.right, 'nor does the button').toBeCloseTo(first.button.right, 0)
        expectNoHorizontalOverflow(await page.horizontalOverflow(), 'the active row', viewport)
      })

      test('a RowList row is one width and one radius at rest, hover and focus', async () => {
        const page = await open(viewport)
        const read = (list: string): Promise<{ fill: string; width: number; radius: string }[]> =>
          page.raw.evaluate(
            (selector) =>
              [...document.querySelectorAll(selector)].map((li) => ({
                fill: getComputedStyle(li).backgroundColor,
                width: li.getBoundingClientRect().width,
                radius: getComputedStyle(li).borderTopLeftRadius,
              })),
            within(list, '[data-slot="row-list-row"]'),
          )
        for (const list of ['cl-row-buttons', 'cl-row-menu']) {
          const rest = await read(list)
          await page.raw.hover(within(list, 'li:first-child'))
          const hovered = await read(list)
          expect(rest[0]!.fill, `${list} at rest`).toBe('rgba(0, 0, 0, 0)')
          expect(hovered[0]!.fill, `${list} hovered`).not.toBe(rest[0]!.fill)
          for (const row of [...rest, ...hovered]) {
            expect(row.width).toBeCloseTo(rest[0]!.width, 0)
            expect(row.radius).toBe('5px')
          }
        }
        // A button row's target, which draws the focus ring, covers the whole surface.
        const boxes = await page.raw.evaluate(
          (selector) =>
            [...document.querySelectorAll(selector)].map((li) => ({
              row: li.getBoundingClientRect().width,
              target: li.querySelector('[data-slot="row-list-target"]')!.getBoundingClientRect()
                .width,
            })),
          within('cl-row-buttons', '[data-slot="row-list-row"]'),
        )
        for (const { row, target } of boxes) expect(target).toBeCloseTo(row, 0)
        // An action-only row is its own tab stop: the ring is the row's edge, clear of the words.
        const inset = await page.raw.evaluate(
          (selector) => {
            const li = document.querySelector(selector)!
            const label = li.querySelector('[data-slot="row-list-label"]')!
            return label.getBoundingClientRect().left - li.getBoundingClientRect().left
          },
          within('cl-row-menu', '[data-slot="row-list-row"]'),
        )
        expect(inset).toBeGreaterThanOrEqual(8 - TOLERANCE)
        expectNoHorizontalOverflow(await page.horizontalOverflow(), 'the row surfaces', viewport)
      })

      test('a one-row RowList at bodyRows 1 is one row tall', async () => {
        const page = await open(viewport)
        const inset = await page.box('inset', within('cl-row-single', '[data-slot="inset"]'))
        const row = await page.box('row', within('cl-row-single', '[data-slot="row-list-row"]'))
        expect(inset.box.height).toBeCloseTo(row.box.height + 24, 0)
      })

      test('a BarList that hides rows says how many show, on one line inside its header', async () => {
        const page = await open(viewport)
        const cue = within('cl-bar-ready', '[data-slot="bar-list-scroll-cue"]')
        expect(await page.raw.textContent(cue)).toBe('5 of 12 shown')
        const card = await page.box('card', within('cl-bar-ready', '[data-slot="card"]'))
        const band = await page.box('band', within('cl-bar-ready', '[data-slot="card-band"]'))
        const note = await page.box('cue', cue)
        const title = await page.box('title', within('cl-bar-ready', '[data-slot="card-band"] p'))
        expect(note.box.right, 'inside the card').toBeLessThanOrEqual(card.box.right + TOLERANCE)
        expect(note.box.height, 'one line').toBeLessThanOrEqual(20)
        expect(note.box.bottom, 'inside the header').toBeLessThanOrEqual(
          band.box.bottom + TOLERANCE,
        )
        expect(title.box.right, 'the title yields to it').toBeLessThanOrEqual(
          note.box.left + TOLERANCE,
        )
        for (const quiet of ['cl-bar-loading', 'cl-bar-error', 'cl-bar-empty', 'cl-bar-short']) {
          expect(
            await page.count(within(quiet, '[data-slot="bar-list-scroll-cue"]')),
            `${quiet} has no cue`,
          ).toBe(0)
        }
      })

      test('a long label truncates and never widens its card', async () => {
        const page = await open(viewport)
        const card = await page.box('card', within('cl-bar-ready', '[data-slot="card"]'))
        const label = await page.box(
          'label',
          within('cl-bar-ready', '[data-slot="bar-list-label"]'),
        )
        expect(label.box.right).toBeLessThanOrEqual(card.box.right + TOLERANCE)
        const truncated = await page.raw.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('[data-slot="bar-list-label"]')].some(
            (el) => el.scrollWidth > el.clientWidth,
          ),
        )
        expect(truncated).toBe(true)
      })

      test('only a row with href is a link and only a row with onClick is a button', async () => {
        const page = await open(viewport)
        expect(await page.count(within('cl-bar-link', 'a[data-slot="bar-list-target"]'))).toBe(1)
        expect(await page.count(within('cl-bar-link', 'button[data-slot="bar-list-target"]'))).toBe(
          1,
        )
        expect(await page.count(within('cl-bar-link', '[data-slot="bar-list-row"]'))).toBe(3)
        // A list whose rows carry neither has no link and no button in it.
        expect(await page.count(within('cl-bar-short', 'a'))).toBe(0)
        expect(await page.count(within('cl-bar-short', 'button'))).toBe(0)
      })

      test('the page has no sideways scroll', async () => {
        const page = await open(viewport)
        expectNoHorizontalOverflow(await page.horizontalOverflow(), 'the list cards', viewport)
      })

      for (const scheme of [undefined, 'dark'] as const) {
        test(`axe finds nothing serious or critical${scheme ? ` in ${scheme}` : ''}, scroller included`, async () => {
          const page = await open(viewport, scheme)
          await page.raw.addScriptTag({ content: axeSource })
          const violations = await page.raw.evaluate(async () => {
            const axe = (
              window as unknown as {
                axe: {
                  run: () => Promise<{
                    violations: {
                      id: string
                      impact: string
                      nodes: { html: string }[]
                    }[]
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
    })
  }
})
