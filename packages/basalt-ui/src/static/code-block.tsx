import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { pickDataAttributes } from '../common/props'
import { FILLED_ACTION } from './blocks'
import { Glyph } from './glyphs'
import {
  ACTION_BUTTON,
  CODE_BAR,
  CODE_CAPTION,
  CODE_FRAME,
  CODE_FRAME_BARRED,
  CODE_MARK,
  CODE_TAB,
  isBarred,
  COPY_BAR_BUTTON,
  COPY_BUTTON,
} from './markup'
import type { Slot } from './types'

export type SiteCodeBlockProps = {
  /** The block itself: a `<pre>` your toolchain rendered (Astro's Shiki, an MDX `pre`), or plain text. */
  children: Slot
  /** The icon copy button's accessible name ("Copy code"). Unused when `action` is set. */
  copyLabel: string
  /**
   * The label of a filled button under the block that copies it ("Copy the prompt"): the page's one
   * action, always visible. It replaces the icon button, which on a fine pointer shows on hover only.
   */
  action?: string
  /** Announced once the copy succeeded ("Copied"). */
  copiedLabel: string
  /** A caption above the block: a file name, a language. In `file` and `terminal` it sits in the bar. */
  caption?: Slot
  /**
   * The accessible name of a block wider than its frame: `siteScript()` puts such a `pre` in the tab
   * order, so the keyboard can scroll it. Default: the copy button's name.
   */
  scrollLabel?: string
  /**
   * What the block shows. `file` draws a bar with `caption` as a tab, `terminal` a bar with a `>_`
   * mark; both keep the copy button visible at the bar's end. `diff` and `plain` have no bar.
   * `basaltShiki` writes the kind of a fence on its `pre`, and `siteMdxComponents` passes it on.
   */
  variant?: 'plain' | 'file' | 'terminal' | 'diff' | undefined
  className?: string
  /** `data-*` attributes go on the copy button, an analytics hook such as `data-umami-event`. */
  [attribute: `data-${string}`]: string | undefined
}

/**
 * A code block with a copy button, or with `action`, a labelled filled button under the block. Highlighting stays with the host's toolchain: pass the `<pre>`
 * it rendered as `children`, and the prose sheet styles it by element. The button is plain
 * markup; `siteScript()` copies the block's text, flips the glyph for a moment and announces
 * `copiedLabel`, in the button's own text too when it is the `action`. Without the script the block stays selectable.
 *
 * @useWhen an article shows source a reader will paste, or a page's one action is to copy a prompt or a command
 * @neverWhen the code streams in from a model (use `CodeBlock` from `basalt-ui/content`)
 * @instead CodeBlock
 *
 * @example
 * <SiteCodeBlock copyLabel="Copy code" copiedLabel="Copied"><pre><code>bun add basalt-ui</code></pre></SiteCodeBlock>
 *
 * @example A prompt as the page's one action
 * <SiteCodeBlock copyLabel="Copy" copiedLabel="Copied" action="Copy the prompt"><pre>Set up basalt-ui here</pre></SiteCodeBlock>
 */
export function SiteCodeBlock({
  children,
  copyLabel,
  copiedLabel,
  scrollLabel,
  action,
  caption,
  variant = 'plain',
  className,
  ...rest
}: SiteCodeBlockProps): ReactElement {
  const data = pickDataAttributes(rest)
  const bar = isBarred(variant)
  const copy = (buttonClass: string): ReactElement => (
    <button
      type="button"
      {...data}
      data-basalt-copy=""
      aria-label={copyLabel}
      data-copied-label={copiedLabel}
      className={buttonClass}
    >
      <span data-glyph="copy" className="contents">
        <Glyph name="copy" />
      </span>
      <span data-glyph="check" className="contents text-good">
        <Glyph name="check" />
      </span>
    </button>
  )
  return (
    <figure
      data-slot="code-block"
      data-basalt-code=""
      data-scroll-label={scrollLabel}
      data-variant={variant === 'plain' ? undefined : variant}
      className={cn(CODE_FRAME, (action !== undefined || bar) && CODE_FRAME_BARRED, className)}
    >
      {bar ? (
        <figcaption className={CODE_BAR}>
          {variant === 'terminal' && (
            <span aria-hidden="true" className={CODE_MARK}>
              {'>_'}
            </span>
          )}
          {caption !== undefined && <span className={CODE_TAB}>{caption}</span>}
          {action === undefined && copy(COPY_BAR_BUTTON)}
        </figcaption>
      ) : (
        caption !== undefined && <figcaption className={CODE_CAPTION}>{caption}</figcaption>
      )}
      {children}
      {action === undefined ? (
        !bar && copy(COPY_BUTTON)
      ) : (
        <div className="px-4 pb-4">
          <button
            type="button"
            {...data}
            data-basalt-copy=""
            data-copied-label={copiedLabel}
            className={cn(ACTION_BUTTON, FILLED_ACTION)}
          >
            <span data-glyph="copy" className="contents">
              {action}
            </span>
            <span data-glyph="check" className="inline-flex items-center gap-2">
              <Glyph name="check" />
              {copiedLabel}
            </span>
          </button>
        </div>
      )}
      <output className="sr-only" data-basalt-copy-status="" />
    </figure>
  )
}
