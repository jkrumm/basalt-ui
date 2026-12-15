/**
 * A guide in real Chrome: a section navigation, a TOC rail and a code frame with a 96-character line. At
 * 1440 the frame takes the body column and shows the line without scrolling while the text stays at
 * the reading measure and the frame stops short of the rail; at 390 the frame scrolls inside itself and the
 * page does not scroll sideways.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createHighlighter } from 'shiki'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import { basaltShiki } from '../../src/astro/shiki'
import { SiteArticle } from '../../src/static/article-layout'
import { SiteCodeBlock } from '../../src/static/code-block'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
} from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

const LINE =
  "const room = await join(code, { player: 'ada', role: 'voter', reveal: 'facilitator', round: 1 })"
const CODE = ['import { join } from "./room"', '', LINE, 'await room.vote(5)'].join('\n')

let scratch = ''
let css = ''
let pre = ''

beforeAll(async () => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-guide-'))
  const out = join(scratch, 'static-guide.generated.css')
  const built = Bun.spawnSync(
    [
      join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss'),
      '--input',
      join(import.meta.dirname, 'fixture', 'static-article.css'),
      '--output',
      out,
    ],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (built.exitCode !== 0)
    throw new Error(`static-guide: tailwind failed:\n${built.stderr.toString()}`)
  css = readFileSync(out, 'utf8')
  const highlighter = await createHighlighter({
    themes: Object.values(basaltShiki.themes),
    langs: ['ts'],
    engine: createJavaScriptRegexEngine(),
  })
  pre = highlighter
    .codeToHtml(CODE, {
      lang: 'ts',
      themes: basaltShiki.themes,
      defaultColor: basaltShiki.defaultColor,
      transformers: basaltShiki.transformers,
    })
    .replace(/class="shiki[^"]*"/, 'class="astro-code"')
  highlighter.dispose()
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

const paragraph = (text: string) => createElement('p', null, text)
const SENTENCE =
  'A guide reads in lines of a comfortable length, so the eye finds the next line without a search. '

function guide(): string {
  const html = renderToStaticMarkup(
    createElement(SiteArticle, {
      title: 'Estimating with story points',
      toc: [
        { id: 'one', label: 'The room', level: 2 },
        { id: 'two', label: 'The vote', level: 2 },
      ],
      tocLabel: 'On this page',
      nav: createElement(
        'ul',
        null,
        createElement('li', null, createElement('a', { href: '/' }, 'Start')),
      ),
      navLabel: 'Guides',
      // oxlint-disable-next-line react/no-children-prop -- a .ts file, and the props type requires it
      children: createElement(
        Fragment,
        null,
        createElement('h2', { id: 'one' }, 'The room'),
        paragraph(SENTENCE.repeat(6)),
        createElement(SiteCodeBlock, {
          copyLabel: 'Copy code',
          copiedLabel: 'Copied',
          // oxlint-disable-next-line react/no-children-prop -- a .ts file, and the props type requires it
          children: createElement('pre'),
        }),
        createElement('h2', { id: 'two' }, 'The vote'),
        paragraph(SENTENCE.repeat(6)),
      ),
    }),
  )
  return html.replace('<pre></pre>', () => pre)
}

const documentOf = (): string =>
  '<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8" />' +
  '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>static-guide</title>' +
  `<style>${css}</style></head><body>${guide()}</body></html>`

async function measure(width: typeof PHONE) {
  const page = await openDocument(documentOf(), width, {
    pointer: width === PHONE ? 'coarse' : 'fine',
  })
  await page.settle()
  return page.raw.evaluate(() => {
    const one = <T extends Element>(selector: string): T => {
      const node = document.querySelector<T>(selector)
      if (node === null) throw new Error(`no ${selector}`)
      return node
    }
    const prose = one('.basalt-prose')
    const probe = document.createElement('div')
    probe.style.inlineSize = 'var(--basalt-measure)'
    prose.append(probe)
    const measure = probe.getBoundingClientRect().width
    probe.remove()
    const scroller = one<HTMLElement>('[data-basalt-code] pre')
    const frame = one('[data-basalt-code]').getBoundingClientRect()
    const rail = document.querySelector('.site-toc-aside')?.getBoundingClientRect()
    return {
      measure,
      text: one('.basalt-prose p').getBoundingClientRect().width,
      frame: frame.width,
      frameEnd: frame.right,
      railStart: rail?.left ?? null,
      scrolls: scroller.scrollWidth - scroller.clientWidth,
      pageWidth: document.documentElement.scrollWidth,
    }
  })
}

layout('a guide with a section navigation and a TOC rail', () => {
  test('the 96-character line fits the frame at 1440 while the text stays at the measure', async () => {
    expect(LINE).toHaveLength(96)
    const m = await measure(DESKTOP_1440)
    expect(m.text).toBeLessThanOrEqual(m.measure + 1)
    expect(m.frame).toBeGreaterThan(m.text + 100)
    expect(m.scrolls).toBeLessThanOrEqual(0)
    expect(m.railStart).not.toBeNull()
    expect(m.frameEnd).toBeLessThanOrEqual(m.railStart ?? 0)
    expect(m.pageWidth).toBe(DESKTOP_1440.width)
  })

  test('on a phone the frame scrolls inside itself and the page does not', async () => {
    const m = await measure(PHONE)
    expect(m.scrolls).toBeGreaterThan(0)
    expect(m.frame).toBeLessThanOrEqual(PHONE.width)
    expect(m.pageWidth).toBe(PHONE.width)
  })
})
