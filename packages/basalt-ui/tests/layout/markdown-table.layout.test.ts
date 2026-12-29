/**
 * A table in a chat's answer in real Chrome: no number or word is broken, no column is narrower than
 * its longest word, and a table wider than the text scrolls inside itself, never the page.
 * `TABLE_SHOTS=<dir>` also writes each width in both themes.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { linguiPlugin } from '../../../../apps/playground/scripts/lingui-bun'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  basaltSource,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const VIEWPORTS = [
  { ...DESKTOP_1440, width: 1800 },
  { ...DESKTOP_1440, width: 800 },
  PHONE,
] as const
const THEMES = ['light', 'dark'] as const

const html: Partial<Record<(typeof THEMES)[number], string>> = {}
beforeAll(async () => {
  if (!ready) return
  for (const theme of THEMES) {
    html[theme] = await compileFixtureDocument({
      name: 'markdown-table',
      css: join(import.meta.dirname, 'markdown-table.css'),
      entry: join(import.meta.dirname, 'markdown-table-fixture.tsx'),
      plugins: [linguiPlugin, basaltSource],
      theme,
    })
  }
})

layout('a table in a chat answer', () => {
  for (const theme of THEMES) {
    for (const viewport of VIEWPORTS) {
      test(`no word breaks and the page does not scroll, ${viewport.width} ${theme}`, async () => {
        const page = await openDocument(html[theme]!, viewport)
        await page.raw.waitForSelector('table')
        const found = await page.raw.evaluate(() => {
          // every word of every cell, measured: a word on two lines has two boxes
          const broken: string[] = []
          for (const cell of document.querySelectorAll('td, th')) {
            const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
              for (const word of (node.textContent ?? '').matchAll(/\S+/g)) {
                const range = document.createRange()
                range.setStart(node, word.index)
                range.setEnd(node, word.index + word[0].length)
                const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)))
                if (tops.size > 1) broken.push(word[0])
              }
            }
          }
          const page = document.documentElement.scrollWidth - window.innerWidth
          return { broken, page }
        })
        expect(found).toEqual({ broken: [], page: 0 })
        const shots = process.env['TABLE_SHOTS']
        if (shots) {
          // the squeezed box is the column test's, not part of the picture
          await page.raw.evaluate(() =>
            document.querySelector('[data-testid="squeezed"]')?.remove(),
          )
          await page.raw.screenshot({
            path: join(shots, `table-${viewport.width}-${theme}.png`),
            fullPage: true,
          })
        }
        await page.raw.close()
      })
    }
  }

  test('the first column holds its longest word and the table scrolls in its box', async () => {
    const page = await openDocument(html.light!, PHONE)
    await page.raw.waitForSelector(
      '[data-testid="squeezed"] [data-slot="markdown-table"][tabindex]',
    )
    const found = await page.raw.evaluate(() => {
      const box = document.querySelector('[data-testid="squeezed"] [data-slot="markdown-table"]')!
      const column = [...box.querySelectorAll('tr > :first-child')]
      // the widest word of the column against the room its cell gives it
      const spare = column.map((cell) => {
        const range = document.createRange()
        range.selectNodeContents(cell)
        const style = getComputedStyle(cell)
        const pad = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
        return cell.getBoundingClientRect().width - pad - range.getBoundingClientRect().width
      })
      return {
        narrowest: Math.min(...spare),
        lines: column.map((cell) => {
          const range = document.createRange()
          range.selectNodeContents(cell)
          return range.getClientRects().length
        }),
        scrolls: box.scrollWidth > box.clientWidth,
        page: document.documentElement.scrollWidth - window.innerWidth,
      }
    })
    expect(found.narrowest).toBeGreaterThanOrEqual(-0.5)
    expect(found.lines.every((n) => n === 1)).toBe(true)
    expect(found.scrolls).toBe(true)
    expect(found.page).toBe(0)
    await page.raw.close()
  })
})
