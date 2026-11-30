/**
 * Closing a panel with a dirty form asks, in every panel kind: `Peek` (as the side panel and as the
 * corner panel), `Sheet`, `Dock`, `Dialog` and an `OverlayHost` dialog or sheet, each around a basalt
 * form (`shell-frame` scenario, `guard`). Escape and the close button open `Discard unsaved changes?`
 * in the shell; Keep editing leaves the panel and the typed text where they are, Discard closes it,
 * and a clean form closes at once. The wiring is `src/page/panel-guard.test.tsx`'s.
 *
 * v3 only.
 */
import { acquireShellTarget } from './shell-target'
import { afterAll, describe, expect, test } from 'bun:test'
import type { ShellFrameSpec } from './fixture/v3/scenarios/shell-frame'
import { LAYOUT_TARGET } from './shell-slots'
import { closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { Viewport } from './harness'

acquireShellTarget()
const ready = await initLayoutSuite()

afterAll(closeLayoutSuite)

const layout = ready && LAYOUT_TARGET === 'v3' ? describe : describe.skip

type Frame = NonNullable<ShellFrameSpec['shellFrame']>
const specOf = (shellFrame: Frame): ShellFrameSpec => ({ sections: [], shellFrame })
const WIDE: Viewport = { name: 'wide', width: 1800, height: 1200 }
const QUESTION = '[data-slot="alert-dialog-content"]'
const FIELD = '[data-testid="field-guard"]'
/** The answers by their exact names: `text=Discard` would also match the title `Discard unsaved changes?`. */
const KEEP = `${QUESTION} button >> text="Keep editing"`
const DISCARD = `${QUESTION} button >> text="Discard"`

const PANELS: readonly {
  name: string
  frame: Frame
  panel: string
  close: string
}[] = [
  {
    name: 'peek',
    frame: { guard: 'peek', present: 'peek' },
    panel: '[data-slot="peek"][data-present="peek"]',
    close: '[data-slot="peek"] [data-panel="close"]',
  },
  {
    name: 'corner',
    frame: { guard: 'peek', present: 'corner' },
    panel: '[data-slot="peek"][data-present="corner"]',
    close: '[data-slot="peek"] [data-panel="close"]',
  },
  {
    name: 'sheet',
    frame: { guard: 'sheet' },
    panel: '[data-slot="sheet-content"]',
    close: '[data-slot="sheet-content"] [data-panel="close"]',
  },
  {
    name: 'dock',
    frame: { guard: 'dock' },
    panel: '[data-slot="dock"]',
    close: '[data-slot="dock"] [data-panel="close"]',
  },
  {
    name: 'dialog',
    frame: { guard: 'dialog' },
    panel: '[data-slot="dialog-content"]',
    close: '[data-slot="dialog-content"] [data-slot="dialog-close"]',
  },
  {
    name: 'overlay dialog',
    frame: { guard: 'overlay-dialog' },
    panel: '[data-slot="dialog-content"]',
    close: '[data-slot="dialog-content"] [data-slot="dialog-close"]',
  },
  {
    name: 'overlay sheet',
    frame: { guard: 'overlay-sheet' },
    panel: '[data-slot="sheet-content"]',
    close: '[data-slot="sheet-content"] [data-panel="close"]',
  },
]

type Page = Awaited<ReturnType<typeof openFixture>>

/** Escape from the panel itself: in a field the first Escape of a `Peek` or a `Dock` only leaves the field. */
async function escape(page: Page, panel: string): Promise<void> {
  await page.raw.evaluate((sel) => {
    ;(document.activeElement as HTMLElement | null)?.blur()
    ;(document.querySelector(sel) as HTMLElement).focus()
  }, panel)
  await page.raw.keyboard.press('Escape')
}

const ROUTES: readonly {
  route: string
  run: (page: Page, panel: { panel: string; close: string }) => Promise<void>
}[] = [
  { route: 'Escape', run: (page, { panel }) => escape(page, panel) },
  { route: 'the close button', run: (page, { close }) => page.raw.click(close) },
]

layout('closing a panel with a dirty form asks, in every panel kind at 1800', () => {
  for (const { name, frame, panel, close } of PANELS) {
    for (const { route, run } of ROUTES) {
      test(`${name}: ${route} asks; Keep editing keeps the panel and the text, Discard closes it`, async () => {
        const page = await openFixture(specOf(frame), WIDE)
        await page.raw.waitForSelector(`${panel} ${FIELD}`)
        await page.raw.fill(FIELD, 'Hex bolt M10')

        await run(page, { panel, close })
        await page.raw.waitForSelector(QUESTION)
        expect(await page.count(panel)).toBe(1)

        await page.raw.click(KEEP)
        await page.raw.waitForSelector(QUESTION, { state: 'detached' })
        expect(await page.count(panel)).toBe(1)
        expect(await page.raw.inputValue(FIELD)).toBe('Hex bolt M10')

        await run(page, { panel, close })
        await page.raw.waitForSelector(QUESTION)
        await page.raw.click(DISCARD)
        await page.raw.waitForSelector(panel, { state: 'detached' })
        await page.raw.waitForSelector(QUESTION, { state: 'detached' })
      })

      test(`${name}: ${route} on a clean form closes at once`, async () => {
        const page = await openFixture(specOf(frame), WIDE)
        await page.raw.waitForSelector(`${panel} ${FIELD}`)
        await run(page, { panel, close })
        await page.raw.waitForSelector(panel, { state: 'detached' })
        expect(await page.count(QUESTION)).toBe(0)
      })
    }
  }
})
