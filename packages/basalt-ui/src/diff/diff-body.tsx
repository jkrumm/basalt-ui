/**
 * The drawn diff, its own chunk: `@pierre/diffs` (parser, word marks, folding) arrives when a
 * `DiffView` first shows one, and shiki and the grammar of the file after that.
 */
import { i18n, registerCustomTheme } from '@pierre/diffs'
import type { DiffsThemeNames } from '@pierre/diffs'
import { PatchDiff, Virtualizer } from '@pierre/diffs/react'
import { useEffect } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import { diff } from '../core/messages/diff'
import { useMessages } from '../core/messages/use-messages'
import { useLocale } from '../core/use-locale'

/** The two themes `CodeBlock` colors with, under names of their own so an app's themes stay untouched. */
const THEMES = { light: 'basalt-diff-light', dark: 'basalt-diff-dark' } as const

registerCustomTheme(THEMES.light, async () => ({
  ...(await import('@shikijs/themes/github-light-high-contrast')).default,
  name: THEMES.light,
}))
registerCustomTheme(THEMES.dark, async () => ({
  ...(await import('@shikijs/themes/github-dark-default')).default,
  name: THEMES.dark,
}))

/** A file side with more lines than this stays uncolored: shiki tokenizes on the main thread. */
const HIGHLIGHT_LINES = 600

/** A status color mixed into the surface, and the same as a see-through wash. */
const mix = (tone: 'good' | 'bad', pct: number): string =>
  `color-mix(in srgb, var(--basalt-${tone}) ${pct}%, var(--basalt-inset))`
const wash = (tone: 'good' | 'bad', pct: number): string =>
  `color-mix(in srgb, var(--basalt-${tone}) ${pct}%, transparent)`

/**
 * The renderer draws in a shadow root, which custom properties and `color-scheme` cross. Declared on
 * the host they win over its own `:host` defaults, so every surface, ink and status color is a token.
 */
const TOKENS = {
  colorScheme: 'inherit',
  display: 'block',
  '--diffs-bg': 'var(--basalt-inset)',
  '--diffs-fg': 'var(--basalt-ink)',
  '--diffs-fg-number-override': 'var(--basalt-ink-muted)',
  '--diffs-addition-color-override': 'var(--basalt-good)',
  '--diffs-deletion-color-override': 'var(--basalt-bad)',
  '--diffs-modified-color-override': 'var(--basalt-info)',
  // tints light enough that every token stays at 4.5:1 on a changed line and on a marked word
  '--diffs-bg-addition-override': mix('good', 10),
  '--diffs-bg-deletion-override': mix('bad', 10),
  '--diffs-bg-addition-number-override': mix('good', 14),
  '--diffs-bg-deletion-number-override': mix('bad', 14),
  '--diffs-bg-addition-emphasis-override': wash('good', 14),
  '--diffs-bg-deletion-emphasis-override': wash('bad', 14),
  '--diffs-font-family': 'var(--basalt-font-mono)',
  '--diffs-header-font-family': 'var(--basalt-font-sans)',
  '--diffs-font-size': '13px',
  '--diffs-line-height': '20px',
} as CSSProperties

/** Token colors lean toward the ink, so each clears 4.5:1 on the tinted lines too. */
const CSS = `
/* a status told by hue and glyph alone; the counts beside it say what changed */
[data-change-icon] {
  display: none;
}
[data-line] span[style*='--diffs-token'] {
  color: light-dark(
    color-mix(in srgb, var(--diffs-token-light, var(--basalt-ink)) 75%, var(--basalt-ink)),
    color-mix(in srgb, var(--diffs-token-dark, var(--basalt-ink)) 80%, var(--basalt-ink))
  );
}
`

export type DiffBodyProps = {
  patch: string
  split: boolean
  wrap: boolean
  virtual: boolean
}

export function DiffBody({ patch, split, wrap, virtual }: DiffBodyProps): ReactElement {
  const t = useMessages(diff)
  const locale = useLocale()
  // the renderer keeps one set of labels for the page, the provider's language
  useEffect(() => {
    i18n.set({
      locale,
      messages: {
        unmodifiedLines: t('diff.unmodified'),
        unknownUnmodifiedLines: t('diff.moreContext'),
        noNewlineAtEndOfFile: t('diff.noNewline'),
      },
    })
  }, [locale, t])
  const body = (
    <PatchDiff
      patch={patch}
      disableWorkerPool
      style={TOKENS}
      options={{
        theme: THEMES as Record<'light' | 'dark', DiffsThemeNames>,
        diffStyle: split ? 'split' : 'unified',
        overflow: wrap ? 'wrap' : 'scroll',
        diffIndicators: 'classic',
        hunkSeparators: 'line-info-basic',
        tokenizeMaxLength: HIGHLIGHT_LINES,
        unsafeCSS: CSS,
      }}
    />
  )
  return virtual ? (
    <Virtualizer className="max-h-[70vh] overflow-auto overscroll-contain">{body}</Virtualizer>
  ) : (
    body
  )
}
