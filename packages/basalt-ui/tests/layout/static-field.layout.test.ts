/**
 * The error line of `SiteField` in real Chrome, styled by the shipped `static.css`: `invalidMessage`
 * is CSS alone (`:user-invalid`), so only a browser can tell whether it shows.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import { Parts } from './fixture/static-field-parts'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

let scratch = ''
let document_ = ''

beforeAll(() => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-field-'))
  const cssOut = join(scratch, 'static-field.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [
      cli,
      '--input',
      join(REPO_ROOT, 'packages', 'basalt-ui', 'src', 'css', 'static.css'),
      '--output',
      cssOut,
    ],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0)
    throw new Error(`static-field: tailwind failed:\n${css.stderr.toString()}`)
  document_ =
    '<!doctype html><html lang="en"><head><meta charset="utf-8" />' +
    '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>static-field</title>' +
    `<style>${readFileSync(cssOut, 'utf8')}</style></head>` +
    `<body>${renderToString(createElement(Parts))}</body></html>`
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

layout('SiteField error line', () => {
  test('shows after a refused submit, describes the field and goes when the value is valid', async () => {
    const page = await openDocument(document_, PHONE)
    await page.settle()
    const message = page.raw.getByText('enter your email address')
    const email = page.raw.getByRole('textbox', { name: 'Email' })

    expect(await message.isVisible()).toBe(false)
    expect(await page.raw.getByText('Error: taken.').isVisible()).toBe(true)
    expect(await email.ariaSnapshot()).not.toContain('enter your email')

    await page.raw.getByRole('button', { name: 'Send' }).click()
    expect(await message.isVisible()).toBe(true)
    const box = (await message.boundingBox())!
    const control = (await email.boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(control.y + control.height)
    expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width)

    const session = await page.raw.context().newCDPSession(page.raw)
    const tree = await session.send('Accessibility.getFullAXTree')
    const node = tree.nodes.find((n) => n.role?.value === 'textbox' && n.name?.value === 'Email')
    expect(node?.description?.value).toContain('enter your email address')

    await email.fill('a@example.com')
    expect(await message.isVisible()).toBe(false)
  })

  test('the valid field is not described by the hidden line', async () => {
    const page = await openDocument(document_, PHONE)
    await page.settle()
    const session = await page.raw.context().newCDPSession(page.raw)
    const tree = await session.send('Accessibility.getFullAXTree')
    const node = tree.nodes.find((n) => n.role?.value === 'textbox' && n.name?.value === 'Email')
    expect(node?.description?.value ?? '').toBe('')
  })
})
