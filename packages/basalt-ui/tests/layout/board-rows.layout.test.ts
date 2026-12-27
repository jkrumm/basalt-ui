/**
 * A swimlane board at its narrowest columns: a long meta line wraps, so `shot detect` finds no cut
 * text (`craft-6/cut-text`).
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import {
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  DESKTOP_1440,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'
import { finishMeasurement, measureAnchor } from '../../src/cli/shot/measure'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')

let html = ''

beforeAll(async () => {
  html = await compileFixtureDocument({
    name: 'board-rows',
    css: join(FIXTURE_DIR, 'board-rows.css'),
    entry: join(FIXTURE_DIR, 'board-rows-fixture.tsx'),
    define: DEFINE_PROCESS_ENV,
  })
})

layout('a swimlane board at narrow columns', () => {
  test('a long meta line wraps instead of being cut', async () => {
    const page = await openDocument(html, DESKTOP_1440, { pointer: 'fine' })
    await page.raw.waitForSelector('[data-slot="kanban-meta"]')
    const handle = await page.raw.$('#probe')
    const m = finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
    expect(m.cutText ?? []).toEqual([])
    // Not cut downwards either; a clamped line is named.
    expect(
      await page.raw.evaluate(() =>
        [...document.querySelectorAll('[data-slot="kanban-meta"]')]
          .filter(
            (line) => line.scrollWidth > line.clientWidth || line.scrollHeight > line.clientHeight,
          )
          .map((line) => line.textContent),
      ),
    ).toEqual([])
  })
})
