/**
 * States of a shipped part that only real geometry shows: a scrolling linked list draws its focus ring
 * on the port, since the list is taller than it; a `bad` capsule is broken; a failed page summary wraps.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  DESKTOP_1440,
  PHONE,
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

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'part-states',
      css: join(FIXTURE_DIR, 'part-states.css'),
      entry: join(FIXTURE_DIR, 'part-states-fixture.tsx'),
      sheets: [BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

async function open(viewport: typeof PHONE): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-slot="row-list-row"]')
  await page.settle()
  return page
}

layout('part states', () => {
  test('a focused scrolling list draws its ring on the scroll port', async () => {
    const page = await open(PHONE)
    await page.raw.focus('[data-slot="row-list"] ul')
    await page.raw.keyboard.press('ArrowDown')
    const ring = await page.raw.evaluate(() => {
      const list = document.activeElement as HTMLElement
      const port = list.closest('[data-slot="list-scroll"]') as HTMLElement
      return {
        list: getComputedStyle(list).outlineStyle,
        port: getComputedStyle(port).outlineStyle,
        width: getComputedStyle(port).outlineWidth,
        taller: list.offsetHeight > port.clientHeight,
      }
    })
    expect(ring).toEqual({ list: 'none', port: 'solid', width: '2px', taller: true })
  })

  test('a failed page summary shows its whole message on a phone', async () => {
    const page = await open(PHONE)
    const text = await page.raw.evaluate(() => {
      const el = document.querySelector('[data-slot="page-summary-error"] span') as HTMLElement
      return { cut: el.scrollWidth > el.clientWidth, overflow: getComputedStyle(el).textOverflow }
    })
    expect(text).toEqual({ cut: false, overflow: 'clip' })
  })

  test('only a bad capsule is broken', async () => {
    const page = await open(DESKTOP_1440)
    const masks = await page.raw.evaluate(() =>
      [...document.querySelectorAll('[data-slot="spark-bar"]')].map(
        (el) => getComputedStyle(el).maskImage !== 'none',
      ),
    )
    expect(masks).toEqual([false, true, false, true])
  })
})
