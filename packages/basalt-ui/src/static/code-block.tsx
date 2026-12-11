import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { pickDataAttributes } from '../common/props'
import { FILLED_ACTION } from './blocks'
import { Glyph } from './glyphs'
import { ACTION_BUTTON, CODE_CAPTION, CODE_FRAME, COPY_BUTTON } from './markup'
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
  /** A caption above the block: a file name, a language. */
  caption?: Slot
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
  action,
  caption,
  className,
  ...rest
}: SiteCodeBlockProps): ReactElement {
  const data = pickDataAttributes(rest)
  return (
    <figure
      data-slot="code-block"
      data-basalt-code=""
      className={cn(CODE_FRAME, action !== undefined && '[&_pre]:me-0', className)}
    >
      {caption !== undefined && <figcaption className={CODE_CAPTION}>{caption}</figcaption>}
      {children}
      {action === undefined ? (
        <button
          type="button"
          {...data}
          data-basalt-copy=""
          aria-label={copyLabel}
          data-copied-label={copiedLabel}
          className={COPY_BUTTON}
        >
          <span data-glyph="copy" className="contents">
            <Glyph name="copy" />
          </span>
          <span data-glyph="check" className="contents text-good">
            <Glyph name="check" />
          </span>
        </button>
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
