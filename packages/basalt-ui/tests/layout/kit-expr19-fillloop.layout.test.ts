/**
 * The whole-rows measure of a stretched `DataPanel` converges: where a row ended exactly on the box's
 * edge it flipped between the stretched and the declared height until React threw #185. The neighbour's
 * height walks one whole row pitch, so one load of each walk lands on that edge.
 * Fixture: `fixture/kit-expr19-fillloop-fixture.tsx`.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { buildExpr12Document } from './expr12-support'
import type { Expr12Document } from './expr12-support'
import type { Load } from './fixture/kit-expr19-fillloop-fixture'
import type { FixtureSpec } from './fixture/spec'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const EMPTY_SPEC = { sections: [] } as FixtureSpec
const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }
/** The dense row pitch: one load per px of it. */
const ROW = 32
/** Past the fixture's own bound on a load: only a blocked main thread leaves it unanswered. */
const ANSWER_MS = 15_000

let doc: Expr12Document | undefined
beforeAll(async () => {
  doc = await buildExpr12Document('fillloop', 'expr19')
})
afterAll(() => doc?.cleanup())

layout('a DataPanel table in a stretched grid row', () => {
  for (const fill of [true, false]) {
    test(`loads with no update loop (fill: ${fill})`, async () => {
      const page = await openFixture(EMPTY_SPEC, WIDE, doc?.path ?? '', 'reduce', 'fine')
      for (let step = 0; step < ROW; step++) {
        // The two reads answer in either order.
        const load: Load = {
          form: 880 + step,
          panelMs: step % 2 === 0 ? 0 : 20,
          formMs: step % 2 === 0 ? 20 : 0,
          fill,
        }
        const answer = page.raw.evaluate(async (next: Load) => {
          const errors = await (window as unknown as { load: (l: Load) => Promise<string[]> }).load(
            next,
          )
          const box = document.querySelector('[data-slot="data-panel-rows"]')
          const room = box?.parentElement?.getBoundingClientRect().height ?? 0
          return { errors, room, height: box?.getBoundingClientRect().height ?? 0 }
        }, load)
        let timer: ReturnType<typeof setTimeout> | undefined
        const silent = new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`form ${load.form}: no answer in ${ANSWER_MS} ms`)),
            ANSWER_MS,
          )
        })
        const result = await Promise.race([answer, silent]).finally(() => clearTimeout(timer))
        expect(result.errors, `form ${load.form}`).toEqual([])
        // The box stays cut at the whole rows the stretched room holds.
        expect(result.height, `form ${load.form}`).toBeGreaterThan(result.room - ROW - 1)
        expect(result.height, `form ${load.form}`).toBeLessThanOrEqual(result.room + 1)
      }
    }, 60_000)
  }
})
