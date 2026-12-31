/**
 * `readDensityInPage` in real Chrome, one pair of pages per finding: the finding appears on the page
 * that has the fault and not on its neighbour.
 */
import { describe, expect, test } from 'bun:test'

import { detectFindings } from './detect'
import type { PwBrowser } from './playwright'
import { ShotError, resolvePlaywright, withBrowser } from './playwright'
import type { PageDensity, ShotMetrics } from './types'
import { readDensityInPage } from './words'

const pw = resolvePlaywright(process.cwd())

async function inChrome(run: (browser: PwBrowser) => Promise<void>): Promise<void> {
  if (!pw) {
    if (process.env['CI']) throw new Error('no Playwright to run the real-Chrome tests in CI')
    return
  }
  try {
    await withBrowser(pw, run)
  } catch (error) {
    if (!(error instanceof ShotError) || process.env['CI']) throw error
  }
}

async function read(body: string): Promise<PageDensity | undefined> {
  let density: PageDensity | undefined
  await inChrome(async (browser) => {
    const context = await browser.newContext({
      viewport: { width: 1800, height: 1200 },
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
      colorScheme: 'light',
      reducedMotion: 'reduce',
    })
    const tab = await context.newPage()
    await tab.setContent(
      `<!doctype html><style>
        body { margin: 0; font: 14px/20px sans-serif; }
        .name { display: block; width: 120px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
      </style><body>${body}`,
      { waitUntil: 'load' },
    )
    density = await tab.evaluate(readDensityInPage, undefined)
    await context.close()
  })
  return density
}

const rules = (density: PageDensity): string[] =>
  detectFindings({
    version: 1,
    generatedAt: '',
    base: '',
    routes: ['/work'],
    viewports: ['1800x1200'],
    schemes: ['light'],
    states: ['rest'],
    scale: [],
    anchors: [],
    shots: [],
    pages: [{ route: '/work', scheme: 'light', viewport: '1800x1200', overflowX: 0, density }],
  } satisfies ShotMetrics)
    .map((f) => f.rule)
    .filter((rule) => rule.startsWith('density/'))

const words = (n: number): string => Array.from({ length: n }, () => 'word').join(' ')

const shell = (main: string): string =>
  `<header data-slot="shell-header">${words(100)}</header>
  <div data-slot="shell-rail">${words(100)}</div><main data-slot="shell-main">${main}</main>`

const rowList = (seats: string[], name = (i: number): string => `Row ${i}`, title = ''): string =>
  `<div data-slot="row-list"><ul aria-label="Changes">${seats
    .map(
      (seat, i) => `<li data-slot="row-list-row">
        <span data-slot="row-list-label"><a class="name" ${title}>${name(i)}</a></span>
        <span data-slot="row-list-place">The same place</span><span>${seat}</span><time>2 days ago</time>
      </li>`,
    )
    .join('')}</ul></div>`

const long = (i: number): string => `A change with a name far too long for its column ${i}`
const eight = Array.from({ length: 8 }, (_, i) => `Seat number ${i}`)

describe.concurrent('density in real Chrome', () => {
  test('words: main in the first window counts, rail, header and what lies below it do not', async () => {
    const over = await read(
      shell(`<h1>${words(2)}</h1><button>${words(1)}</button><p>${words(448)}</p>`),
    )
    const under = await read(
      shell(
        `<p>${words(450)}</p><p style="margin-top:1300px">${words(50)}</p><p hidden>${words(9)}</p>`,
      ),
    )
    if (!over || !under) return
    expect(over.words).toBe(451)
    expect(under.words).toBe(450)
    expect(rules(over)).toEqual(['density/words'])
    expect(rules(under)).toEqual([])
  }, 60_000)

  test('same words: one text on the rows, not a time or the place column', async () => {
    const same = await read(shell(rowList(eight.map((s, i) => (i < 5 ? 'Sonnet, medium' : s)))))
    const own = await read(shell(rowList(eight)))
    if (!same || !own) return
    expect(same.lists[0]?.repeated).toEqual([{ text: 'Sonnet, medium', rows: 5 }])
    expect(rules(same)).toEqual(['density/same-words'])
    expect(own.lists[0]?.repeated).toEqual([])
    expect(rules(own)).toEqual([])
  }, 60_000)

  test('cut names: cut with no hover, in a list and in the rail', async () => {
    const bare = await read(shell(rowList(eight, long)))
    const short = await read(shell(rowList(eight)))
    const hover = await read(
      shell(rowList(eight, (i) => (i === 0 ? long(i) : `Row ${i}`), 'title="in full"')),
    )
    const rail = (facts: string): string =>
      `<div data-slot="shell-rail"><div data-slot="shell-rail-list"><ul><li>
        <span data-slot="rich-tooltip" style="display:contents" ${facts}>
          <a data-slot="shell-rail-list-row"><span class="name">${long(1)}</span></a>
        </span></li></ul></div></div>`
    const told = await read(rail(''))
    const silent = await read(rail('data-disabled=""'))
    if (!bare || !short || !hover || !told || !silent) return
    expect(rules(bare)).toEqual(['density/cut-names'])
    expect(bare.lists[0]).toMatchObject({ rows: 8, cut: 8 })
    expect(rules(short)).toEqual([])
    // One of eight is under a fifth, and its hover gives it.
    expect(hover.lists[0]).toMatchObject({ cut: 1, bare: [] })
    expect(rules(hover)).toEqual([])
    expect(told.lists[0]).toMatchObject({ cut: 1, bare: [] })
    expect(silent.lists[0]?.bare).toHaveLength(1)
  }, 60_000)
})
