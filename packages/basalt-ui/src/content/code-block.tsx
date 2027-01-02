import { Suspense, use, useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { writeClipboard } from '../core/clipboard'
import { ai } from '../core/messages/ai'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { Button } from '../ui/button'
import type { CodeBlockProps } from './contract'
import { canHighlight, getHighlight } from './highlighter'

export type { CodeBlockProps } from './contract'

const COPIED_MS = 1500

/**
 * The box both states share: room on the right for the button, and on a touch screen the code starts
 * under the button's row (the button is always shown there). The default scrolls a long line sideways
 * (`overflow-x-auto`); `wrap` breaks it at the box's edge instead (`wrap-anywhere`), so the box never
 * scrolls. Each state adds one of the two.
 */
const BODY_BASE =
  'm-0 block bg-transparent py-3 ps-3 pe-10 font-mono text-sm leading-relaxed text-foreground focus-ring pointer-coarse:pt-10'
const BODY_SCROLL = `${BODY_BASE} overflow-x-auto`
const BODY_WRAP = `${BODY_BASE} whitespace-pre-wrap wrap-anywhere`

/**
 * Shiki emits `--shiki-light` and `--shiki-dark` per token; the scheme picks one (`[data-theme]`). The
 * light one leans 10% toward the ink: its comment color is under 4.5:1 on the inset surface.
 */
const HIGHLIGHTED_BASE =
  '[&_.shiki_span]:text-[color-mix(in_srgb,var(--shiki-light)_90%,var(--basalt-ink))] dark:[&_.shiki_span]:text-(--shiki-dark) [&_pre]:m-0 [&_pre]:bg-transparent! [&_pre]:py-3 pointer-coarse:[&_pre]:pt-10 [&_pre]:ps-3 [&_pre]:pe-10 [&_pre]:text-sm [&_pre]:leading-relaxed [&_pre]:shadow-none [&_pre]:ring-0'
const HIGHLIGHTED_SCROLL = `${HIGHLIGHTED_BASE} [&_pre]:overflow-x-auto`
const HIGHLIGHTED_WRAP = `${HIGHLIGHTED_BASE} [&_pre]:whitespace-pre-wrap [&_pre]:wrap-anywhere`

function CopyGlyph({ copied }: { copied: boolean }): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {copied ? (
        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
      ) : (
        <>
          <rect x="5.5" y="5.5" width="7" height="8" rx="1.5" />
          <path d="M10.5 5.5v-1a1.5 1.5 0 0 0-1.5-1.5H4.5A1.5 1.5 0 0 0 3 4.5v6A1.5 1.5 0 0 0 4.5 12h1" />
        </>
      )}
    </svg>
  )
}

function CopyButton({ code }: { code: string }): ReactElement {
  const t = useMessages(ai, common)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copied])

  const copy = async (): Promise<void> => {
    // A refused write changes nothing on screen; the block stays selectable.
    if (await writeClipboard(code)) setCopied(true)
  }

  return (
    <div className="absolute top-1.5 right-1.5 transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within/code:opacity-100 pointer-fine:group-hover/code:opacity-100">
      <Button
        variant="ghost"
        size="sm"
        shape="icon"
        aria-label={t('common.copy')}
        data-copied={copied ? '' : undefined}
        onClick={() => void copy()}
      >
        <CopyGlyph copied={copied} />
      </Button>
      <output className="sr-only">{copied ? t('common.copied') : ''}</output>
    </div>
  )
}

function PlainBody({ code, wrap }: { code: string; wrap: boolean }): ReactElement {
  return (
    // focusable in both states, as shiki's own pre is (tabindex 0): a scroll box must be reachable by keyboard
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <pre tabIndex={0} className={wrap ? BODY_WRAP : BODY_SCROLL}>
      <code>{code}</code>
    </pre>
  )
}

/**
 * Suspends until shiki has answered for exactly this source, so the server render waits for the
 * markup and ships it, and the client renders the same markup on hydration (an already settled
 * highlight is read without suspending). A source shiki cannot color settles as the plain block.
 */
function HighlightedBody({
  code,
  lang,
  wrap,
}: {
  code: string
  lang: string
  wrap: boolean
}): ReactElement {
  // always `use`: a render that suspended here must call it again when it resumes
  const html = use(getHighlight(code, lang).promise)
  if (html === null) return <PlainBody code={code} wrap={wrap} />
  return (
    <div
      className={wrap ? HIGHLIGHTED_WRAP : HIGHLIGHTED_SCROLL}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

/**
 * A fenced code block: the source always on screen in a box that scrolls on its own, highlighted
 * with shiki once the block is settled and the language is known, plain otherwise (an unknown
 * language, a streaming tail, a shiki that fails to load). The highlight is part of the render: a
 * server render that waits for boundaries (a streaming render, Astro) ships the colored markup and
 * the client hydrates it as it is; `renderToString` cannot wait, so it ships the plain block and the
 * browser colors it. A block over 50 000 characters stays plain (the cost of coloring it is paid
 * on the server's thread). The copy button is hidden while the block is still streaming. `wrap` breaks a long
 * line at the box's edge instead of scrolling it sideways; the room for the copy button stays either way. The dark
 * palette follows `[data-theme='dark']`.
 * A Vite app that shows a few languages ships only those grammars with `basalt({ codeLanguages })`.
 * The highlighter is wasm, loaded with the first block; a CSP without `wasm-unsafe-eval` gets the
 * slower JavaScript engine.
 *
 * @useWhen a fenced or standalone block of source or terminal output is shown, highlighted, with a copy button
 * @neverWhen the text is inline (use <code> in prose) or is a diagram (use a mermaid fence)
 * @instead Prose, SiteCodeBlock
 *
 * @example
 * <CodeBlock lang="ts" code={source} />
 * <CodeBlock lang="bash" code={partial} settled={false} />
 * <CodeBlock lang="text" code={log} wrap />
 */
export function CodeBlock({
  lang,
  code,
  settled = true,
  wrap = false,
}: CodeBlockProps): ReactElement {
  // The plain block is the fallback while shiki loads, and the whole story while streaming.
  const plain = <PlainBody code={code} wrap={wrap} />

  return (
    <div
      data-slot="code-block"
      data-lang={lang}
      className="group/code relative rounded-inset bg-inset inset-ring-1 inset-ring-border in-[.basalt-prose]:mt-(--basalt-rhythm-2)"
    >
      {lang === undefined || !settled || !canHighlight(lang, code) ? (
        plain
      ) : (
        <Suspense fallback={plain}>
          <HighlightedBody code={code} lang={lang} wrap={wrap} />
        </Suspense>
      )}
      {settled && <CopyButton code={code} />}
    </div>
  )
}
