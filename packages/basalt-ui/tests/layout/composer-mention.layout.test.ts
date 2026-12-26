/**
 * The assistant composer's lists in real Chrome, mounted as /ref/assistant mounts them (the block over
 * its demo data): a mention row is picked by a mouse click and by a touch tap and lands in the draft,
 * the `@` button opens the same list, and a model row toggles by click and by tap. The command palette
 * shares the list engine and was probed by hand in the playground build; it needs the shell's router,
 * which this fixture does not mount.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { linguiPlugin } from '../../../../apps/playground/scripts/lingui-bun'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  basaltSource,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const BOX = 'textarea[aria-label="Message"]'
const ROW = '[data-slot="composer-mentions"] [role="option"]'
const MODEL = 'button[aria-label="Models"]'

let html = ''
beforeAll(async () => {
  if (!ready) return
  html = await compileFixtureDocument({
    name: 'composer-mention',
    css: join(import.meta.dirname, 'composer-mention.css'),
    entry: join(
      import.meta.dirname,
      '..',
      '..',
      '..',
      '..',
      'apps',
      'playground',
      'src',
      'recipes',
      'composer-mention-fixture.tsx',
    ),
    plugins: [linguiPlugin, basaltSource],
    theme: 'light',
  })
})

type Pointer = 'coarse' | 'fine'
const cases: readonly { name: string; viewport: Viewport; pointer: Pointer }[] = [
  { name: 'mouse click', viewport: DESKTOP_1440, pointer: 'fine' },
  { name: 'touch tap', viewport: PHONE, pointer: 'coarse' },
]

async function open(viewport: Viewport, pointer: Pointer): Promise<LayoutPage> {
  const page = await openDocument(html, viewport, { pointer })
  await page.raw.waitForSelector(BOX)
  return page
}

const press = (page: LayoutPage, selector: string, pointer: Pointer): Promise<void> =>
  pointer === 'coarse' ? page.raw.tap(selector) : page.raw.click(selector)

/** The draft's text once it equals `text`, or whatever it is after the wait. */
async function draftAs(page: LayoutPage, text: string): Promise<string> {
  await page.raw
    .waitForFunction(
      ([sel, want]) => document.querySelector<HTMLTextAreaElement>(sel!)?.value === want,
      [BOX, text],
      { timeout: 3000 },
    )
    .catch(() => undefined)
  return page.raw.inputValue(BOX)
}

layout('assistant composer lists', () => {
  for (const { name, viewport, pointer } of cases) {
    test(`a mention row picked by ${name} lands in the draft and closes the list`, async () => {
      const page = await open(viewport, pointer)
      await page.raw.click(BOX)
      await page.raw.keyboard.type('Ask @nord')
      await page.raw.waitForSelector(ROW)
      await press(page, `${ROW}:has-text("Nordlager Bearings")`, pointer)
      expect(await draftAs(page, 'Ask @Nordlager Bearings ')).toBe('Ask @Nordlager Bearings ')
      await page.raw.waitForSelector(ROW, { state: 'detached' })
    })

    test(`the @ button's list is picked by ${name}`, async () => {
      const page = await open(viewport, pointer)
      await press(page, 'button[aria-label="Mention"]', pointer)
      await page.raw.waitForSelector(ROW)
      await press(page, `${ROW}:has-text("Voltera Components")`, pointer)
      expect(await draftAs(page, '@Voltera Components ')).toBe('@Voltera Components ')
    })

    test(`a model row toggles by ${name}`, async () => {
      const page = await open(viewport, pointer)
      await press(page, MODEL, pointer)
      await page.raw.waitForSelector('[data-slot="model-picker-content"] [role="option"]')
      await press(
        page,
        '[data-slot="model-picker-content"] [role="option"]:has-text("Swift 2 mini")',
        pointer,
      )
      await page.raw.waitForFunction(
        (sel) => document.querySelector(sel)?.textContent?.includes('3 models'),
        MODEL,
        { timeout: 3000 },
      )
    })
  }
})
