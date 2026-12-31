/**
 * No control paints the canvas or the inset as its fill (Issue 3482): in dark both sit under the card,
 * so such a control reads as a hole in its card. A control fill is the field token (`bg-field`) or no
 * fill on the card. This reads the class strings of `src/ui` and `src/controls`;
 * `tests/layout/control-fills.layout.test.ts` holds the same rule on the rendered pages.
 */
import { describe, expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const SRC = join(import.meta.dirname, '..')

/** A class or a custom property that paints a surface under the card, behind any variant. */
const UNDER_CARD =
  /(?<![\w-])(?:bg-(?:background|inset|canvas|surface)(?![\w-])|bg-\((?:--basalt-(?:canvas|inset|surface))\)|bg-\[var\(--basalt-(?:canvas|inset|surface)\)\])/g

/** Uses that are no control fill: the file, how many it holds and what each paints. */
const ALLOWED: Readonly<Record<string, { count: number; why: string }>> = {
  'ui/belt.tsx': {
    count: 2,
    why: "the stations' well, a region the squares and labels sit on, and the same under an outline",
  },
  'ui/card.tsx': { count: 1, why: 'the card\'s inset band (data-surface="inset"), a region' },
  'ui/kbd.tsx': { count: 1, why: 'a key cap, printed text that takes no input' },
  'ui/table.tsx': { count: 1, why: 'the sticky table head, which must cover the rows under it' },
  'ui/tree.tsx': {
    count: 1,
    why: 'the sticky ancestor rows, painted in the surface under them to cover the rows they pass',
  },
  'controls/form-footer.tsx': {
    count: 1,
    why: 'the sticky footer band, which covers the form under it',
  },
  'controls/wizard-dialog.tsx': { count: 1, why: "the wizard's preview pane, a region" },
}

function uses(source: string): string[] {
  // A doc comment may name a class; only code paints one.
  return source.replace(/\/\*[\s\S]*?\*\/|(?<![:'"`])\/\/.*$/gm, '').match(UNDER_CARD) ?? []
}

function sources(): string[] {
  return ['ui', 'controls'].flatMap((dir) =>
    readdirSync(join(SRC, dir))
      .filter((file) => /\.tsx?$/.test(file) && !/\.(test|guard)[.-]|type-guard/.test(file))
      .map((file) => `${dir}/${file}`),
  )
}

describe('control fills in src/ui and src/controls', () => {
  test('only the allowlisted regions paint the canvas or the inset', () => {
    const found: Record<string, number> = {}
    for (const file of sources()) {
      const count = uses(readFileSync(join(SRC, file), 'utf8')).length
      if (count > 0) found[file] = count
    }
    const expected = Object.fromEntries(
      Object.entries(ALLOWED).map(([file, entry]) => [file, entry.count]),
    )
    expect(found).toEqual(expected)
  })

  test('the reader finds a fill behind any variant and leaves other utilities alone', () => {
    expect(uses("'rounded-ctrl bg-background p-1'")).toEqual(['bg-background'])
    expect(uses("'data-readonly:bg-inset before:bg-background/80'")).toHaveLength(2)
    expect(uses("'bg-(--basalt-canvas)'")).toHaveLength(1)
    expect(uses("'bg-field bg-card ring-offset-background inset-ring-1'")).toEqual([])
    expect(uses('// bg-inset in a comment\n/* bg-background */')).toEqual([])
  })
})
