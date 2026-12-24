/**
 * `SiteTimeline` and `SiteDayBars` of `basalt-ui/static` in real Chrome: jkrumm.com's timeline has no
 * two pin labels overlapping at any strip width and is a list on a phone; grouped day charts read one day.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import { siteScript } from '../../src/static'
import { Parts } from './fixture/static-timeline-parts'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

let scratch = ''
let css = ''

beforeAll(() => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-timeline-'))
  const cssOut = join(scratch, 'static-timeline.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const built = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'static-timeline.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (built.exitCode !== 0)
    throw new Error(`static-timeline: tailwind failed:\n${built.stderr.toString()}`)
  css = readFileSync(cssOut, 'utf8')
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

const doc = (): string =>
  '<!doctype html><html lang="en"><head><meta charset="utf-8" />' +
  '<meta name="viewport" content="width=device-width, initial-scale=1" />' +
  `<title>static-timeline</title><style>${css}</style><script>${siteScript({}, ['days'])}</script></head><body>${renderToString(createElement(Parts))}</body></html>`

const overlaps = (): { count: number; strip: number; bad: string[] } => {
  const root = document.querySelector('#strip [data-slot=site-timeline]')!
  const labels = [...root.querySelectorAll('[data-pin-label]')].map((el) => {
    const box = el.parentElement!.getBoundingClientRect()
    // The text box: the anchor less its stem padding.
    const top = el.getBoundingClientRect().top
    return { name: el.textContent!, left: box.left, right: box.right, top, bottom: box.bottom }
  })
  const bad: string[] = []
  for (const [i, a] of labels.entries())
    for (const b of labels.slice(i + 1))
      if (
        a.left < b.right - 0.5 &&
        b.left < a.right - 0.5 &&
        a.top < b.bottom - 0.5 &&
        b.top < a.bottom - 0.5
      )
        bad.push(`${a.name} / ${b.name}`)
  const strip = root.getBoundingClientRect()
  for (const l of labels)
    if (l.left < strip.left - 0.5 || l.right > strip.right + 0.5)
      bad.push(`${l.name} leaves the strip`)
  for (const el of root.querySelectorAll('[data-pin-label]'))
    if (el.scrollWidth > el.clientWidth) bad.push(`${el.textContent} is cut`)
  return { count: labels.filter((l) => l.right > l.left).length, strip: strip.width, bad }
}

layout('static timeline and day bars', () => {
  // 944 is jkrumm.com's column; the rest are the edges of each solved tier and between them.
  for (const width of [480, 640, 768, 896, 944, 1024, 1200]) {
    test(`no two pin labels overlap on a ${width}px strip`, async () => {
      const page = await openDocument(
        doc(),
        { name: 'strip', width: width + 32, height: 900 },
        { reducedMotion: 'reduce' },
      )
      await page.settle()
      const measured = await page.raw.evaluate(overlaps)
      expect(measured.strip).toBe(width)
      expect(measured.count).toBe(6)
      expect(measured.bad).toEqual([])
    })
  }

  test('at 944px Free Planning Poker stands on the first row of a strip at most 90px high', async () => {
    const page = await openDocument(
      doc(),
      { name: 'column', width: 976, height: 900 },
      { reducedMotion: 'reduce' },
    )
    await page.settle()
    await page.raw.evaluate(() => document.fonts.ready.then(() => undefined))
    const strip = await page.raw.evaluate(() => {
      const root = document.querySelector('#strip [data-slot=site-timeline]')!
      const labels = [...root.querySelectorAll<HTMLElement>('[data-pin-label]')]
      const top = (name: string): number =>
        labels.find((el) => el.textContent === name)!.getBoundingClientRect().top
      const area = labels[0]!.closest('ul')!
      return {
        width: root.getBoundingClientRect().width,
        height: area.getBoundingClientRect().height,
        first: Math.min(...labels.map((el) => el.getBoundingClientRect().top)),
        poker: top('Free Planning Poker'),
        cut: labels.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent),
      }
    })
    expect(strip.width).toBe(944)
    expect(strip.poker).toBe(strip.first)
    expect(strip.height).toBeLessThanOrEqual(90)
    expect(strip.cut).toEqual([])
    expect((await page.raw.evaluate(overlaps)).bad).toEqual([])
  })

  test('on a right-to-left page the pins mirror with the axis and still keep apart', async () => {
    const page = await openDocument(
      doc().replace('<html lang="en">', '<html lang="ar" dir="rtl">'),
      { name: 'column', width: 976, height: 900 },
      { reducedMotion: 'reduce' },
    )
    await page.settle()
    expect((await page.raw.evaluate(overlaps)).bad).toEqual([])
    // The first pin is late 2020 and the last late 2026: the later one sits further left.
    const stems: number[] = await page.raw.$$eval('#strip [data-pin-label]', (els) =>
      els.map((el) => el.closest('li')!.getBoundingClientRect().left),
    )
    expect(stems[0]!).toBeGreaterThan(stems.at(-1)!)
  })

  test('at 390px it is a list with the same facts', async () => {
    const page = await openDocument(doc(), PHONE, { reducedMotion: 'reduce' })
    await page.settle()
    const shown: string = await page.raw.$eval('#strip', (el) => (el as HTMLElement).innerText)
    for (const fact of [
      'IU University',
      'TypeScript, Kafka',
      'B.Sc. Computer Science',
      'Software Factory',
      'bachelor thesis, Java',
      'Nov 2026',
    ])
      expect(shown).toContain(fact)
    const strip: string = await page.raw.$eval(
      '#strip figure',
      (el) => getComputedStyle(el).display,
    )
    expect(strip).toBe('none')
  })

  test('the pointer over one grouped chart reads the same day in both', async () => {
    const page = await openDocument(
      doc(),
      { name: 'column', width: 976, height: 900 },
      { reducedMotion: 'reduce' },
    )
    await page.settle()
    const readouts = (): Promise<string[]> =>
      page.raw.$$eval('[data-readout]', (els) => els.map((el) => el.textContent!))
    const plot = page.raw.locator('[data-plot]').nth(1)
    await plot.scrollIntoViewIfNeeded()
    const box = (await plot.boundingBox())!
    await page.raw.mouse.move(box.x + (box.width * 40.5) / 90, box.y + box.height / 2)
    expect(await readouts()).toEqual(['10 Apr · 6', '10 Apr · 7'])
    await page.raw.mouse.move(1, 1)
    expect(await readouts()).toEqual(['all commits', 'all tokens'])
  })
})
