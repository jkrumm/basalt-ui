/**
 * The page-summary facts line, measured in a real browser: a wrapped line never opens with `·`.
 */
import { describeShell, acquireShellTarget } from './shell-target'
import { afterAll, expect, test } from 'bun:test'
import { S } from './shell-slots'
import type { FixtureSpec } from './fixture/spec'
import { PHONE, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'

acquireShellTarget()
const ready = await initLayoutSuite()

afterAll(closeLayoutSuite)

const specOf = (w37: NonNullable<FixtureSpec['w37']>): FixtureSpec => ({
  sections: [{ label: 'Main', items: [{ key: 'a', label: 'Overview', active: true }] }],
  w37,
})

describeShell(
  ready,
  'PageSummary facts at 390',
  ['page-summary-facts', 'page-summary-fact'],
  () => {
    test('the facts wrap, and the fact that opens a line has its dot outside the clip', async () => {
      const page = await openFixture(specOf({ summary: true }), PHONE)
      const m = await page.raw.evaluate(
        ({ factsSel, factSel }) => {
          const list = document.querySelector<HTMLElement>(factsSel)
          if (!list) throw new Error('LAYOUT: no facts list')
          // The content edge: the list's inline padding sits outside it, inside the clip.
          const left =
            list.getBoundingClientRect().left +
            parseFloat(getComputedStyle(list).paddingInlineStart)
          const facts = [...list.querySelectorAll<HTMLElement>(factSel)]
          const gap = parseFloat(getComputedStyle(list).columnGap)
          return {
            overflowX: getComputedStyle(list).overflowX,
            pad: parseFloat(getComputedStyle(list).paddingInlineStart),
            gap,
            rows: facts.map((f) => {
              const r = f.getBoundingClientRect()
              const dot = getComputedStyle(f, '::before')
              return {
                top: Math.round(r.top),
                left: r.left - left,
                dotInset: parseFloat(dot.insetInlineStart),
              }
            }),
          }
        },
        { factsSel: S('page-summary-facts'), factSel: S('page-summary-fact') },
      )
      const tops = new Set(m.rows.map((r) => r.top))
      expect(tops.size, 'the facts wrap onto at least two lines at 390').toBeGreaterThan(1)
      expect(m.overflowX).toBe('clip')
      // The dot's box is the gap BEFORE its fact: for a fact flush with the list's edge that box is
      // outside the clip (invisible); for every other fact it is the preceding gap (visible).
      for (const r of m.rows) {
        expect(r.dotInset).toBeCloseTo(-m.gap, 1)
        const leading = r.left < 1
        const dotX = r.left + r.dotInset
        if (leading)
          expect(dotX + m.gap / 2 + m.pad, 'a line-leading dot is clipped').toBeLessThanOrEqual(0.5)
        else expect(dotX, 'a mid-line dot sits in the gap').toBeGreaterThanOrEqual(0)
      }
      // Every line has exactly one line-leading fact.
      const leadingPerLine = [...tops].map(
        (t) => m.rows.filter((r) => r.top === t && r.left < 1).length,
      )
      expect(leadingPerLine.every((n) => n === 1)).toBe(true)
    })
  },
)
