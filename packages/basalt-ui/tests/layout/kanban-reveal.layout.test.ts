/**
 * `Board reveal` and `KanbanCard onRename` on a virtual board in a real engine: the scroll reaches a
 * card far outside the window, and the field a menu opens keeps focus past the menu's focus return.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
} from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

let html = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'kanban-reveal-'))
  const cssOut = join(scratch, 'kanban-reveal.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'kanban-reveal.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`kanban-reveal: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'kanban-reveal-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`kanban-reveal: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs.find((o) => o.kind === 'entry-point')!.text()

  html =
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
    `<title>kanban-reveal</title><style>${readFileSync(cssOut, 'utf8')}</style></head>` +
    `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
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
