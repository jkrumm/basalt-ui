/**
 * The toast viewport (docs/v3/concepts/state-persistence-forms.md section 9) at 1800x1200 and
 * 390x844: the real `ToastHost` and `notify` in Chrome. Asserted here because happy-dom has no
 * geometry or print media: the viewport is a named region in the top layer, inside the viewport on both
 * sizes, a notification sent before the host mounted shows (S5), an error mirrors into
 * `role=alert`, the viewport is `print:hidden` under print media, axe finds nothing serious, and a
 * toast never takes focus.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import { axeViolations } from '../browser/axe'
import {
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  PHONE,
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
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const DESKTOP: Viewport = { name: 'desktop 1800', width: 1800, height: 1200 }
const VIEWPORTS: Viewport[] = [DESKTOP, PHONE]
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const VIEWPORT = '[data-slot="toast-region"]'

let documentPath = ''
let axeSource = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'toast-viewport',
      css: join(FIXTURE_DIR, 'toast-viewport.css'),
      entry: join(FIXTURE_DIR, 'toast-viewport-fixture.tsx'),
      define: DEFINE_PROCESS_ENV,
    }),
  )
  axeSource = readFileSync(join(REPO_ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
})

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="tv-error"]')
  await page.raw.waitForSelector('[data-slot="toast"]')
  await page.settle()
  return page
}

const press = async (page: LayoutPage, id: string): Promise<void> => {
  await page.raw.evaluate((testid) => {
    document.querySelector<HTMLElement>(`[data-testid="${testid}"]`)?.click()
  }, id)
  await page.settle()
}

layout('toast viewport', () => {
  for (const viewport of VIEWPORTS) {
    describe(`${viewport.name} ${viewport.width}`, () => {
      test('a notification sent before the host mounted is shown (S5)', async () => {
        const page = await open(viewport)
        const text = await page.raw.evaluate(
          (sel) => document.querySelector(sel)?.textContent ?? '',
          VIEWPORT,
        )
        expect(text).toContain('Sent before the host mounted.')
      })

      test('the viewport is a named region in the top layer, inside the viewport, no sideways scroll', async () => {
        const page = await open(viewport)
        await press(page, 'tv-error')
        const info = await page.raw.evaluate((sel) => {
          const el = document.querySelector(sel)!
          const r = el.getBoundingClientRect()
          return {
            role: el.getAttribute('role'),
            topLayer: el.matches(':popover-open'),
            label: el.getAttribute('aria-label'),
            left: r.left,
            right: r.right,
            bottom: r.bottom,
            innerHeight: window.innerHeight,
            scrollWidth: document.documentElement.scrollWidth,
          }
        }, VIEWPORT)
        expect(info.role).toBe('region')
        expect(info.topLayer).toBe(true)
        expect(info.label).toBe('Notifications')
        expect(info.left).toBeGreaterThanOrEqual(-0.5)
        expect(info.right).toBeLessThanOrEqual(page.viewport.width + 0.5)
        expect(info.bottom).toBeLessThanOrEqual(info.innerHeight + 0.5)
        expect(info.scrollWidth).toBeLessThanOrEqual(page.viewport.width)
      })

      test('an error mirrors into role=alert and no toast takes focus', async () => {
        const page = await open(viewport)
        await press(page, 'tv-error')
        // UI SDK writes its own live region a moment after the toast renders.
        await page.raw.waitForFunction(() =>
          document.querySelector('[role="alert"]')?.textContent?.includes('Upload failed'),
        )
        const state = await page.raw.evaluate(() => ({
          alert: document.querySelector('[role="alert"]')?.textContent ?? '',
          focus: document.activeElement?.closest('[data-slot^="toast"]') !== null,
        }))
        expect(state.alert).toContain('Upload failed')
        expect(state.focus).toBe(false)
      })

      test('the viewport is hidden under print media', async () => {
        const page = await open(viewport)
        await press(page, 'tv-success')
        await page.raw.emulateMedia({ media: 'print' })
        const display = await page.raw.evaluate(
          (sel) => getComputedStyle(document.querySelector(sel)!).display,
          VIEWPORT,
        )
        expect(display).toBe('none')
      })

      test('axe finds nothing serious or critical with toasts showing', async () => {
        const page = await open(viewport)
        await press(page, 'tv-error')
        await press(page, 'tv-undo')
        const violations = await axeViolations(page, axeSource)
        expect(
          violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html).join(' | ')}`),
        ).toEqual([])
      })

      test('axe finds nothing serious or critical with one error toast alone', async () => {
        const page = await open(viewport)
        await page.raw.evaluate(() => {
          document.querySelector<HTMLElement>('[data-slot="toast-close"]')?.click()
        })
        await page.raw.waitForSelector('[data-slot="toast"]', { state: 'detached' })
        await press(page, 'tv-error')
        const violations = await axeViolations(page, axeSource)
        expect(
          violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html).join(' | ')}`),
        ).toEqual([])
        expect(await page.count('[data-slot="toast"]')).toBe(1)
      })

      test('a centred stack stands in the middle and above a composer at the foot', async () => {
        const page = await open(viewport)
        await press(page, 'tv-center')
        await press(page, 'tv-success')
        await page.raw.waitForSelector('[data-slot="composer"]')
        await page.settle()
        const info = await page.raw.evaluate(() => {
          const composer = document.querySelector('[data-slot="composer"]')!.getBoundingClientRect()
          const boxes = [...document.querySelectorAll('[data-slot="toast"]')].map((el) =>
            el.getBoundingClientRect(),
          )
          return {
            composerTop: composer.top,
            bottom: Math.max(...boxes.map((b) => b.bottom)),
            middle: (boxes[0]!.left + boxes[0]!.right) / 2,
            width: window.innerWidth,
          }
        })
        expect(info.bottom).toBeLessThanOrEqual(info.composerTop)
        expect(Math.abs(info.middle - info.width / 2)).toBeLessThanOrEqual(1)
      })

      test('adding, replacing and closing toasts shift no layout (CLS)', async () => {
        const page = await open(viewport)
        await page.raw.evaluate(() => {
          type Shift = { value: number; sources: string[] }
          const shifts: Shift[] = []
          ;(window as unknown as { layoutShifts: Shift[] }).layoutShifts = shifts
          new PerformanceObserver((list) => {
            for (const raw of list.getEntries()) {
              const entry = raw as unknown as {
                value: number
                hadRecentInput: boolean
                sources: { node: Element | null }[]
              }
              if (entry.hadRecentInput) continue
              shifts.push({
                value: entry.value,
                sources: entry.sources.map(
                  (s) => s.node?.getAttribute('data-slot') ?? s.node?.nodeName ?? 'none',
                ),
              })
            }
          }).observe({ type: 'layout-shift', buffered: false })
        })
        await press(page, 'tv-error')
        await press(page, 'tv-keyed')
        await press(page, 'tv-keyed')
        await page.raw.evaluate(() => {
          document.querySelector<HTMLElement>('[data-slot="toast-close"]')?.click()
        })
        await page.settle()
        const shifts = await page.raw.evaluate(
          () => (window as unknown as { layoutShifts: unknown[] }).layoutShifts,
        )
        expect(shifts).toEqual([])
      })
    })
  }
})
