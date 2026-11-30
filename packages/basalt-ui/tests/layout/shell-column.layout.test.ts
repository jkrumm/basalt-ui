/**
 * The section column and the top layout in a real browser, on the shell-frame scenario:
 *
 * - a column item's page opens its item's column between the rail and the surface: 224 wide from
 *   `md` up, beside a 240 / 64 rail, and 0 on a phone, where the section bar holds the nav;
 * - the column's footer sits at its foot, and nothing overflows sideways;
 * - the top layout has no rail column: the surface starts at the window's edge (less the panel
 *   inset), the header carries the nav row from `md` up and the phone keeps its section bar.
 */
import { acquireShellTarget } from './shell-target'
import { afterAll, describe, expect, test } from 'bun:test'
import { providedSlots } from './fixture/v3/registry'
import type { ShellFrameSpec } from './fixture/v3/scenarios/shell-frame'
import { LAYOUT_TARGET } from './shell-slots'
import {
  DESKTOP_1440,
  LAPTOP_1024,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openFixture,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

acquireShellTarget()
const ready = await initLayoutSuite()

afterAll(closeLayoutSuite)

const runnable =
  ready &&
  LAYOUT_TARGET === 'v3' &&
  ['shell-column', 'shell-top-nav', 'shell-surface'].every((name) => providedSlots().has(name))
const layout = runnable ? describe : describe.skip

const specOf = (nav: 'column' | 'top'): ShellFrameSpec => ({
  sections: [],
  shellFrame: { nav, frame: 'flush' },
})

/** The boxes the two forms are measured by: `null` for a part not drawn (or display none). */
async function boxesOf(p: LayoutPage) {
  return p.raw.evaluate(() => {
    const box = (selector: string) => {
      const el = document.querySelector<HTMLElement>(selector)
      if (el === null) return null
      const r = el.getBoundingClientRect()
      if (r.width === 0 && r.height === 0) return null
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width }
    }
    return {
      rail: box('[data-slot="shell-rail"]'),
      column: box('[data-slot="shell-column"]'),
      footer: box('[data-slot="shell-column-footer"]'),
      surface: box('[data-slot="shell-surface"]'),
      header: box('[data-slot="shell-header"]'),
      topNav: box('[data-slot="shell-top-nav"]'),
      phoneBar: box('[data-slot="shell-phone-bar"]'),
      docX: document.documentElement.scrollWidth - window.innerWidth,
      viewport: window.innerWidth,
      height: window.innerHeight,
    }
  })
}

const COLUMN: readonly { viewport: Viewport; rail: number; column: number }[] = [
  { viewport: DESKTOP_1440, rail: 240, column: 224 },
  { viewport: LAPTOP_1024, rail: 64, column: 224 },
  { viewport: PHONE, rail: 0, column: 0 },
]

layout('section column — real layout', () => {
  for (const { viewport, rail, column } of COLUMN) {
    test(`${viewport.name} ${viewport.width}: rail ${rail}, column ${column}, surface beside them`, async () => {
      const p = await openFixture(specOf('column'), viewport)
      const b = await boxesOf(p)
      expect(b.docX).toBe(0)
      expect(b.rail?.width ?? 0).toBeCloseTo(rail, 0)
      expect(b.column?.width ?? 0).toBeCloseTo(column, 0)
      expect(b.surface?.left ?? -1).toBeCloseTo(rail + column, 0)
      if (column > 0) {
        expect(b.column?.left ?? -1).toBeCloseTo(rail, 0)
        // The footer closes the column at its foot.
        expect(b.footer?.bottom ?? 0).toBeCloseTo(b.column?.bottom ?? -1, 0)
        // The column sits under the header strip, as the surface does.
        expect(b.column?.top ?? 0).toBeCloseTo(b.header?.bottom ?? -1, 0)
      } else {
        expect(b.phoneBar).not.toBeNull()
      }
    })
  }
})

layout('top layout — real layout', () => {
  for (const viewport of [DESKTOP_1440, LAPTOP_1024]) {
    test(`${viewport.name} ${viewport.width}: no rail, the nav row in the header`, async () => {
      const p = await openFixture(specOf('top'), viewport)
      const b = await boxesOf(p)
      expect(b.docX).toBe(0)
      expect(b.rail).toBeNull()
      expect(b.surface?.left ?? -1).toBeCloseTo(0, 0)
      expect(b.header?.left ?? -1).toBeCloseTo(0, 0)
      expect(b.header?.width ?? 0).toBeCloseTo(b.viewport, 0)
      expect(b.topNav).not.toBeNull()
      expect(b.topNav?.top ?? -1).toBeGreaterThanOrEqual(b.header?.top ?? 0)
      expect(b.topNav?.bottom ?? 0).toBeLessThanOrEqual((b.header?.bottom ?? 0) + 0.5)
    })
  }

  test('phone: the section bar holds the nav and the header row has none', async () => {
    const p = await openFixture(specOf('top'), PHONE)
    const b = await boxesOf(p)
    expect(b.docX).toBe(0)
    expect(b.topNav).toBeNull()
    expect(b.phoneBar).not.toBeNull()
  })
})
