import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The v3 page half (Prose, Callout, Toc, ArticleLayout, mdxComponents and their helpers) imports nothing from the
 * 2.x `content` module, and none of the markdown pipeline packages.
 */
const DIR = import.meta.dir
const SOURCES = [
  'prose.tsx',
  'callout.tsx',
  'toc.tsx',
  'toc-click-pin.ts',
  'toc-spy.ts',
  'article-layout.tsx',
  'article-progress.tsx',
  'core/article-date.ts',
  'mdx.tsx',
]

const importsOf = (source: string): string[] =>
  [...source.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)].map((m) => m[1]!)

const BANNED = /(^|\/)content(\/|$)|^(react-markdown|remark-gfm|remend)(\/|$)|^(rehype-|@mdx-js)/

describe('src/page layering', () => {
  for (const file of SOURCES) {
    test(`${file} imports nothing from content or the markdown pipeline`, () => {
      const specs = importsOf(readFileSync(join(DIR, file), 'utf8'))
      for (const spec of specs) expect(spec, file).not.toMatch(BANNED)
    })
  }
})
