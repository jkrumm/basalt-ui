/**
 * `AppShell chrome="native-overlay" pageBar="titlebar"` in a real browser, on the shell-native
 * fixture: the page bar's row is drawn in the 52 px title row from the `medium` size class up, with
 * no band and no search line; the row still drags the window and its controls do not. On the web, on
 * a phone and for a bar with an identity the band stays.
 */
import { acquireShellTarget } from './shell-target'
import { afterAll, describe, expect, test } from 'bun:test'
import { providedSlots } from './fixture/v3/registry'
import type { ShellNativeSpec } from './fixture/v3/scenarios/shell-native'
import { S } from './shell-slots'
import { PHONE, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { LayoutPage, Viewport } from './harness'
import { slot } from './harness/slots'

acquireShellTarget()
const ready = await initLayoutSuite()

afterAll(closeLayoutSuite)

const runnable = ready && providedSlots().has('shell-header')
const layout = runnable ? describe : describe.skip

const WIDTHS = [840, 1024, 1200, 1280, 1512]

const open = (
  shellNative: NonNullable<ShellNativeSpec['shellNative']>,
  viewport: Viewport,
): Promise<LayoutPage> =>
  openFixture(
    { sections: [], shellNative: { pageBar: 'titlebar', ...shellNative } } as ShellNativeSpec,
    viewport,
    '/',
    'reduce',
    'fine',
  )

const at = (width: number): Viewport => ({ name: `laptop ${width}`, width, height: 800 })

const HEADER = S('shell-header')
const BAND = S('page-bar')
const SEARCH_LINE = '[data-slot="page-bar-search-line"]'

/** Every part of the row the reader reaches, with whether a click at its centre lands on it. */
const reach = (p: LayoutPage) =>
  p.raw.evaluate(() => {
    const header = document.querySelector('[data-slot="shell-header"]')!
    const found = (selector: string) =>
      [...header.querySelectorAll<HTMLElement>(selector)].map((el) => {
        const box = el.getBoundingClientRect()
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
        const clip = el.closest('[data-slot="page-bar-tabs"]')?.getBoundingClientRect()
        return {
          name: el.textContent?.trim() || el.getAttribute('aria-label') || el.tagName,
          width: Math.round(box.width),
          hit: el === hit || el.contains(hit),
          whole: clip === undefined || (box.left >= clip.left - 1 && box.right <= clip.right + 1),
          region:
            getComputedStyle(el).getPropertyValue('app-region') ||
            getComputedStyle(el).getPropertyValue('-webkit-app-region'),
        }
      })
    return {
      tabs: found('[data-slot="shell-page-bar"] [role="tab"]'),
      search: found('[data-slot="shell-page-bar"] input'),
      primary: found('[data-slot="shell-page-bar"] [data-slot="page-bar-end"] button'),
      drag: [...document.querySelectorAll('[data-tauri-drag-region]')].map((el) =>
        el.getAttribute('data-slot'),
      ),
    }
  })

layout('page bar in the title row', () => {
  for (const width of WIDTHS)
    for (const rail of ['expanded', 'collapsed'] as const) {
      test(`holds the whole row at ${width} with the rail ${rail}`, async () => {
        const p = await open({ rail }, at(width))
        await p.raw.waitForSelector('[data-slot="shell-page-bar"] [data-slot="page-bar-row"]')
        expect(Math.round((await p.box('header', HEADER)).box.height)).toBe(52)
        expect(await p.count(BAND)).toBe(0)
        expect(await p.count(SEARCH_LINE)).toBe(0)
        const { tabs, search, primary, drag } = await reach(p)
        expect(tabs.map((tab) => tab.name)).toEqual(['All', 'Open', 'Done'])
        expect(search).toHaveLength(1)
        expect(search[0]!.width).toBeGreaterThanOrEqual(94)
        expect(primary.length).toBeGreaterThan(0)
        for (const part of [...tabs, ...search, ...primary]) {
          expect(part).toMatchObject({ hit: true, whole: true, region: 'no-drag' })
        }
        expect(drag).toEqual(['shell-header'])
        expect((await p.computed(slot('shell'), '--basalt-page-bar-h')).trim() || '0px').toBe('0px')
      })
    }

  for (const width of [840, 1512])
    test(`truncates a long title before anything in the bar at ${width}`, async () => {
      const title = 'Every nightly run of the European ingestion pipeline since the migration'
      const p = await open({ title: title.repeat(3) }, at(width))
      await p.raw.waitForSelector('[data-slot="shell-page-bar"] [data-slot="page-bar-row"]')
      const { tabs, search, primary } = await reach(p)
      for (const part of [...tabs, ...search, ...primary]) {
        expect(part).toMatchObject({ hit: true, whole: true })
      }
      const crumbs = (await p.box('breadcrumb', slot('shell-breadcrumb'))).box
      const bar = (await p.box('bar', slot('shell-page-bar'))).box
      expect(crumbs.right).toBeLessThanOrEqual(bar.left + 1)
      expect((await p.horizontalOverflow()).documentScrollWidth).toBeLessThanOrEqual(width)
    })

  test('keeps the band for a bar with an identity', async () => {
    const p = await open({ identity: true }, at(1200))
    await p.waitFor(BAND)
    expect(await p.count('[data-slot="shell-page-bar"] *')).toBe(0)
  })

  test('keeps the band on a compact screen', async () => {
    const p = await open({}, PHONE)
    await p.waitFor(BAND)
    expect(await p.count('[data-slot="shell-page-bar"]')).toBe(0)
  })

  for (const shellNative of [{ chrome: 'web' }, { pageBar: 'band' }] as const) {
    test(`keeps the band under ${JSON.stringify(shellNative)}`, async () => {
      const p = await open(shellNative, at(1200))
      await p.waitFor(BAND)
      expect(await p.count('[data-slot="shell-page-bar"]')).toBe(0)
    })
  }
})
