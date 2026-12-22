/**
 * `SiteCodeBlock`'s variants in real Chrome, inside `.basalt-prose`, over code `basaltShiki` colored:
 * where the copy button sits, that a marked line is tinted across the frame and stays readable, and that
 * the text the copy button reads keeps its blank lines.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createHighlighter } from 'shiki'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import { basaltShiki } from '../../src/astro/shiki'
import { siteScript } from '../../src/static/site-script'
import { SiteCodeBlock } from '../../src/static/code-block'
import type { SiteCodeBlockProps } from '../../src/static/code-block'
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

// The comment and the long line are deliberate: the faintest token and a line wider than a phone.
const CODE = [
  'const room = await join(code) // [!code highlight]',
  '',
  '// Every vote stays hidden until the facilitator reveals the round to all of the players.',
  'const before = room.votes // [!code --]',
  '// the server reveals them [!code --]',
  'const after = room.reveal() // [!code ++]',
  "export const label = 'done' // [!code ++]",
  "export async function leave(id = 'all', after = 30) { return new Room(id).close(after) }",
].join('\n')

const VARIANTS = ['plain', 'file', 'terminal', 'diff'] as const

let scratch = ''
let css = ''
let pre = ''

beforeAll(async () => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-code-'))
  const out = join(scratch, 'static-code.generated.css')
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
    throw new Error(`static-code: tailwind failed:\n${built.stderr.toString()}`)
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

function block(variant: NonNullable<SiteCodeBlockProps['variant']>): string {
  const html = renderToStaticMarkup(
    createElement(SiteCodeBlock, {
      copyLabel: 'Copy code',
      copiedLabel: 'Copied',
      variant,
      ...(variant === 'file' && { caption: 'room.ts' }),
      // oxlint-disable-next-line react/no-children-prop -- a .ts file, and the props type requires it
      children: createElement('pre'),
    }),
  )
  return html.replace('<pre></pre>', () => pre)
}

const documentOf = (scheme: 'light' | 'dark'): string =>
  `<!doctype html><html lang="en" data-theme="${scheme}"><head><meta charset="utf-8" />` +
  '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>static-code</title>' +
  `<style>${css}</style></head><body><main class="basalt-prose" style="padding:16px">` +
  VARIANTS.map((variant) => `<div id="${variant}">${block(variant)}</div>`).join('') +
  '</main></body></html>'

type Measured = {
  top: number
  end: number
  opacity: string
  plainTint: string
  highlightTint: string
  /** How far the highlighted line's box stops short of the `pre`'s two edges. */
  short: [number, number]
  /** The lowest text contrast on the plain lines, and on an added and a removed line. */
  lowestPlain: number
  added: number
  removed: number
  text: string
  pageWidth: number
  /** The `pre`'s own edge: the frame draws the only one. */
  inner: string
}

async function measure(
  width: typeof PHONE,
  scheme: 'light' | 'dark',
): Promise<Record<string, Measured>> {
  const coarse = width === PHONE
  const page = await openDocument(documentOf(scheme), width, {
    pointer: coarse ? 'coarse' : 'fine',
  })
  await page.settle()
  // The callback runs in the page, so its helpers cannot live in this module's scope.
  /* oxlint-disable unicorn/consistent-function-scoping */
  return page.raw.evaluate((ids) => {
    // Painting onto a canvas turns any CSS color (oklab, color-mix) into the sRGB bytes on screen.
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (context === null) throw new Error('no 2d context')
    const paint = (colors: string[]): number[] => {
      context.clearRect(0, 0, 1, 1)
      for (const color of ['white', ...colors]) {
        context.fillStyle = color
        context.fillRect(0, 0, 1, 1)
      }
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
    }
    const behind = (element: Element): string[] => {
      const colors: string[] = []
      for (let node: Element | null = element; node !== null; node = node.parentElement) {
        colors.unshift(getComputedStyle(node).backgroundColor)
      }
      return colors
    }
    const luminance = ([r = 0, g = 0, b = 0]: number[]): number => {
      const linear = (byte: number): number =>
        byte / 255 <= 0.04045 ? byte / 255 / 12.92 : ((byte / 255 + 0.055) / 1.055) ** 2.4
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
    }
    const lowest = (lines: Element[]): number =>
      Math.min(
        ...lines
          .flatMap((line) => [...line.querySelectorAll('span')])
          .filter((span) => (span.textContent ?? '').trim() !== '')
          .map((span) => {
            const background = behind(span)
            const a = luminance(paint(background))
            const b = luminance(paint([...background, getComputedStyle(span).color]))
            return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
          }),
      )
    return Object.fromEntries(
      ids.map((id) => {
        const root = document.querySelector(`#${id}`)
        const figure = root?.querySelector('figure')
        const button = figure?.querySelector('button')
        const scroller = figure?.querySelector('pre')
        const highlighted = figure?.querySelector('.line.highlighted')
        const plain = figure?.querySelector('.line:not(.highlighted):not(.diff)')
        if (!figure || !button || !scroller || !highlighted || !plain) throw new Error(id)
        const frame = figure.getBoundingClientRect()
        const box = button.getBoundingClientRect()
        const inner = scroller.getBoundingClientRect()
        const line = highlighted.getBoundingClientRect()
        return [
          id,
          {
            top: box.top - frame.top,
            end: frame.right - box.right,
            opacity: getComputedStyle(button).opacity,
            plainTint: paint(behind(plain)).join(),
            highlightTint: paint(behind(highlighted)).join(),
            short: [line.left - inner.left, scroller.scrollWidth - (line.right - inner.left)] as [
              number,
              number,
            ],
            lowestPlain: lowest([...figure.querySelectorAll('.line:not(.highlighted):not(.diff)')]),
            added: lowest([...figure.querySelectorAll('.line.diff.add')]),
            removed: lowest([...figure.querySelectorAll('.line.diff.remove')]),
            text: scroller.innerText,
            pageWidth: document.documentElement.scrollWidth,
            inner: getComputedStyle(scroller).boxShadow,
          },
        ]
      }),
    )
  }, VARIANTS)
  /* oxlint-enable unicorn/consistent-function-scoping */
}

/** The fence without its notation, the trailing space the notation leaves aside. */
const trimLines = (code: string): string => code.replaceAll(/[ \t]+$/gm, '')
const SOURCE = trimLines(
  CODE.replaceAll(/\/\/ \[!code [^\]]+\]/g, '').replaceAll(' [!code --]', ''),
)

layout('the code block variants', () => {
  for (const [name, width] of [
    ['390', PHONE],
    ['1440', DESKTOP_1440],
  ] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`button, tints and contrast at ${name}, ${scheme}`, async () => {
        const measured = await measure(width, scheme)
        for (const variant of VARIANTS) {
          const m = measured[variant]
          if (!m) throw new Error(variant)
          expect(m.top).toBeGreaterThanOrEqual(0)
          expect(m.top).toBeLessThanOrEqual(48)
          expect(m.end).toBeGreaterThanOrEqual(0)
          expect(m.end).toBeLessThanOrEqual(16)
          expect(m.highlightTint).not.toBe(m.plainTint)
          expect(Math.abs(m.short[0])).toBeLessThan(1)
          expect(Math.abs(m.short[1])).toBeLessThan(1)
          expect(m.lowestPlain).toBeGreaterThanOrEqual(4.5)
          expect(m.added).toBeGreaterThanOrEqual(4.5)
          expect(m.removed).toBeGreaterThanOrEqual(4.5)
          expect(trimLines(m.text).trimEnd()).toBe(SOURCE)
          expect(m.pageWidth).toBe(width.width)
          expect(m.inner).toBe('none')
        }
        expect(measured['file']?.opacity).toBe('1')
        expect(measured['terminal']?.opacity).toBe('1')
      })
    }
  }
})

layout('a code block wider than its frame', () => {
  test('is a named tab stop under siteScript, and one that fits is left alone', async () => {
    const fits = renderToStaticMarkup(
      createElement(SiteCodeBlock, {
        copyLabel: 'Copy code',
        copiedLabel: 'Copied',
        // oxlint-disable-next-line react/no-children-prop -- a .ts file, and the props type requires it
        children: createElement('pre', null, 'ok'),
      }),
    )
    const wide = fits.replace('>ok<', () => `>${'wide '.repeat(80)}<`)
    const page = await openDocument(
      documentOf('light')
        .replace('</head>', () => `<script>${siteScript({}, ['copy'])}</script></head>`)
        .replace(
          '</main>',
          () => `<div id="wide">${wide}</div><div id="fits">${fits}</div></main>`,
        ),
      PHONE,
    )
    await page.settle()
    await page.raw.waitForSelector('#wide pre[tabindex="0"]')
    expect(await page.raw.getAttribute('#wide pre', 'aria-label')).toBe('Copy code')
    expect(await page.raw.getAttribute('#wide pre', 'role')).toBe('group')
    expect(await page.raw.getAttribute('#fits pre', 'tabindex')).toBeNull()
    await page.raw.evaluate(() => {
      const pre = document.querySelector<HTMLElement>('#wide pre')
      if (pre) pre.style.whiteSpace = 'pre-wrap'
      if (pre) pre.style.paddingBlockEnd = '1px'
    })
    await page.raw.waitForSelector('#wide pre:not([tabindex]):not([role])')
    await page.raw.evaluate(() => document.querySelector('#wide pre')?.removeAttribute('style'))
    await page.raw.waitForSelector('#wide pre[tabindex="0"]')
    await page.raw.addScriptTag({ path: join(REPO_ROOT, 'node_modules', 'axe-core', 'axe.min.js') })
    const serious = await page.raw.evaluate(async () => {
      const { axe } = window as unknown as {
        axe: { run: () => Promise<{ violations: { id: string; impact: string }[] }> }
      }
      const { violations } = await axe.run()
      return violations.filter((v) => v.impact === 'serious').map((v) => v.id)
    })
    expect(serious).not.toContain('scrollable-region-focusable')
  })
})
