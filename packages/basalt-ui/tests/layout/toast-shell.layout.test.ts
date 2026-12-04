/**
 * A toast on a phone inside `AppShell` sits above the section bar: its box ends above the bar's
 * top edge (the bar publishes its height as `--basalt-phone-bar-h`), and every bar destination is
 * still the element at its centre, so a toast never covers the bar.
 */
import { afterAll, describe, expect, test } from 'bun:test'
import type { FixtureSpec } from './fixture/spec'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const SPEC = {
  sections: [
    { label: 'Home', items: [{ key: 'home', label: 'Home', active: true }] },
    { label: 'Rooms', items: [{ key: 'rooms', label: 'Rooms' }] },
    { label: 'Scenes', items: [{ key: 'scenes', label: 'Scenes' }] },
  ],
} as FixtureSpec

const DESKTOP: Viewport = { name: 'desktop 1800', width: 1800, height: 1200 }

type Basalt = { basaltNotify: (kind: 'success', payload: { message: string }) => void }

layout('toast above the section bar', () => {
  test('on a phone a toast ends above the bar and every bar destination stays tappable', async () => {
    const page = await openFixture(SPEC, PHONE)
    await page.settle()
    await page.raw.evaluate(() => {
      ;(window as unknown as Basalt).basaltNotify('success', { message: 'Chill' })
    })
    await page.raw.waitForSelector('[data-slot="toast"]')
    await page.settle()
    const info = await page.raw.evaluate(() => {
      const toast = document.querySelector('[data-slot="toast"]')!.getBoundingClientRect()
      const barTop = document
        .querySelector('[data-slot="shell-phone-bar-host"]')!
        .getBoundingClientRect().top
      const tabs = [...document.querySelectorAll('[data-slot="shell-phone-bar"] > *')].map((el) => {
        const r = el.getBoundingClientRect()
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return hit !== null && el.contains(hit)
      })
      return { toastBottom: toast.bottom, barTop, tabs }
    })
    expect(info.toastBottom).toBeLessThanOrEqual(info.barTop)
    expect(info.tabs.length).toBe(SPEC.sections.length)
    expect(info.tabs.every(Boolean)).toBe(true)
  })

  test('on a desktop the toast keeps its 1rem offset and no bar height is published', async () => {
    const page = await openFixture(SPEC, DESKTOP)
    await page.settle()
    await page.raw.evaluate(() => {
      ;(window as unknown as Basalt).basaltNotify('success', { message: 'Chill' })
    })
    await page.raw.waitForSelector('[data-slot="toast"]')
    await page.settle()
    const info = await page.raw.evaluate(() => ({
      gap:
        window.innerHeight -
        document.querySelector('[data-slot="toast-viewport"]')!.getBoundingClientRect().bottom,
      bar: document.documentElement.style.getPropertyValue('--basalt-phone-bar-h'),
    }))
    expect(info.gap).toBeCloseTo(16, 0)
    expect(info.bar).toBe('0px')
  })
})
