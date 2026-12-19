/**
 * The static table in real Chrome, styled by the shipped `static.css` alone, the sheet a content site
 * imports. The classes of `ui/table` reach that sheet through its `@source` lines; a number column
 * that renders left-aligned means the sheet lost them.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
} from './harness'
import { Facts, Parts } from './fixture/static-table-parts'
import { finishMeasurement, measureAnchor } from '../../src/cli/shot/measure'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

let scratch = ''
let document_ = ''

beforeAll(() => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-table-'))
  const cssOut = join(scratch, 'static-table.generated.css')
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
    throw new Error(`static-table: tailwind failed:\n${css.stderr.toString()}`)
  document_ =
    '<!doctype html><html lang="en"><head><meta charset="utf-8" />' +
    '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>static-table</title>' +
    `<style>${readFileSync(cssOut, 'utf8')}</style></head>` +
    `<body>${renderToString(createElement(Parts))}${renderToString(createElement(Facts))}</body></html>`
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

layout('static table', () => {
  test('a number column is right-aligned and the table is the shipped table', async () => {
    const page = await openDocument(document_, DESKTOP_1440)
    await page.settle()
    const look = await page.raw.evaluate(() => {
      const cell = (selector: string): CSSStyleDeclaration =>
        getComputedStyle(document.querySelector(selector)!)
      return {
        head: cell('thead th:nth-child(2)').textAlign,
        cell: cell('tbody td:nth-child(2)').textAlign,
        textCell: cell('tbody td:nth-child(1)').textAlign,
        spacing: cell('table').borderCollapse,
        caption: cell('caption').captionSide,
      }
    })
    expect(look.head).toBe('right')
    expect(look.cell).toBe('right')
    expect(look.textCell).not.toBe('right')
    expect(look.spacing).toBe('separate')
    expect(look.caption).toBe('bottom')
  })

  test('a row header reads like its cells and a sentence wraps on a phone', async () => {
    const page = await openDocument(document_, PHONE)
    await page.settle()
    const look = await page.raw.evaluate(() => {
      const table = document.querySelectorAll('table')[1]!
      const head = table.querySelector('tbody th[scope="row"]')!
      const claim = table.querySelector('tbody td')!
      return {
        align: getComputedStyle(head).textAlign,
        headTop: getComputedStyle(head).verticalAlign,
        claimTop: getComputedStyle(claim).verticalAlign,
        claimHeight: claim.getBoundingClientRect().height,
      }
    })
    expect(look.align).toBe('left')
    expect(look.headTop).toBe('top')
    expect(look.claimTop).toBe('top')
    expect(look.claimHeight).toBeGreaterThan(60)
  })

  test('the sideways cue is declared on a wide and a fitting table; only the wide one overflows at 390', async () => {
    const page = await openDocument(document_, PHONE)
    await page.settle()
    const look = await page.raw.evaluate(() => {
      const [fits, wide] = [...document.querySelectorAll<HTMLElement>('[data-slot="data-table"]')]
      return {
        fitsOverflows: fits!.scrollWidth > fits!.clientWidth,
        wideOverflows: wide!.scrollWidth > wide!.clientWidth,
        fitsAttachment: getComputedStyle(fits!).backgroundAttachment,
        wideAttachment: getComputedStyle(wide!).backgroundAttachment,
      }
    })
    expect(look.wideOverflows, 'the three sentence columns run past 390').toBe(true)
    expect(look.fitsOverflows).toBe(false)
    expect(look.wideAttachment).toBe('local, local, scroll, scroll')
    expect(look.fitsAttachment).toBe('local, local, scroll, scroll')
  })

  for (const viewport of [DESKTOP_1440, PHONE]) {
    test(`the caption covers no row at ${viewport.width}`, async () => {
      const page = await openDocument(document_, viewport)
      await page.settle()
      const handle = await page.raw.$('[data-slot="data-table"]')
      const m = finishMeasurement(await page.raw.evaluate(measureAnchor, handle as never))
      expect(m.overlaps, 'craft-6/overlap').toEqual([])
    })
  }
})
