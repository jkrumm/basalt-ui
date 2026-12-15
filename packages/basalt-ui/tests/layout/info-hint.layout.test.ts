/**
 * `InfoHint` (docs/v3 primitives) in real Chrome at 1440, 768, 390 and 320: the glyph is a 44 px
 * target on a touch pointer, and its panel opens on a press and stays inside the viewport whether the
 * glyph sits at the left or the right edge. The glyph of a stat card, a chart card and a table column
 * opens by hover, by keyboard focus and by tap. Asserted here because happy-dom has no geometry, no
 * hover and no popover.
 *
 * Self-contained like `tests/browser/ui-base.browser.test.ts`: the fixture CSS is compiled with the Tailwind CLI and
 * the fixture bundled in memory, both inlined into one document.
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
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'info-hint-'))
  const cssOut = join(scratch, 'info-hint.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'info-hint.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0) throw new Error(`info-hint: tailwind failed:\n${css.stderr.toString()}`)
  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'info-hint-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`info-hint: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs.find((o) => o.kind === 'entry-point')!.text()
  // The chart CSS modules come out as sibling artifacts: inline them and the table's tier sheet.
  const moduleCss = (
    await Promise.all(build.outputs.filter((o) => o.path.endsWith('.css')).map((o) => o.text()))
  ).join('\n')
  const tiers = readFileSync(
    join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css'),
    'utf8',
  )
  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>info-hint</title><style>${readFileSync(cssOut, 'utf8')}</style>` +
      `<style>${moduleCss}</style><style>${tiers}</style></head>` +
      `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`,
  )
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(
  viewport: Viewport,
  pointer: 'coarse' | 'fine' = 'coarse',
): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', pointer)
  await page.raw.waitForSelector('[data-slot="info-hint"]')
  await page.settle()
  return page
}

/** The open panels, by their title (an attribute the panel draws) and text: a closed one stays in the document, hidden. */
const OPEN = '[data-info-panel]:popover-open'
const openPanels = (page: LayoutPage): Promise<string[]> =>
  page.raw.evaluate(
    (sel) =>
      [...document.querySelectorAll(sel)].map(
        (el) => `${el.getAttribute('data-title') ?? ''}${el.textContent ?? ''}`,
      ),
    OPEN,
  )
const waitOpen = (page: LayoutPage): Promise<unknown> => page.raw.waitForSelector(OPEN)
const waitClosed = (page: LayoutPage): Promise<unknown> =>
  page.raw.waitForFunction((sel) => document.querySelector(sel) === null, OPEN)

const FRAMES = [
  { frame: 'stat', title: 'Shipped', text: 'Merged pull requests.' },
  { frame: 'chart', title: 'Requests', text: 'Requests served per day.' },
  { frame: 'column', title: 'Cycle', text: 'Median filed to closed over 7 days.' },
] as const
const glyphOf = (frame: string): string => `[data-testid="hint-${frame}"] [data-slot="info-hint"]`

layout('InfoHint', () => {
  for (const { frame, title, text } of FRAMES) {
    describe(`the glyph of a ${frame}`, () => {
      test('hover opens it, the panel holds under the pointer and leaves with it', async () => {
        const page = await open(DESKTOP_1440, 'fine')
        await page.raw.hover(glyphOf(frame))
        await waitOpen(page)
        expect(await openPanels(page)).toEqual([`${title}${text}`])
        // Onto the panel and past the close delay: it stays.
        await page.raw.hover(OPEN)
        await page.raw.waitForTimeout(400)
        expect(await openPanels(page)).toHaveLength(1)
        await page.raw.mouse.move(1, 1)
        await waitClosed(page)
      })

      test('a press on a hovered glyph keeps it open after the pointer leaves', async () => {
        const page = await open(DESKTOP_1440, 'fine')
        await page.raw.hover(glyphOf(frame))
        await waitOpen(page)
        await page.raw.click(glyphOf(frame))
        await page.raw.mouse.move(1, 1)
        await page.raw.waitForTimeout(400)
        expect(await openPanels(page)).toHaveLength(1)
        await page.raw.keyboard.press('Escape')
        await waitClosed(page)
        expect(await page.raw.evaluate(() => location.hash), 'no card link fired').toBe('')
      })

      test('keyboard focus opens it, Escape closes it and moving on leaves it closed', async () => {
        const page = await open(DESKTOP_1440, 'fine')
        // Reached by Tab, as a keyboard reader does: a scripted focus is not always focus-visible.
        await page.raw.focus(glyphOf(frame))
        await page.raw.keyboard.press('Shift+Tab')
        await page.raw.keyboard.press('Tab')
        await waitOpen(page)
        expect(await openPanels(page)).toEqual([`${title}${text}`])
        await page.raw.keyboard.press('Escape')
        await waitClosed(page)
        await page.raw.keyboard.press('Shift+Tab')
        await page.raw.keyboard.press('Tab')
        await waitOpen(page)
        // Onwards: its panel closes. The next stop may be another glyph, which opens its own.
        await page.raw.keyboard.press('Tab')
        await page.raw.waitForFunction(
          ([sel, own]) =>
            [...document.querySelectorAll(sel!)].every((el) => el.textContent !== own),
          [OPEN, `${title}${text}`],
        )
      })

      test('a tap opens it and a tap outside closes it', async () => {
        // A narrow table folds into cards with no header, so the column is tapped on a touch tablet.
        const page = await open(frame === 'column' ? TABLET_768 : PHONE)
        await page.raw.locator(glyphOf(frame)).tap()
        await waitOpen(page)
        expect(await openPanels(page)).toEqual([`${title}${text}`])
        await page.raw.waitForTimeout(400)
        expect(await openPanels(page), 'it stays').toHaveLength(1)
        await page.raw.locator('[data-testid="hint-text"]').tap({ position: { x: 2, y: 2 } })
        await waitClosed(page)
        expect(await page.raw.evaluate(() => location.hash), 'no card link fired').toBe('')
      })
    })
  }

  test('Escape is claimed by a hover-open panel while the focus is elsewhere', async () => {
    const page = await open(DESKTOP_1440, 'fine')
    // What a peek, a record panel or a pinned chart focus listens on: the document and the window.
    await page.raw.evaluate(() => {
      const heard: string[] = []
      ;(window as unknown as { heard: string[] }).heard = heard
      for (const [name, target] of [
        ['document', document],
        ['window', window],
      ] as const) {
        target.addEventListener('keydown', (event) => {
          if ((event as KeyboardEvent).key === 'Escape') heard.push(name)
        })
      }
    })
    const heard = (): Promise<string[]> =>
      page.raw.evaluate(() => (window as unknown as { heard: string[] }).heard)
    const glyph = '[data-testid="hint-text"] [data-slot="info-hint"]'
    await page.raw.hover(glyph)
    await waitOpen(page)
    await page.raw.waitForSelector(`${glyph}[data-popup-open]`)
    expect(await page.raw.evaluate(() => document.activeElement === document.body)).toBe(true)
    await page.raw.keyboard.press('Escape')
    await waitClosed(page)
    expect(await heard(), 'the panel took it').toEqual([])
    await page.raw.waitForSelector(`${glyph}:not([data-popup-open])`)
    await page.raw.keyboard.press('Escape')
    expect(await heard(), 'closed, the key passes').toEqual(['document', 'window'])
  })

  test('on the glyph and its panel the chart drops its cursor and the linked card stays inert', async () => {
    const page = await open(DESKTOP_1440, 'fine')
    const plot = page.raw.locator('[data-testid="hint-chart"] [data-slot="chart-box"]')
    const tip = (): Promise<number> =>
      page.raw.evaluate(
        () =>
          [...document.querySelectorAll('.ts-chart-tooltip')].filter(
            (el) => el.checkVisibility() && (el.textContent ?? '') !== '',
          ).length,
      )
    await plot.hover()
    await page.settle()
    expect(await tip(), 'the plot shows its tooltip').toBeGreaterThan(0)
    await page.raw.hover(glyphOf('chart'))
    await waitOpen(page)
    await page.raw.hover(OPEN)
    await page.settle()
    expect(await tip(), 'no tooltip behind the panel').toBe(0)
    await page.raw.hover(glyphOf('stat'))
    await page.raw.waitForFunction(
      (sel) => document.querySelector(sel)?.getAttribute('data-title') === 'Shipped',
      OPEN,
    )
    await page.raw.click(OPEN)
    expect(await page.raw.evaluate(() => location.hash), 'a click in the panel').toBe('')
    expect(await openPanels(page)).toHaveLength(1)
  })

  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      test('on a touch pointer the glyph answers a press 10 px outside its 24 px box', async () => {
        const page = await open(viewport)
        const hit = await page.raw.evaluate(() => {
          const el = document.querySelector<HTMLElement>(
            '[data-testid="hint-text"] [data-slot="info-hint"]',
          )!
          const r = el.getBoundingClientRect()
          const at = (x: number, y: number) => document.elementFromPoint(x, y) === el
          return {
            size: [r.width, r.height],
            below: at(r.left + r.width / 2, r.bottom + 9),
            beyond: at(r.left + r.width / 2, r.bottom + 12),
          }
        })
        expect(hit.size).toEqual([24, 24])
        expect(hit.below, 'the extended target').toBe(true)
        expect(hit.beyond, 'no further').toBe(false)
      })

      for (const key of ['Enter', 'Space']) {
        test(`${key} closes the panel focus opened once pressed twice, and Escape does too`, async () => {
          const page = await open(viewport)
          const glyph = '[data-testid="hint-text"] [data-slot="info-hint"]'
          await page.raw.focus(glyph)
          await page.raw.keyboard.press('Shift+Tab')
          await page.raw.keyboard.press('Tab')
          await waitOpen(page)
          // The first press keeps the peek, the second closes, the third opens again.
          await page.raw.keyboard.press(key)
          expect(await openPanels(page)).toHaveLength(1)
          await page.raw.keyboard.press(key)
          await waitClosed(page)
          await page.raw.keyboard.press(key)
          await waitOpen(page)
          await page.raw.keyboard.press('Escape')
          await waitClosed(page)
        })
      }

      for (const edge of ['left', 'right']) {
        test(`the panel opened at the ${edge} edge stays inside the viewport`, async () => {
          const page = await open(viewport)
          await page.raw.click(`[data-testid="hint-${edge}"] [data-slot="info-hint"]`)
          await waitOpen(page)
          await page.settle()
          const box = await page.raw.evaluate((sel) => {
            const r = document.querySelector<HTMLElement>(sel)!.getBoundingClientRect()
            return { left: r.left, right: r.right, width: r.width, inner: window.innerWidth }
          }, OPEN)
          expect(box.left).toBeGreaterThanOrEqual(0)
          expect(box.right).toBeLessThanOrEqual(box.inner)
          expect(box.width).toBeLessThanOrEqual(320)
        })
      }
    })
  }
})

layout('the info glyph of a footer fact sits above a stretched link', () => {
  for (const frame of ['hint-foot', 'hint-link'] as const) {
    test(`${frame}: each footer glyph's centre hit-tests to the glyph`, async () => {
      const page = await open(DESKTOP_1440, 'fine')
      const hits = await page.raw.evaluate((testid: string) => {
        const glyphs = [
          ...document.querySelectorAll<HTMLElement>(
            `[data-testid="${testid}"] [data-slot$="-footer"] [data-slot="info-hint"]`,
          ),
        ]
        if (glyphs.length === 0) throw new Error(`LAYOUT: no footer glyph in ${testid}`)
        return glyphs.map((glyph) => {
          const r = glyph.getBoundingClientRect()
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          return top !== null && (top === glyph || glyph.contains(top))
        })
      }, frame)
      expect(hits.length, `${frame}: every footer glyph is checked`).toBe(
        frame === 'hint-link' ? 2 : 1,
      )
      expect(hits, `${frame}: each footer glyph is the topmost element at its centre`).toEqual(
        hits.map(() => true),
      )
    })
  }
})

layout('the info mark of a table header', () => {
  test('the mark is centred on its label, beside a two-line header', async () => {
    const page = await open(DESKTOP_1440, 'fine')
    const centres = await page.raw.evaluate(() => {
      const glyph = document.querySelector<HTMLElement>(
        '[data-testid="hint-column"] [data-slot="info-hint"]',
      )
      if (glyph === null) throw new Error('LAYOUT: no header info mark')
      const label = glyph.parentElement?.querySelector<HTMLElement>('button')
      if (label === undefined || label === null) throw new Error('LAYOUT: no header label')
      const g = glyph.getBoundingClientRect()
      const l = label.getBoundingClientRect()
      return { glyph: g.top + g.height / 2, label: l.top + l.height / 2 }
    })
    expect(
      Math.abs(centres.glyph - centres.label),
      'glyph centre minus label centre',
    ).toBeLessThanOrEqual(1)
  })
})
