/**
 * `basaltShiki` run through Shiki's real highlighter. A fence's meta arrives as a string or as
 * `{ __raw }`, so both shapes are asserted. The JavaScript regex engine, because the DOM preload's
 * `Response` cannot unpack the inlined WebAssembly one.
 */
import { describe, expect, spyOn, test } from 'bun:test'
import { createHighlighter } from 'shiki'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import { basaltShiki } from './shiki'

const highlighter = await createHighlighter({
  themes: Object.values(basaltShiki.themes),
  langs: ['ts', 'bash', 'diff', 'powershell', 'shellsession'],
  engine: createJavaScriptRegexEngine(),
})

type Root = ReturnType<typeof highlighter.codeToHast>
type Element = Extract<Root['children'][number], { type: 'element' }>

const elements = (node: Element): Element[] => node.children.filter((c) => c.type === 'element')
const classes = (node: Element): string[] =>
  [node.properties['class'] ?? []].flat().join(' ').split(' ')

function render(code: string, lang: string, meta?: string | { __raw: string }) {
  const root = highlighter.codeToHast(code, {
    lang,
    themes: basaltShiki.themes,
    defaultColor: basaltShiki.defaultColor,
    transformers: basaltShiki.transformers,
    ...(meta === undefined ? {} : { meta: meta as { __raw: string } }),
  })
  const pre = root.children[0] as Element
  const lines = elements(elements(pre)[0] as Element)
  return { pre, lines, marked: lines.map((line) => classes(line).includes('highlighted')) }
}

const THREE = 'const a = 1\nconst b = 2\nconst c = 3'
const shapes = [
  ['a string', (raw: string) => raw],
  ['{ __raw }', (raw: string) => ({ __raw: raw })],
] as const

describe.each(shapes)('fence meta as %s', (_, meta) => {
  test('a title and a brace list', () => {
    const { pre, marked } = render(THREE, 'ts', meta('title="room.ts" {2}'))
    expect(pre.properties['dataTitle']).toBe('room.ts')
    expect(pre.properties['dataVariant']).toBe('file')
    expect(marked).toEqual([false, true, false])
  })

  test('a range and a single line, and no brace read from inside the title', () => {
    const code = 'a\nb\nc\nd\ne\nf'
    const { marked } = render(code, 'ts', meta('{2, 4-5} title="{1}.ts"'))
    expect(marked).toEqual([false, true, false, true, true, false])
  })

  test('a title wins over the terminal and the diff variant', () => {
    for (const lang of ['bash', 'diff']) {
      const { pre } = render('a', lang, meta('title="x"'))
      expect(pre.properties['dataVariant']).toBe('file')
    }
  })
})

describe('the variant by language', () => {
  test.each(['bash', 'sh', 'shell', 'zsh', 'console', 'powershell'])('%s is a terminal', (lang) => {
    const { pre } = render('ls', lang)
    expect(pre.properties['dataVariant']).toBe('terminal')
    expect(pre.properties['dataTitle']).toBeUndefined()
  })

  test('a diff fence', () => {
    const { pre } = render('-a\n+b', 'diff')
    expect(pre.properties['dataVariant']).toBe('diff')
  })

  test('nothing otherwise', () => {
    const { pre, marked } = render(THREE, 'ts')
    expect(pre.properties['dataVariant']).toBeUndefined()
    expect(marked).toEqual([false, false, false])
  })
})

describe('notation comments', () => {
  test('highlight, add and remove, with the comment dropped', () => {
    const code = [
      'const a = 1 // [!code highlight]',
      'const b = 2 // [!code ++]',
      'const c = 3 // [!code --]',
    ].join('\n')
    const { lines } = render(code, 'ts')
    expect(lines.map(classes)).toEqual([
      ['line', 'highlighted'],
      ['line', 'diff', 'add'],
      ['line', 'diff', 'remove'],
    ])
    expect(JSON.stringify(lines)).not.toContain('[!code')
  })

  test('a slow machine drops no comment: every line takes longer than Shiki allows by default', () => {
    let now = 0
    const clock = spyOn(Date, 'now').mockImplementation(() => (now += 1000))
    try {
      const { lines } = render('const a = 1 // [!code --]\n// gone [!code --]', 'ts')
      expect(lines.map(classes)).toEqual([
        ['line', 'diff', 'remove'],
        ['line', 'diff', 'remove'],
      ])
      expect(JSON.stringify(lines)).not.toContain('[!code')
    } finally {
      clock.mockRestore()
    }
  })

  test('a brace number counts the lines left after a comment-only line is dropped', () => {
    const code = ['// [!code highlight]', 'const a = 1', 'const b = 2'].join('\n')
    const { marked } = render(code, 'ts', { __raw: '{2}' })
    expect(marked).toEqual([true, true])
  })
})
