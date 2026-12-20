/**
 * The tool step of `ReasoningTrace` that opens: a header over the call's arguments and its result,
 * each a capped block with a copy button, led by the error and a Retry button when the call failed.
 * Tool input, output and errors are model-adjacent data: they print as plain text, never markup.
 *
 * The cap, the copy button and the block layout are taken from `components/tool-call-card.tsx` of
 * affectUI (github.com/flohoeller/affectui), under its license:
 *
 * MIT License
 *
 * Copyright (c) 2026 Florian Höller (adfects)
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactElement, ReactNode, RefObject } from 'react'
import { cn } from '../core/cn'
import { ai } from '../core/messages/ai'
import { useMessages } from '../core/messages/use-messages'
import { Button } from '../ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../ui/collapsible'
import { CopyButton } from '../ui/copy-button'
import { Status } from '../ui/status'
import type { ToolView } from './contract'
import { ChevronGlyph } from './glyphs'

/** The height a block is cut at until "Show all". */
const CAP_PX = 220

/** JSON indented, a string holding a JSON object or array parsed first; other text stays as sent. */
function printed(value: unknown): string {
  if (typeof value === 'string') {
    try {
      const data: unknown = JSON.parse(value)
      return typeof data === 'object' && data !== null ? JSON.stringify(data, null, 2) : value
    } catch {
      return value
    }
  }
  try {
    return JSON.stringify(value, null, 2) ?? String(value)
  } catch {
    // A cycle or a bigint: a view never throws over wire data.
    return String(value)
  }
}

/** An input of `{}` is a call with nothing to show. */
function hasArguments({ args }: ToolView): boolean {
  if (args === undefined) return false
  return typeof args !== 'object' || args === null || Object.keys(args).length > 0
}

/** True for a view `ToolStep` has a block for; any other stays a plain row. */
export function hasDetail(view: ToolView): boolean {
  return view.state === 'error' || hasArguments(view) || view.result !== undefined
}

/** Wire text cut at the cap until "Show all". */
function Capped({ text, children }: { text: string; children?: ReactNode }): ReactElement {
  const t = useMessages(ai)
  const body: RefObject<HTMLPreElement | null> = useRef<HTMLPreElement>(null)
  const [all, setAll] = useState(false)
  const [overflows, setOverflows] = useState(false)
  useEffect(() => {
    const node = body.current
    if (node === null || text.length === 0) return
    const measure = (): void => setOverflows(node.scrollHeight > CAP_PX)
    measure()
    // A block first laid out as its panel opens, or rewrapped by a narrower box.
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [text])
  const cut = overflows && !all
  return (
    <>
      <pre
        ref={body}
        tabIndex={-1}
        style={all ? undefined : { maxHeight: CAP_PX }}
        className={cn(
          'm-0 overflow-hidden rounded-ctrl font-mono whitespace-pre-wrap wrap-anywhere focus-ring',
          cut && '[mask-image:linear-gradient(to_bottom,black_calc(100%-3rem),transparent)]',
        )}
      >
        {children ?? text}
      </pre>
      {cut && (
        <Button
          variant="link"
          size="sm"
          onClick={() => {
            setAll(true)
            // The button leaves with the cap; focus moves to what it uncovered.
            body.current?.focus()
          }}
        >
          {t('ai.toolShowAll')}
        </Button>
      )}
    </>
  )
}

/** One named block: the printed value, or the line that says it is still coming. */
function Block({ label, text }: { label: string; text: string | undefined }): ReactElement {
  const t = useMessages(ai)
  const labelId = useId()
  return (
    <figure aria-labelledby={labelId} className="m-0 flex flex-col items-start gap-1">
      <div className="flex w-full items-center justify-between gap-2">
        <figcaption id={labelId} className="text-sm font-medium text-muted-foreground">
          {label}
        </figcaption>
        {text !== undefined && <CopyButton value={text} label={label} size="sm" />}
      </div>
      <div className="w-full rounded-ctrl bg-inset px-3 py-1.5 text-sm leading-6 text-muted-foreground">
        {text === undefined ? <p className="m-0">{t('ai.toolWaiting')}</p> : <Capped text={text} />}
      </div>
    </figure>
  )
}

/** What leads a failed step: the whole error, or the tool's name when it sent none, and the way out. */
function Failure({
  view,
  onRetry,
}: {
  view: ToolView
  onRetry: ((view: ToolView) => void) | undefined
}): ReactElement {
  const t = useMessages(ai)
  const message = typeof view.error === 'string' && view.error !== '' ? view.error : view.name
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="w-full rounded-ctrl bg-inset px-3 py-1.5 text-sm leading-6">
        <Capped text={message}>
          <Status tone="bad">{message}</Status>
        </Capped>
      </div>
      {onRetry !== undefined && (
        <Button size="sm" onClick={() => onRetry(view)}>
          {t('ai.toolRetry')}
        </Button>
      )}
    </div>
  )
}

/** The header button and the panel it opens; the caller draws the row and the header's words. */
export function ToolStep({
  view,
  header,
  open,
  onOpenChange,
  onRetry,
}: {
  view: ToolView
  header: ReactNode
  /** Undefined until first opened, so a step nobody opened formats nothing. */
  open: boolean | undefined
  onOpenChange: (open: boolean) => void
  onRetry: ((view: ToolView) => void) | undefined
}): ReactElement {
  const t = useMessages(ai)
  const bodyId = useId()
  const waiting =
    view.result === undefined && (view.state === 'pending' || view.state === 'running')
  return (
    <Collapsible open={open === true} onOpenChange={onOpenChange} className="min-w-0 flex-1">
      <CollapsibleTrigger
        aria-controls={bodyId}
        className="flex max-w-full flex-wrap items-center gap-2 text-start"
      >
        {header}
        <ChevronGlyph open={open === true} />
      </CollapsibleTrigger>
      <CollapsibleContent id={bodyId} keepMounted inert={open !== true}>
        {open !== undefined && (
          <div className="flex flex-col gap-2 py-1.5">
            {view.state === 'error' && <Failure view={view} onRetry={onRetry} />}
            {hasArguments(view) && (
              <Block label={t('ai.toolArguments')} text={printed(view.args)} />
            )}
            {(view.result !== undefined || waiting) && (
              <Block
                label={t('ai.toolResult')}
                text={view.result === undefined ? undefined : printed(view.result)}
              />
            )}
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
