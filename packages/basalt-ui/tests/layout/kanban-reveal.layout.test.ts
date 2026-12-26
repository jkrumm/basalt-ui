/**
 * `Board reveal` and `KanbanCard onRename` on a virtual board in a real engine: the scroll reaches a
 * card far outside the window, and the field a menu opens keeps focus past the menu's focus return.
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

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')

let html = ''

beforeAll(async () => {
  html = await compileFixtureDocument({
    name: 'kanban-reveal',
    css: join(FIXTURE_DIR, 'kanban-reveal.css'),
    entry: join(FIXTURE_DIR, 'kanban-reveal-fixture.tsx'),
    define: DEFINE_PROCESS_ENV,
  })
})

layout('a virtual Board', () => {
  for (const [name, viewport] of [
    ['1440', DESKTOP_1440],
    ['390', PHONE],
  ] as const) {
    test(`${name}: reveals card 193 and renames it from its menu`, async () => {
      const page = await openDocument(html, viewport)
      const { raw } = page
      const card = raw.locator('[data-card-id="b193"]')
      await raw.waitForSelector('[data-card-id="a0"]')
      expect(await card.count()).toBe(0)

      await raw.click('#find')
      await card.waitFor({ state: 'visible' })
      // A virtual column may unmount the card for a frame as its window moves: the wait polls on, not throws.
      await raw.waitForFunction(() => {
        const card = document.querySelector('[data-card-id="b193"]')
        const list = card?.closest('[data-slot="virtual-list"]')
        if (!card || !list) return false
        const box = card.getBoundingClientRect()
        const area = list.getBoundingClientRect()
        return box.top >= area.top - 1 && box.bottom <= Math.min(area.bottom, innerHeight) + 1
      })

      await card.hover()
      await card.locator('[data-slot="kanban-menu"]').click()
      await raw.getByRole('menuitem', { name: 'Rename' }).click()
      const field = card.locator('[data-slot="kanban-title-field"]')
      await field.waitFor()
      await raw.waitForSelector('[role="menu"]', { state: 'detached' })
      // Two frames for a late focus return, which would have committed and closed the field.
      await raw.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      )
      expect(await field.evaluate((el) => el === document.activeElement)).toBe(true)

      await raw.keyboard.type('Renamed card')
      await raw.keyboard.press('Enter')
      await card.getByText('Renamed card').waitFor()
      expect(await field.count()).toBe(0)
    })
  }
})

layout('an app command outside the card', () => {
  for (const [name, commands] of [
    ['a menu item', ['#app-menu', 'role=menuitem[name="Rename from menu"]']],
    ['a dialog that closes', ['#app-palette', '#app-command']],
  ] as const) {
    test(`${name} opens the field and keeps focus`, async () => {
      const page = await openDocument(html, DESKTOP_1440)
      const { raw } = page
      const card = raw.locator('[data-card-id="a0"]')
      await card.waitFor()
      for (const selector of commands) await raw.click(selector)
      const field = card.locator('[data-slot="kanban-title-field"]')
      await field.waitFor()
      await raw.waitForSelector('[role="menu"], [role="dialog"]', { state: 'detached' })
      await raw.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      )
      expect(await field.evaluate((el) => el === document.activeElement)).toBe(true)
      await raw.keyboard.type('Renamed card')
      await raw.keyboard.press('Enter')
      await card.getByText('Renamed card').waitFor()
      expect(await field.count()).toBe(0)
    })
  }
})
