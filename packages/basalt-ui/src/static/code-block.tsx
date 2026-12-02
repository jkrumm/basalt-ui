import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { Glyph } from './glyphs'
import { CODE_CAPTION, CODE_FRAME, COPY_BUTTON } from './markup'
import type { Slot } from './types'

export type SiteCodeBlockProps = {
  /** The block itself: a `<pre>` your toolchain rendered (Astro's Shiki, an MDX `pre`), or plain text. */
  children: Slot
  /** The copy button's accessible name ("Copy code"). */
  copyLabel: string
  /** Announced once the copy succeeded ("Copied"). */
  copiedLabel: string
  /** A caption above the block: a file name, a language. */
  caption?: Slot
  className?: string
}

/**
 * A code block with a copy button. Highlighting stays with the host's toolchain: pass the `<pre>`
 * it rendered as `children`, and the prose sheet styles it by element. The button is plain
 * markup; `siteScript()` copies the block's text, flips the glyph for a moment and announces
 * `copiedLabel`. Without the script the block stays selectable.
 *
 * @useWhen an article shows source a reader will paste
 * @neverWhen the code streams in from a model (use `CodeBlock` from `basalt-ui/content`)
 * @instead CodeBlock
 *
 * @example
 * <SiteCodeBlock copyLabel="Copy code" copiedLabel="Copied"><pre><code>bun add basalt-ui</code></pre></SiteCodeBlock>
 */
export function SiteCodeBlock({
  children,
  copyLabel,
  copiedLabel,
  caption,
  className,
}: SiteCodeBlockProps): ReactElement {
  return (
    <figure data-slot="code-block" data-basalt-code="" className={cn(CODE_FRAME, className)}>
      {caption !== undefined && <figcaption className={CODE_CAPTION}>{caption}</figcaption>}
      {children}
      <button
        type="button"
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
      <output className="sr-only" data-basalt-copy-status="" />
    </figure>
  )
}
