/**
 * A board's lanes on a 1500 px page in a real engine: few lanes grow past 18 rem and fill the width.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import {
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')

let html = ''

beforeAll(async () => {
  html = await compileFixtureDocument({
    name: 'board-fill',
    css: join(FIXTURE_DIR, 'board-fill.css'),
    entry: join(FIXTURE_DIR, 'board-fill-fixture.tsx'),
    define: DEFINE_PROCESS_ENV,
  })
})

layout('a Board on a 1500 px page', () => {
  test('three lanes fill the width, six share it without scrolling', async () => {
    const page = await openDocument(html, { name: '1500', width: 1500, height: 900 })
    await page.raw.waitForSelector('[data-slot="board-column"]')
    const boards = await page.raw.evaluate(() =>
      [3, 6].map((count) => {
        const root = document.querySelector<HTMLElement>(
          `[data-testid="board-${count}"] [data-slot="board"]`,
        )!
        const lanes = [...root.querySelectorAll('[data-slot="board-column"]')].map((lane) =>
          lane.getBoundingClientRect(),
        )
        const box = root.getBoundingClientRect()
        const scroller = root.querySelector<HTMLElement>('[data-slot="scroll-area"]')!
        return {
          rest: box.right - lanes.at(-1)!.right,
          widest: Math.max(...lanes.map((lane) => lane.width)),
          overflow: scroller.scrollWidth - scroller.clientWidth,
        }
      }),
    )
    for (const board of boards) {
      expect(board.rest).toBeLessThanOrEqual(1)
      expect(board.overflow).toBe(0)
    }
    expect(boards[0]!.widest).toBeGreaterThan(400)
  })
})
