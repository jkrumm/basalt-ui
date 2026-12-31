/**
 * What `AppShell chrome="native-overlay"` changes beyond its geometry, in real Chrome with the real
 * Tailwind output: the arrow cursor, the system's scrollbars and the look of a window in the back. Each
 * rule has one case under `native-overlay` and one in the web build, which stays as it was.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { ShellChrome } from '../../src/shell/contract'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'shell-mac-feel',
      css: join(import.meta.dirname, 'shell-mac-feel.css'),
      entry: join(import.meta.dirname, 'shell-mac-feel-fixture.tsx'),
    }),
  )
})

async function open(chrome: ShellChrome): Promise<LayoutPage> {
  const spec = { sections: [], chrome } as FixtureSpec
  const page = await openFixture(spec, DESKTOP_1440, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="board"] [data-slot="board-item"][draggable="true"]')
  await page.settle()
  return page
}

/** One computed property of the first element `selector` matches, under the mouse where `hover` asks. */
async function styleOf(
  page: LayoutPage,
  selector: string,
  property: 'cursor' | 'color' | 'background-color' | 'scrollbar-width' | 'scrollbar-gutter',
  hover = false,
): Promise<string> {
  // Forced: a disabled button takes no pointer events, and its own computed cursor is still the answer.
  if (hover) await page.raw.hover(selector, { force: true })
  return page.raw.evaluate(
    ([sel, name]) => {
      const el = document.querySelector(sel as string)
      if (el === null) throw new Error(`no element for ${sel}`)
      return getComputedStyle(el).getPropertyValue(name as string)
    },
    [selector, property],
  )
}

const TREE_ROW = '[data-testid="tree"] [role="treeitem"]'
const HANDLE = '[data-testid="sortable"] button'
const CARD = '[data-testid="board"] [data-slot="board-item"]'
const RESIZE = '[data-slot="shell-rail"] [role="separator"]'
const SCROLL = '[data-testid="scroll"]'
const HIDDEN = '[data-slot="segmented"] [class*="scrollbar-width:none"]'

/** `[name, selector, web, native]`: every case hovers, as a reader's mouse would. */
const CURSORS: [string, string, string, string][] = [
  ['a button', '[data-testid="content-primary"]', 'pointer', 'default'],
  ['a rail row', '[data-slot="shell-rail"] a[href]', 'default', 'default'],
  ['a tree row', TREE_ROW, 'pointer', 'default'],
  ['a sortable handle', HANDLE, 'grab', 'default'],
  ['a kanban card', CARD, 'grab', 'default'],
  ['a disabled button', '[data-testid="disabled"]', 'not-allowed', 'default'],
  ['a link inside the app', '[data-testid="link-internal"]', 'pointer', 'default'],
  ['a link to a new tab', '[data-testid="link-blank"]', 'pointer', 'pointer'],
  ['a link to another origin', '[data-testid="link-origin"]', 'pointer', 'pointer'],
  ['a text field', '[data-testid="input"]', 'text', 'text'],
  ['a resize edge', RESIZE, 'ew-resize', 'ew-resize'],
]

/** Puts the window in the back or in front, the way the browser reports it. */
async function setFocus(page: LayoutPage, focused: boolean): Promise<void> {
  await page.raw.evaluate((on) => {
    document.hasFocus = () => on
    window.dispatchEvent(new Event(on ? 'focus' : 'blur'))
  }, focused)
  // The colors transition: read them only once nothing is moving.
  await page.raw.waitForFunction(() => document.getAnimations().length === 0)
}

const colors = async (page: LayoutPage): Promise<Record<string, string>> => ({
  title: await styleOf(page, '[data-slot="shell-header"]', 'color'),
  rail: await styleOf(page, '[data-slot="shell-rail"] a[href]', 'color'),
  fill: await styleOf(
    page,
    '[data-slot="shell-header"] [data-slot="button"][class*="bg-primary"]',
    'background-color',
  ),
  mark: await styleOf(page, '[data-slot="shell-brand-zone"] [class*="bg-primary"]', 'color'),
  content: await styleOf(page, '[data-testid="content"]', 'color'),
  contentFill: await styleOf(page, '[data-testid="content-primary"]', 'background-color'),
})

layout('the cursor', () => {
  for (const [name, selector, web, native] of CURSORS) {
    test(`${name} shows ${native} under native-overlay`, async () => {
      const page = await open('native-overlay')
      expect(await styleOf(page, selector, 'cursor', true)).toBe(native)
    })
    test(`${name} shows ${web} on the web`, async () => {
      const page = await open('web')
      expect(await styleOf(page, selector, 'cursor', true)).toBe(web)
    })
  }
})

layout('the scrollbars', () => {
  test("under native-overlay a part's bar and gutter are the system's", async () => {
    const page = await open('native-overlay')
    expect(await styleOf(page, SCROLL, 'scrollbar-width')).toBe('auto')
    expect(await styleOf(page, SCROLL, 'scrollbar-gutter')).toBe('auto')
    expect(await styleOf(page, 'body', 'scrollbar-width')).toBe('auto')
    expect(await styleOf(page, HIDDEN, 'scrollbar-width')).toBe('none')
  })

  test('on the web they stay thin with their gutter', async () => {
    const page = await open('web')
    expect(await styleOf(page, SCROLL, 'scrollbar-width')).toBe('thin')
    expect(await styleOf(page, SCROLL, 'scrollbar-gutter')).toBe('stable')
    expect(await styleOf(page, 'body', 'scrollbar-width')).toBe('thin')
    expect(await styleOf(page, HIDDEN, 'scrollbar-width')).toBe('none')
  })
})

layout('a window in the back', () => {
  test('under native-overlay the title row and the rail go faint and lose a fill', async () => {
    const page = await open('native-overlay')
    const front = await colors(page)
    await setFocus(page, false)
    await page.settle()
    const back = await colors(page)
    const faint = await page.raw.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('span'))
      probe.style.color = 'var(--basalt-ink-faint)'
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    })
    expect(back['title']).toBe(faint)
    expect(back['rail']).toBe(faint)
    expect(back['fill']).toBe('rgba(0, 0, 0, 0)')
    expect(front['fill']).not.toBe(back['fill'])
    expect(back['mark']).toBe(front['mark'])
    expect(back['content']).toBe(front['content'])
    expect(back['contentFill']).toBe(front['contentFill'])
    await setFocus(page, true)
    await page.settle()
    expect(await colors(page)).toEqual(front)
  })

  test('on the web nothing changes', async () => {
    const page = await open('web')
    const front = await colors(page)
    await setFocus(page, false)
    await page.settle()
    expect(await colors(page)).toEqual(front)
  })
})
