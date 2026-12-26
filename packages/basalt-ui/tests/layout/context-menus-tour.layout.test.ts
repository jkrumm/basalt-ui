/**
 * Every part that shows a record or an object of the app opens our menu (rc-context-menus): on the
 * playground's pages, one object of each part is right-clicked at 1440 and long-pressed at 390, and
 * the menu lists the object's actions and the standard items that apply to it. Prose, a text field
 * and a Shift right click keep the browser's menu.
 *
 * It serves `apps/playground/dist`, which `make check` and CI build before the layout suite.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import type { LayoutPage, Viewport } from './harness'
import { BUILD_BUDGET_MS, servePlayground } from './playground-dist'
import type { PlaygroundServer } from './playground-dist'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip
afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const DESKTOP: Viewport = { name: 'desktop', width: 1440, height: 900 }
const PHONE: Viewport = { name: 'phone', width: 390, height: 844 }

let server: PlaygroundServer | undefined

beforeAll(() => {
  if (ready) server = servePlayground('context-menus')
}, BUILD_BUDGET_MS)

afterAll(() => server?.stop())

type Part = {
  name: string
  path: string
  /** The object that is clicked: the first match. */
  object: string
  /** Menu items the object's menu must hold: its actions, then the standard ones. */
  items: readonly string[]
  /** A part the phone does not draw (the rail, a table's head) has no long press there. */
  desktopOnly?: boolean
}

const LINK_ITEMS = ['Open', 'Open in new tab', 'Copy link']

const PARTS: readonly Part[] = [
  {
    name: 'schedule event',
    path: '/ref/schedule',
    object: '[data-slot="schedule-event"]:visible',
    items: ['Copy summary', ...LINK_ITEMS],
  },
  {
    name: 'event list row',
    path: '/kit/states',
    object: '[data-slot="event-list-row"]',
    items: ['Show the deploy', 'Copy summary'],
  },
  {
    name: 'row list row',
    path: '/kit/states',
    object: '[data-slot="row-list-row"]',
    items: ['Mark reviewed', ...LINK_ITEMS],
  },
  {
    name: 'bar list row',
    path: '/kit/states',
    object: '[data-slot="bar-list-row"]',
    items: ['Roll back', 'Open', 'Copy value'],
  },
  {
    name: 'tab',
    path: '/kit/states',
    object: '[aria-label="Service notes"] [data-slot="tabs-trigger"]',
    items: ['Close', 'Open', 'Close others'],
  },
  {
    name: 'table row cell',
    path: '/table',
    object: '[data-slot="table-root"] tbody [data-slot="table-row"] [data-column="payee"]',
    items: ['Make rule', 'Open', 'Copy value'],
  },
  {
    name: 'table column header',
    path: '/table',
    object: '[data-slot="table-root"] thead th[data-kind="text"]',
    items: ['Sort ascending', 'Hide column', 'Reset column'],
    desktopOnly: true,
  },
  {
    name: 'gallery card',
    path: '/ref/parts?ref-parts.layout=gallery',
    object: '[data-slot="table-gallery-card"]',
    items: ['Open'],
  },
  {
    name: 'board card',
    path: '/kit/board',
    // A phone draws the active stage alone: the other columns' cards are in the DOM, hidden.
    object: '[data-slot="kanban-card"]:visible',
    items: ['Move down'],
  },
  {
    name: 'chart card',
    path: '/charts',
    // The deepest card with a menu: the frame around the page is a card surface too.
    object: '[data-surface="card"]:has([data-slot="stat-menu"]):not(:has([data-surface="card"]))',
    items: ['Copy the headline', 'Open the dashboard'],
  },
  {
    name: 'rail nav item',
    path: '/kit/board',
    object: '[data-slot="shell-rail-row"][href="/table"]',
    items: [...LINK_ITEMS, 'Pin'],
    desktopOnly: true,
  },
  {
    // The top layout draws no rail, so its items take no Pin.
    name: 'top nav item',
    path: '/kit/top-layout',
    object: '[data-slot="shell-top-nav-item"][href="/table"]',
    items: LINK_ITEMS,
    desktopOnly: true,
  },
]

/** The menu on screen: our popup's items, or a card menu's native popover. */
const MENU = '[role^="menuitem"], [popover]:popover-open :is(button, a)'

async function menuTexts(page: LayoutPage): Promise<string[]> {
  await page.raw.locator(MENU).first().waitFor()
  // The chord is left out: it prints as symbols on a Mac and as words elsewhere.
  return page.raw.evaluate(
    (selector) =>
      [...document.querySelectorAll(selector)].map((el) => {
        const item = el.cloneNode(true) as Element
        for (const chord of item.querySelectorAll('[data-slot="chord-keys"]')) chord.remove()
        return (item.textContent ?? '').trim()
      }),
    MENU,
  )
}

async function open(viewport: Viewport, path: string): Promise<LayoutPage> {
  const page = await openDocument('<!doctype html><html><body></body></html>', viewport, {
    pointer: viewport === PHONE ? 'coarse' : 'fine',
  })
  await page.raw.goto(new URL(path, server!.url).href)
  return page
}

function expectItems(texts: readonly string[], part: Part): void {
  for (const item of part.items) {
    expect(texts.includes(item), `${part.name}: "${item}" in ${texts.join(' | ')}`).toBe(true)
  }
}

/** The gallery is a view's layout, picked from the bar's toggle. */
async function arrive(viewport: Viewport, part: Part): Promise<LayoutPage> {
  const page = await open(viewport, part.path)
  if (part.name === 'gallery card') {
    // A phone folds the toggle away; the layout it picked stays when the window narrows again.
    await page.raw.setViewportSize(DESKTOP)
    await page.raw.getByRole('button', { name: 'Gallery', exact: true }).click()
    await page.raw.locator(part.object).first().waitFor()
    await page.raw.setViewportSize(viewport)
  }
  return page
}

async function rightClick(page: LayoutPage, selector: string): Promise<void> {
  const object = page.raw.locator(selector).first()
  await object.scrollIntoViewIfNeeded()
  await object.click({ button: 'right', position: { x: 12, y: 8 } })
}

/** A finger resting on the object: real touch events through the protocol, held past the press. */
async function longPress(page: LayoutPage, selector: string): Promise<void> {
  const object = page.raw.locator(selector).first()
  await object.scrollIntoViewIfNeeded()
  const box = await object.boundingBox()
  if (box === null) throw new Error(`context-menus: nothing drawn at ${selector}`)
  const point = { x: box.x + 12, y: box.y + Math.min(12, box.height / 2) }
  const session = await page.raw.context().newCDPSession(page.raw)
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
  await page.raw.waitForTimeout(800)
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

layout('every object of the app opens our menu', () => {
  for (const part of PARTS) {
    test(`a right click on a ${part.name}`, async () => {
      const page = await arrive(DESKTOP, part)
      await rightClick(page, part.object)
      const texts = await menuTexts(page)
      expect(texts.length, part.name).toBeGreaterThan(0)
      expectItems(texts, part)
    })

    if (part.desktopOnly === true) continue
    test(`a long press at 390 on a ${part.name}`, async () => {
      const page = await arrive(PHONE, part)
      await longPress(page, part.object)
      const texts = await menuTexts(page)
      expect(texts.length, part.name).toBeGreaterThan(0)
      expectItems(texts, part)
    })
  }

  test('a pinned nav item is a favorite, and its menu unpins it', async () => {
    const page = await open(DESKTOP, '/kit/board')
    await rightClick(page, '[data-slot="shell-rail-row"][href="/table"]')
    await page.raw.getByRole('menuitem', { name: 'Pin', exact: true }).click()
    const favorite = '[data-slot="shell-rail-favorites"] [data-slot="shell-rail-row"]'
    await page.raw.locator(favorite).waitFor()
    await rightClick(page, favorite)
    const texts = await menuTexts(page)
    expect(texts).toEqual([...LINK_ITEMS, 'Unpin'])
    await page.raw.getByRole('menuitem', { name: 'Unpin' }).click()
    await page.raw.locator(favorite).waitFor({ state: 'detached' })
  })

  test('Open, tapped right after the long press, opens the record', async () => {
    const page = await open(PHONE, '/kit/states')
    await longPress(page, '[data-slot="row-list-row"]:has(a[href="/ref/notes"])')
    // At once: the press's own click shadow must not cancel the item's click.
    await page.raw.getByRole('menuitem', { name: 'Open', exact: true }).tap()
    await page.raw.waitForURL('**/ref/notes')
  })

  test('a long press at 390 on a nav item in More', async () => {
    const page = await open(PHONE, '/kit/board')
    await page.raw.locator('[data-slot="shell-phone-more"]').click()
    await longPress(page, '[data-slot="shell-rail-row"][href="/table"]:visible')
    expect(await menuTexts(page)).toEqual(expect.arrayContaining([...LINK_ITEMS]))
  })

  for (const [how, pointer] of [
    ['right click', 'fine'],
    ['long press', 'coarse'],
  ] as const) {
    test(`a ${how} on the header kebab opens its list`, async () => {
      // The kebab shows where a header action yields: a narrow window, its rail collapsed.
      const narrow: Viewport = { name: 'narrow', width: 900, height: 900 }
      const page = await openDocument('<!doctype html><html><body></body></html>', narrow, {
        pointer,
      })
      await page.raw.goto(new URL('/kit/board', server!.url).href)
      const kebab = '[data-slot="shell-kebab"] button:visible'
      await (pointer === 'fine' ? rightClick(page, kebab) : longPress(page, kebab))
      expect((await menuTexts(page)).join(' ')).toContain('Appearance')
    })
  }

  test('prose, a text field and a Shift right click keep the browser menu', async () => {
    const page = await open(DESKTOP, '/kit/content')
    /** Whether our handlers took the event, read after they ran. */
    const taken = async (selector: string, shift = false): Promise<boolean> =>
      page.raw
        .locator(selector)
        .first()
        .evaluate(
          (element, shiftKey) =>
            !element.dispatchEvent(
              new MouseEvent('contextmenu', { bubbles: true, cancelable: true, shiftKey }),
            ),
          shift,
        )
    await page.raw.locator('.basalt-prose p').first().waitFor()
    expect(await taken('.basalt-prose p')).toBe(false)
    expect(await taken('.basalt-prose a')).toBe(false)
    await page.raw.goto(new URL('/table', server!.url).href)
    await page.raw
      .locator('[data-slot="table-root"] tbody [data-slot="table-row"]')
      .first()
      .waitFor()
    expect(await taken('main input')).toBe(false)
    expect(await taken('[data-slot="table-root"] tbody [data-column="payee"]', true)).toBe(false)
    expect(await page.raw.locator('[role="menuitem"]').count()).toBe(0)
    expect(await taken('[data-slot="table-root"] tbody [data-column="payee"]')).toBe(true)
  })
})
