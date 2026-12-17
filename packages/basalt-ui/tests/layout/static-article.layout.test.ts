/**
 * An article that leads somewhere, in real Chrome: breadcrumb, byline, the action after the first section
 * and at the end, a wide figure, related posts, and an index with a featured and a text tile. axe finds
 * nothing in either scheme; the featured tile puts its cover beside its words only where it has the room.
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
import type { LayoutPage } from './harness'
import { Parts } from './fixture/static-article-parts'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const axeSource = await Bun.file(
  new URL('../../../../node_modules/axe-core/axe.min.js', import.meta.url).pathname,
).text()

let scratch = ''
let css = ''

beforeAll(() => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-article-'))
  const cssOut = join(scratch, 'static-article.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const built = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'static-article.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (built.exitCode !== 0) {
    throw new Error(`static-article: tailwind failed:\n${built.stderr.toString()}`)
  }
  css = readFileSync(cssOut, 'utf8')
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

const document_ = (scheme: 'light' | 'dark'): string =>
  `<!doctype html><html lang="en" data-theme="${scheme}"><head><meta charset="utf-8" />` +
  '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>static-article</title>' +
  `<style>${css}</style></head><body>${renderToString(createElement(Parts, {}))}</body></html>`

async function violations(page: LayoutPage): Promise<string[]> {
  await page.raw.addScriptTag({ content: axeSource })
  return page.raw.evaluate(async () => {
    const { axe } = window as unknown as {
      axe: {
        run: (
          c: Document,
        ) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }>
      }
    }
    const result = await axe.run(document)
    return result.violations.map(
      (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
    )
  })
}

/** What the article's type renders at, and which blocks are wider than a paragraph. */
const type = (page: LayoutPage) =>
  page.raw.evaluate((screen) => {
    const one = (selector: string): HTMLElement => {
      const node = document.querySelector<HTMLElement>(selector)
      if (node === null) throw new Error(`no ${selector}`)
      return node
    }
    const style = (selector: string) => getComputedStyle(one(selector))
    const width = (selector: string) => one(selector).getBoundingClientRect().width
    const measure = width('.basalt-prose p:not([data-lead])')
    return {
      h1: style('h1').fontSize,
      h2: style('.basalt-prose h2').fontSize,
      h3: style('.basalt-prose h3').fontSize,
      lead: style('.basalt-prose [data-lead]').fontSize,
      pull: style('.basalt-prose [data-pull]').fontSize,
      pullStretch: style('.basalt-prose [data-pull]').fontStretch,
      pullSide: style('.basalt-prose [data-pull]').borderInlineStartWidth,
      caption: style('.basalt-prose figcaption').fontSize,
      captionAtMeasure: Math.abs(width('.basalt-prose figcaption') - measure) < 2,
      pullWide: width('.basalt-prose [data-pull]') > measure + 1,
      figureWide: width('.basalt-prose figure[data-wide]') > measure + 1,
      overflow: document.documentElement.scrollWidth - screen,
    }
  }, page.viewport.width)

/** The featured tile's cover and words, and how far the page scrolls sideways. */
const boxes = (page: LayoutPage) =>
  page.raw.evaluate((screen) => {
    const tile = document.querySelector('[data-featured]')
    const image = [...(tile?.querySelectorAll('img') ?? [])].find((img) => img.offsetWidth > 0)
    const title = tile?.querySelector('h2')
    const a = image?.getBoundingClientRect()
    const b = title?.getBoundingClientRect()
    return {
      beside: a !== undefined && b !== undefined && b.left >= a.right,
      below: a !== undefined && b !== undefined && b.top >= a.bottom,
      overflow: document.documentElement.scrollWidth - screen,
    }
  }, page.viewport.width)

layout('an article that leads somewhere', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`axe finds nothing, ${scheme}`, async () => {
      const page = await openDocument(document_(scheme), DESKTOP_1440, { pointer: 'fine' })
      await page.settle()
      expect(await violations(page)).toEqual([])
    })
  }

  test('the type steps up, and the pull quote and the wide figure leave the measure', async () => {
    const page = await openDocument(document_('light'), DESKTOP_1440, { pointer: 'fine' })
    await page.settle()
    expect(await type(page)).toEqual({
      h1: '40px',
      h2: '32px',
      h3: '24px',
      lead: '22px',
      pull: '28px',
      pullStretch: '88%',
      pullSide: '0px',
      caption: '14px',
      captionAtMeasure: true,
      pullWide: true,
      figureWide: true,
      overflow: 0,
    })
  })

  test('on a phone the h1 steps down and nothing overflows', async () => {
    const page = await openDocument(document_('light'), PHONE, { pointer: 'coarse' })
    await page.settle()
    expect(await type(page)).toMatchObject({ h1: '30px', h2: '28px', h3: '22px', overflow: 0 })
  })

  test('the featured cover sits beside its words with room, above them on a phone', async () => {
    const wide = await openDocument(document_('light'), DESKTOP_1440, { pointer: 'fine' })
    await wide.settle()
    expect(await boxes(wide)).toEqual({ beside: true, below: false, overflow: 0 })
    const phone = await openDocument(document_('light'), PHONE, { pointer: 'coarse' })
    await phone.settle()
    expect(await boxes(phone)).toEqual({ beside: false, below: true, overflow: 0 })
  })
})
