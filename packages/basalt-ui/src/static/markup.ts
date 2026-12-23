/**
 * The class lists of the parts a site's authored content shares: the MDX component map
 * (`siteMdxComponents`), `SiteCodeBlock` and the plain-Markdown plugin of `basaltAstro({ markdown })`
 * (`astro/notes.ts`). One list each, so a note and an article read the same. Tailwind finds them here,
 * because `static.css` sources this directory.
 */

/** Vertical rhythm for a block that is not a prose element, so it sits like its siblings. */
export const BLOCK = 'in-[.basalt-prose]:mt-(--basalt-rhythm-2)'

/** The link inside a heading that makes its anchor. */
export const HEADING_LINK = 'focus-ring rounded-chip text-inherit no-underline hover:underline'

/** The box a table scrolls sideways in. */
export const TABLE_SCROLLER = `${BLOCK} overflow-x-auto`

/**
 * A code block's frame. The `pre` ends 3rem before the frame does and the copy button sits in that
 * strip, so a long line scrolls inside the `pre` and never runs under the button.
 */
export const CODE_FRAME = [
  `group/code relative m-0 rounded-inset bg-inset ring-1 ring-border ${BLOCK}`,
  '[&_pre]:m-0 [&_pre]:me-12 [&_pre]:overflow-x-auto [&_pre]:bg-transparent [&_pre]:px-4 [&_pre]:py-3 [&_pre]:font-mono [&_pre]:text-sm',
].join(' ')

/** The caption row of a code block: a file name, a language. It keeps clear of the button too. */
export const CODE_CAPTION = 'px-4 pt-2 pe-12 font-mono text-xs text-muted-foreground'

/**
 * The bar of a `file` or `terminal` code block: the tab or mark at its start, the copy button at its
 * end. It is the figure's `figcaption`, so `m-0` drops the margin prose gives a caption.
 */
export const CODE_BAR =
  'm-0 flex items-center gap-2 rounded-t-inset border-b border-border bg-card ps-4 pe-1 font-mono text-xs text-muted-foreground'

/** The variants that draw a bar: it holds the tab or mark and the copy button. */
export const isBarred = (variant: unknown): boolean => variant === 'file' || variant === 'terminal'

/** A bar holds the copy button, so the `pre` under it runs the frame's full width. */
export const CODE_FRAME_BARRED = '[&_pre]:me-0'

/** The `>_` mark of a `terminal` bar; it gives a bar without a tab its height. */
export const CODE_MARK = 'py-3'

/** The file name in a bar, with the tab's line under its text, on the bar's bottom border. */
export const CODE_TAB = '-mb-px min-w-0 truncate border-b-2 border-brand py-3 text-foreground'

/**
 * A labelled copy button under a code block: the filled action's size and type. Its two spans swap
 * on `data-copied`, as the icon button's do.
 */
export const ACTION_BUTTON =
  'focus-ring inline-flex h-10 items-center rounded-ctrl px-4 text-sm font-medium transition-colors [&[data-copied]>[data-glyph=copy]]:hidden [&:not([data-copied])>[data-glyph=check]]:hidden'

export const COPY_BUTTON =
  'focus-ring absolute end-2 top-2 inline-flex size-8 items-center justify-center rounded-ctrl bg-card text-muted-foreground shadow-raised transition-opacity hover:text-foreground pointer-fine:opacity-0 pointer-fine:group-focus-within/code:opacity-100 pointer-fine:group-hover/code:opacity-100 data-copied:opacity-100 [&[data-copied]>[data-glyph=copy]]:hidden [&:not([data-copied])>[data-glyph=check]]:hidden'

/** The copy button at the end of a bar: always visible, and flat, since the bar is its surface. */
export const COPY_BAR_BUTTON =
  'focus-ring my-1 ms-auto inline-flex size-8 shrink-0 items-center justify-center rounded-ctrl text-muted-foreground hover:text-foreground [&[data-copied]>[data-glyph=copy]]:hidden [&:not([data-copied])>[data-glyph=check]]:hidden'
