/** The wide command palette in real Chrome: its two columns start at one top. */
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
const DESKTOP_1280 = { name: 'expanded', width: 1280, height: 800 }

let html = ''

beforeAll(async () => {
  html = await compileFixtureDocument({
    name: 'palette-preview',
    css: join(FIXTURE_DIR, 'palette-preview.css'),
    entry: join(FIXTURE_DIR, 'palette-preview-fixture.tsx'),
    define: DEFINE_PROCESS_ENV,
  })
})

layout('command palette with a preview', () => {
  test("the pane's first line is level with the first group heading", async () => {
    const page = await openDocument(html, DESKTOP_1280, { pointer: 'fine' })
    await page.raw.waitForSelector('[data-slot="command-palette-preview"] p')
    await page.settle()
    const tops = (await page.raw.evaluate(() => {
      const textTop = (selector: string): number => {
        const range = document.createRange()
        range.selectNodeContents(document.querySelector(selector)!)
        return range.getClientRects()[0]!.top
      }
      return {
        heading: textTop('[data-name="option-group-label"]'),
        pane: textTop('[data-slot="command-palette-preview"] p'),
      }
    })) as { heading: number; pane: number }
    expect(Math.abs(tops.pane - tops.heading)).toBeLessThanOrEqual(2)
  })
})
