import { transformerNotationDiff, transformerNotationHighlight } from '@shikijs/transformers'
import type { BuiltinTheme, ShikiTransformer } from 'shiki'

/**
 * The Shiki setup a plain Astro site (no Starlight) needs for code that follows the scheme. Astro writes
 * each token with both themes' colors as custom properties (`--shiki-light`, `--shiki-dark`) and no color
 * of its own; `basalt-ui/prose.css` picks one by the scheme attribute and the system scheme.
 */

/** The shape of Astro's `markdown.shikiConfig` this export fills. */
export type BasaltShikiConfig = {
  themes: { light: BuiltinTheme; dark: BuiltinTheme }
  defaultColor: false
  wrap: boolean
  transformers: ShikiTransformer[]
}

const TERMINAL_LANGS = new Set(['bash', 'sh', 'shell', 'zsh', 'console', 'powershell'])

/** A fence's meta: Shiki types it as `{ __raw }`, a Markdown processor may hand over the string itself. */
function rawMeta(meta: unknown): string {
  if (typeof meta === 'string') return meta
  return (meta as { __raw?: string } | undefined)?.['__raw'] ?? ''
}

const TITLE = /(?:^|\s)title=(?:"([^"]*)"|'([^']*)')/

/** The lines `{2,4-6}` names, as inclusive ranges. A brace inside the title does not count. */
function markedRanges(meta: string): (readonly [number, number])[] {
  const list = /\{([\d\s,-]+)\}/.exec(meta.replace(TITLE, ''))?.[1] ?? ''
  return list.split(',').flatMap((part) => {
    const match = /^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(part)
    return match ? [[Number(match[1]), Number(match[2] ?? match[1])] as const] : []
  })
}

/**
 * Reads `title="…"` and `{2,4-6}` from the fence meta. It marks the lines in the `code` hook, after the
 * notation transformers have dropped their comment-only lines, so a number counts the lines a reader sees.
 */
function basaltCodeMeta(): ShikiTransformer {
  return {
    name: 'basalt:code-meta',
    code(node) {
      const ranges = markedRanges(rawMeta(this.options.meta))
      const lines = node.children.filter((child) => child.type === 'element')
      for (const [index, line] of lines.entries()) {
        if (ranges.some(([from, to]) => index + 1 >= from && index + 1 <= to)) {
          this.addClassToHast(line, 'highlighted')
        }
      }
    },
    pre(node) {
      const match = TITLE.exec(rawMeta(this.options.meta))
      const title = match?.[1] ?? match?.[2]
      const lang = this.options.lang
      let variant: 'file' | 'terminal' | 'diff' | undefined
      if (title) variant = 'file'
      else if (lang === 'diff') variant = 'diff'
      else if (TERMINAL_LANGS.has(lang)) variant = 'terminal'
      if (title) node.properties['dataTitle'] = title
      if (variant) node.properties['dataVariant'] = variant
    },
  }
}

/**
 * Lifts Shiki's 500 ms tokenize limit per line. A line that runs into it on a loaded machine comes back as
 * one token, so no notation comment is found and `[!code --]` reaches the page as text.
 */
function basaltWholeLines(): ShikiTransformer {
  return {
    name: 'basalt:whole-lines',
    preprocess(_code, options) {
      options.tokenizeTimeLimit = 0
    },
  }
}

/**
 * Astro's `markdown.shikiConfig` for basalt: a light and a dark theme, both written as custom
 * properties, so the page's scheme decides which one a block shows with no script and no repaint. Its
 * transformers mark highlighted and diff lines and write a fence's title and kind on the `pre`.
 *
 * @useWhen an Astro site highlights fenced code with Astro's own Shiki and renders it in basalt's prose
 * @neverWhen the code is not a fence Astro highlights, such as a string a page or an island holds (use `CodeBlock`)
 * @instead CodeBlock
 *
 * @example
 * import { basaltShiki } from 'basalt-ui/astro'
 * export default defineConfig({ markdown: { shikiConfig: basaltShiki } })
 */
export const basaltShiki: BasaltShikiConfig = {
  themes: { light: 'github-light-high-contrast', dark: 'github-dark-default' },
  defaultColor: false,
  wrap: false,
  transformers: [
    basaltWholeLines(),
    transformerNotationHighlight(),
    transformerNotationDiff(),
    basaltCodeMeta(),
  ],
}
