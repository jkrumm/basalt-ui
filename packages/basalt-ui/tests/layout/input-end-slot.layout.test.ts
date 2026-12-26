/**
 * An `Input` with an `end` slot in real Chrome (Issue 9426): the value stops before the slot, ends in an
 * ellipsis while the field is not focused, and clips again on focus so it scrolls. happy-dom has no
 * geometry.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  DESKTOP_1440,
  bundleFixture,
  closeLayoutSuite,
  compileSheet,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''

beforeAll(async () => {
  const sheet = compileSheet('input-end-slot', join(FIXTURE_DIR, 'input-end-slot.css'))
  const { js } = await bundleFixture({
    name: 'input-end-slot',
    entry: join(FIXTURE_DIR, 'input-end-slot-fixture.tsx'),
    define: DEFINE_PROCESS_ENV,
  })
  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<style>${sheet}</style></head>` +
      `<body><div id="root"></div><script type="module">${js}</script></body></html>`,
  )
})

type Field = { textEnd: number; slotStart: number; overflow: string; overflows: boolean }

const field = (page: LayoutPage, label: string): Promise<Field> =>
  page.raw.evaluate((name) => {
    const input = document.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)!
    const slot = input.parentElement!.lastElementChild!
    const style = getComputedStyle(input)
    const content = slot.firstElementChild ?? slot
    const range = document.createRange()
    range.selectNodeContents(slot)
    return {
      textEnd: input.getBoundingClientRect().right - Number.parseFloat(style.paddingRight),
      slotStart: (content === slot ? range : content).getBoundingClientRect().left,
      overflow: style.textOverflow,
      overflows: input.scrollWidth > input.clientWidth,
    }
  }, label)

layout('Input with an end slot', () => {
  for (const label of ['Invite link', 'Timeout']) {
    test(`${label}: the value stops before the slot and ends in an ellipsis until focus`, async () => {
      const page = await openFixture(EMPTY_SPEC, DESKTOP_1440, documentPath)
      try {
        const rest = await field(page, label)
        expect(rest.overflows).toBe(true)
        expect(rest.textEnd).toBeLessThanOrEqual(rest.slotStart)
        // The gap follows the slot: 6 px, plus the 10 px a button keeps as touch reach.
        expect(rest.slotStart - rest.textEnd).toBeLessThanOrEqual(16)
        expect(rest.overflow).toBe('ellipsis')

        await page.raw.focus(`input[aria-label="${label}"]`)
        expect((await field(page, label)).overflow).toBe('clip')
      } finally {
        await page.raw.close()
      }
    })
  }
})
