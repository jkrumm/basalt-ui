/**
 * An `Input` with an `end` slot in real Chrome (Issue 9426): the value stops before the slot, ends in an
 * ellipsis while the field is not focused, and clips again on focus so it scrolls. happy-dom has no
 * geometry.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  closeLayoutSuite,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''
let scratch = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'input-end-slot-'))
  const cssOut = join(scratch, 'app.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'input-end-slot.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`input-end-slot: tailwind failed:\n${css.stderr.toString()}`)
  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'input-end-slot-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success)
    throw new Error(`input-end-slot: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs[0]!.text()
  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<style>${readFileSync(cssOut, 'utf8')}</style></head>` +
      `<body><div id="root"></div><script type="module">${inlineScript(js)}</script></body></html>`,
  )
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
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
