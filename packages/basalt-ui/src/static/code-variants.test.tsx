/**
 * The markup of each `SiteCodeBlock` variant, and what the MDX `pre` reads off a fence to pick one.
 * The geometry and the contrast are `tests/layout/static-code.layout.test.ts`.
 */
import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ComponentType } from 'react'
import { SiteCodeBlock } from './code-block'
import type { SiteCodeBlockProps } from './code-block'
import { siteMdxComponents } from './mdx'

const block = (variant?: SiteCodeBlockProps['variant'], caption?: string): HTMLElement => {
  const host = document.createElement('div')
  host.innerHTML = renderToStaticMarkup(
    <SiteCodeBlock copyLabel="Copy" copiedLabel="Copied" variant={variant} caption={caption}>
      <pre>
        <code>x</code>
      </pre>
    </SiteCodeBlock>,
  )
  return host.firstElementChild as HTMLElement
}

const buttons = (figure: HTMLElement): HTMLButtonElement[] => [
  ...figure.querySelectorAll<HTMLButtonElement>('button[data-basalt-copy]'),
]

describe('SiteCodeBlock variants', () => {
  test('file: a figcaption bar holds the title and the one copy button', () => {
    const figure = block('file', 'room.ts')
    const bar = figure.querySelector('figcaption')
    expect(bar?.className).toContain('border-b')
    expect(bar?.textContent).toBe('room.ts')
    expect(buttons(figure)).toHaveLength(1)
    expect(buttons(figure)[0]?.parentElement).toBe(bar)
  })

  test('terminal: the bar holds a mark no reader hears, with or without a caption', () => {
    for (const caption of [undefined, 'server']) {
      const figure = block('terminal', caption)
      const bar = figure.querySelector('figcaption')
      expect(bar?.querySelector('[aria-hidden="true"]')?.textContent).toBe('>_')
      expect(bar?.textContent).toBe(`>_${caption ?? ''}`)
      expect(buttons(figure)[0]?.parentElement).toBe(bar)
    }
  })

  test('a bar keeps the button visible and lets the pre run the full width', () => {
    for (const variant of ['file', 'terminal'] as const) {
      const figure = block(variant, 'a')
      expect(buttons(figure)[0]?.className).not.toContain('opacity-0')
      expect(figure.className).toContain('[&_pre]:me-0')
    }
  })

  test('plain is the default, and diff draws the same frame: no bar, the button in the corner', () => {
    expect(block('plain', 'a.ts').outerHTML).toBe(block(undefined, 'a.ts').outerHTML)
    expect(block('diff', 'a.ts').outerHTML.replace(' data-variant="diff"', '')).toBe(
      block(undefined, 'a.ts').outerHTML,
    )
    const figure = block('diff')
    expect(figure.querySelector('figcaption')).toBeNull()
    expect(buttons(figure)[0]?.parentElement).toBe(figure)
    expect(buttons(figure)[0]?.className).toContain('absolute end-2 top-2')
  })

  test('no variant writes a script', () => {
    for (const variant of ['plain', 'file', 'terminal', 'diff'] as const) {
      expect(block(variant, 'a').outerHTML).not.toContain('<script')
    }
  })
})

describe('siteMdxComponents pre variants', () => {
  const Pre = siteMdxComponents({ copyLabel: 'Copy', copiedLabel: 'Copied' })[
    'pre'
  ] as unknown as ComponentType<Record<string, unknown>>

  test('a fence with a title draws the file tab', () => {
    const html = renderToStaticMarkup(<Pre data-title="room.ts" data-variant="file" />)
    expect(html).toContain('<figcaption')
    expect(html).toContain('>room.ts</span>')
  })

  test('a shell fence draws the terminal bar, and a fence with no kind draws none', () => {
    expect(renderToStaticMarkup(<Pre data-variant="terminal" />)).toContain('&gt;_')
    expect(renderToStaticMarkup(<Pre />)).not.toContain('<figcaption')
  })
})
