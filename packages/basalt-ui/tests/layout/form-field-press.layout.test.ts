/**
 * A press survives its own blur: a field's error line that appears or leaves when the field is left
 * would move the Save button between the press and the release, and the browser then drops the click.
 * Real Chrome, a real mouse (down and up are separate) and a real tap, because happy-dom has no
 * geometry to move.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''
let scratch = ''

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'form-field-press-'))
  const cssOut = join(scratch, 'form-field-press.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'form-field-press.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`form-field-press: tailwind failed:\n${css.stderr.toString()}`)

  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, 'form-field-press-fixture.tsx')],
    target: 'browser',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  })
  if (!build.success)
    throw new Error(`form-field-press: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs[0]!.text()

  documentPath = serveDocument(
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<title>form-field-press</title><style>${readFileSync(cssOut, 'utf8')}</style></head>` +
      `<body><div id="root"></div><script type="module">${js.replaceAll('</script', '<\\/script')}</script></body></html>`,
  )
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(viewport: Viewport, pointer: 'fine' | 'coarse'): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', pointer)
  await page.raw.waitForSelector('[data-testid="press-field"] input')
  await page.settle()
  return page
}

const sent = (page: LayoutPage): Promise<string[]> => page.raw.evaluate(() => window.sent)

const errors = (page: LayoutPage, form: string): Promise<string[]> =>
  page.raw.evaluate(
    (id) =>
      [...document.querySelectorAll(`[data-testid="${id}"] [data-slot="field-error"]`)].map(
        (el) => el.textContent ?? '',
      ),
    form,
  )

layout('a press survives its own blur', () => {
  for (const [viewport, pointer] of [
    [DESKTOP_1440, 'fine'],
    [PHONE, 'coarse'],
  ] as const) {
    describe(`${viewport.name} ${viewport.width}, ${pointer} pointer`, () => {
      const press = (page: LayoutPage, selector: string): Promise<void> =>
        pointer === 'coarse' ? page.raw.tap(selector) : page.raw.click(selector)

      test('a form-level schema: no error under an untouched field, and one press submits', async () => {
        const page = await open(viewport, pointer)
        const [host, cookie] = ['nth=0', 'nth=1'].map(
          (n) => `[data-testid="press-form"] input >> ${n}`,
        )
        await press(page, host!)
        await page.raw.keyboard.type('example.com')
        await press(page, cookie!)
        await page.settle()
        expect(await errors(page, 'press-form')).toEqual([])
        await page.raw.keyboard.type('session=1')
        await press(page, '[data-testid="press-form"] button[type="submit"]')
        await page.settle()
        expect(await sent(page)).toEqual(['session'])
      })

      test('a field schema: a press that shows the error submits, and a fix clears it', async () => {
        const page = await open(viewport, pointer)
        const input = '[data-testid="press-field"] input'
        const save = '[data-testid="press-field"] button[type="submit"]'
        await press(page, input)
        await page.raw.keyboard.type('nonsense')
        await press(page, save)
        await page.settle()
        expect(await errors(page, 'press-field')).toEqual(['Enter a full URL.'])
        await page.raw.fill(input, 'https://example.com')
        await page.settle()
        expect(await errors(page, 'press-field')).toEqual([])
        await press(page, save)
        await page.settle()
        expect(await sent(page)).toEqual(['url'])
      })

      test('a press that removes an error line submits', async () => {
        const page = await open(viewport, pointer)
        const input = '[data-testid="press-field"] input'
        await press(page, input)
        await page.raw.keyboard.type('nonsense')
        await press(page, 'body')
        await page.settle()
        expect(await errors(page, 'press-field')).toEqual(['Enter a full URL.'])
        // Before the first submit a change checks nothing: the line leaves when the press blurs.
        await page.raw.fill(input, 'https://example.com')
        await press(page, '[data-testid="press-field"] button[type="submit"]')
        await page.settle()
        expect(await sent(page)).toEqual(['url'])
      })
    })
  }
})
