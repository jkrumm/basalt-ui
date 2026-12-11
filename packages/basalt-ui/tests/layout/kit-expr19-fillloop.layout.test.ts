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
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const EMPTY_SPEC = { sections: [] } as FixtureSpec
const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }
/** The dense row pitch: one load per px of it. */
const ROW = 32
/** Past the fixture's own bound on a load: only a blocked main thread leaves it unanswered. */
const ANSWER_MS = 15_000
/** How long a page with an idle main thread may take over one frame before it counts as wedged. */
const FRAME_MS = 3_000

let doc: Expr12Document | undefined
beforeAll(async () => {
  doc = await buildExpr12Document('fillloop', 'expr19')
})
afterAll(() => doc?.cleanup())

const open = (): Promise<LayoutPage> =>
  openFixture(EMPTY_SPEC, WIDE, doc?.path ?? '', 'reduce', 'fine')

async function mountLoad(page: LayoutPage, load: Load) {
  const answer = page.raw.evaluate(async (next: Load) => {
    const errors = await (window as unknown as { load: (l: Load) => Promise<string[]> }).load(next)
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
  return Promise.race([answer, silent]).finally(() => clearTimeout(timer))
}

/**
 * Whether the page still draws. A headless Chromium page can stop drawing for good while its timers
 * run and its other pages draw (2 of about 2000 pages on a hosted runner); no load settles there.
 */
const draws = (page: LayoutPage): Promise<boolean> =>
  page.raw.evaluate(
    (ms: number) =>
      new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => resolve(false), ms)
        requestAnimationFrame(() => {
          clearTimeout(timer)
          resolve(true)
        })
      }),
    FRAME_MS,
  )

layout('a DataPanel table in a stretched grid row', () => {
  for (const fill of [true, false]) {
    test(`loads with no update loop (fill: ${fill})`, async () => {
      let page = await open()
      for (let step = 0; step < ROW; step++) {
        // The two reads answer in either order.
        const load: Load = {
          form: 880 + step,
          panelMs: step % 2 === 0 ? 0 : 20,
          formMs: step % 2 === 0 ? 20 : 0,
          fill,
        }
        let result = await mountLoad(page, load)
        // A page that draws nothing says nothing about the panel: the load runs again on a fresh one.
        if (result.errors.length > 0 && !(await draws(page))) {
          await page.raw.context().close()
          page = await open()
          result = await mountLoad(page, load)
        }
        expect(result.errors, `form ${load.form}`).toEqual([])
        // The box stays cut at the whole rows the stretched room holds.
        expect(result.height, `form ${load.form}`).toBeGreaterThan(result.room - ROW - 1)
        expect(result.height, `form ${load.form}`).toBeLessThanOrEqual(result.room + 1)
      }
    }, 60_000)
  }
})
