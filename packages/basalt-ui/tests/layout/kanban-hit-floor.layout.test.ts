/**
 * A KanbanCard's controls reach the 24 px hit floor `shot detect` reads (`craft-6/hit-floor`), 44 px
 * under a coarse pointer: the chips with choices keep their 20 px face and draw the area as an
 * invisible `::after`, the card's own buttons are 28 px.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import {
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  DESKTOP_1440,
  PHONE,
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
    name: 'kanban-hit-floor',
    css: join(FIXTURE_DIR, 'kanban-hit-floor.css'),
    entry: join(FIXTURE_DIR, 'kanban-hit-floor-fixture.tsx'),
    define: DEFINE_PROCESS_ENV,
  })
})

layout("a KanbanCard under the shot detector's hit floor", () => {
  for (const [name, viewport, pointer] of [
    ['fine 1440', DESKTOP_1440, 'fine'],
    ['coarse 390', PHONE, 'coarse'],
  ] as const) {
    test(`${name}: no control is smaller than the floor`, async () => {
      const page = await openDocument(html, viewport, { pointer })
      await page.raw.waitForSelector('[data-slot="kanban-chip"]')
      const handle = await page.raw.$('#probe')
      const m = finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
      expect(m.small ?? []).toEqual([])
    })
  }
})
