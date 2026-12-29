/**
 * A table in a chat's answer in real Chrome: no number or word is broken, a phone stacks a table of
 * three or more columns, and one that stays a table and is wider than the text scrolls inside itself,
 * with a faded edge and a held first column, never the page.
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
                // past 32 characters a token is an address or code, which may break
                if (word[0].length > 32) continue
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

  test('a phone stacks every row, each price on screen with its header', async () => {
    const page = await openDocument(html.light!, PHONE)
    await page.raw.waitForSelector('[data-testid="books"] table')
    const found = await page.raw.evaluate(() =>
      ['books', 'bubble'].map((id) => {
        const box = document.querySelector(`[data-testid="${id}"] [data-slot="markdown-table"]`)!
        const prices = [...box.querySelectorAll('tbody td:last-child')]
        return {
          overflow: box.scrollWidth - box.clientWidth,
          right: Math.max(...prices.map((cell) => cell.getBoundingClientRect().right)),
          labels: prices.map((cell) => cell.getAttribute('data-label')),
          rows: getComputedStyle(box.querySelector('tbody tr')!).display,
          width: box.getBoundingClientRect().width,
        }
      }),
    )
    for (const table of found) {
      expect(table.overflow).toBeLessThanOrEqual(0)
      expect(table.right).toBeLessThanOrEqual(PHONE.width)
      expect(table.width).toBeGreaterThan(300)
      expect(table.labels).toEqual(['English, price', 'English, price'])
      expect(table.rows).toBe('block')
    }
    // the header row is still there for a screen reader, with the roles block layout would drop
    const roles = await page.raw.evaluate(() => {
      const table = document.querySelector('[data-testid="books"] table')!
      return [
        table.getAttribute('role'),
        table.querySelectorAll('[role="columnheader"]').length,
        table.querySelectorAll('[role="cell"]').length,
      ]
    })
    expect(roles).toEqual(['table', 5, 10])
    await page.raw.close()
  })

  test('a desktop keeps it a table', async () => {
    const page = await openDocument(html.light!, VIEWPORTS[1])
    await page.raw.waitForSelector('[data-testid="books"] table')
    const display = await page.raw.evaluate(() =>
      ['books', 'bubble'].map(
        (id) => getComputedStyle(document.querySelector(`[data-testid="${id}"] tbody tr`)!).display,
      ),
    )
    expect(display).toEqual(['table-row', 'table-row'])
    await page.raw.close()
  })

  test('a table of five columns too wide for 30rem stays a table and holds its first column', async () => {
    const page = await openDocument(html.light!, VIEWPORTS[1])
    const box = '[data-testid="wide"] [data-slot="markdown-table"]'
    await page.raw.waitForSelector(`${box}[tabindex][data-more]`)
    await page.raw.$eval(box, (el) => (el.scrollLeft = 80))
    await page.raw.waitForSelector(`${box}[data-pinned]`)
    const found = await page.raw.$eval(box, (el) => {
      const first = el.querySelector('tbody td')!
      return {
        display: getComputedStyle(el.querySelector('tbody tr')!).display,
        position: getComputedStyle(first).position,
        offset: first.getBoundingClientRect().left - el.getBoundingClientRect().left,
      }
    })
    expect(found.display).toBe('table-row')
    expect(found.position).toBe('sticky')
    expect(Math.abs(found.offset)).toBeLessThanOrEqual(0.5)
    await page.raw.close()
  })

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
    const box = '[data-testid="squeezed"] [data-slot="markdown-table"]'
    const mask = await page.raw.$eval(`${box}[data-more]`, (el) => getComputedStyle(el).maskImage)
    expect(mask).toContain('linear-gradient')
    await page.raw.$eval(box, (el) => (el.scrollLeft = el.scrollWidth))
    await page.raw.waitForSelector(`${box}:not([data-more])`)
    await page.raw.close()
  })
})
