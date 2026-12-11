/**
 * `SiteFacts` of `basalt-ui/static` in real Chrome at a phone width: a row of app names sets below the
 * section heading's size and wraps to two lines at most; a row of figures keeps the heading's size.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import { Parts } from './fixture/static-facts-parts'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

let scratch = ''
let css = ''

beforeAll(() => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-facts-'))
  const cssOut = join(scratch, 'static-facts.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const built = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'static-facts.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (built.exitCode !== 0)
    throw new Error(`static-facts: tailwind failed:\n${built.stderr.toString()}`)
  css = readFileSync(cssOut, 'utf8')
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

const doc = (): string =>
  '<!doctype html><html lang="en"><head><meta charset="utf-8" />' +
  '<meta name="viewport" content="width=device-width, initial-scale=1" />' +
  `<title>static-facts</title><style>${css}</style></head><body>${renderToString(createElement(Parts))}</body></html>`

type Measure = { heading: number; values: { size: number; lines: number }[] }

layout('static facts', () => {
  test('a row of names sets below the section heading and wraps to two lines at most', async () => {
    const page = await openDocument(doc(), PHONE, { reducedMotion: 'reduce' })
    await page.settle()
    const measured: Measure = await page.raw.evaluate(() => {
      const heading = document.querySelector('#names h2')!
      const values = Array.from(document.querySelectorAll('#names dd.order-1')).map((el) => {
        const style = getComputedStyle(el)
        const lineHeight = Number.parseFloat(style.lineHeight)
        return {
          size: Number.parseFloat(style.fontSize),
          lines: Math.round(el.getBoundingClientRect().height / lineHeight),
        }
      })
      return { heading: Number.parseFloat(getComputedStyle(heading).fontSize), values }
    })
    expect(measured.values).toHaveLength(3)
    for (const value of measured.values) {
      expect(value.size).toBeLessThan(measured.heading)
      expect(value.lines).toBeLessThanOrEqual(2)
    }
  })

  test('a row of figures keeps the heading size', async () => {
    const page = await openDocument(doc(), PHONE, { reducedMotion: 'reduce' })
    await page.settle()
    const sizes: number[] = await page.raw.$$eval('#figures dd.order-1', (els) =>
      els.map((el) => Number.parseFloat(getComputedStyle(el).fontSize)),
    )
    const heading: number = await page.raw.$eval('#figures h2', (el) =>
      Number.parseFloat(getComputedStyle(el).fontSize),
    )
    expect(sizes).toEqual([heading, heading, heading])
  })
})
