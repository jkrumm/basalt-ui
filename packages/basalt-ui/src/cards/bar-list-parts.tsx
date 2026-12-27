import { useState } from 'react'
import type { FocusEvent, KeyboardEvent, PointerEvent, ReactElement } from 'react'
import { cn } from '../core/cn'
import { stepRow } from './list-focus'

/**
 * The part of one stacked row whose sentence shows: by the row's and the part's identity, never a
 * place, so a sort keeps it. `keys` is true when the keyboard stepped there, which is when the list
 * says it.
 */
export type PartAt = { row: string; part: string; keys: boolean }

export type PartFocus = {
  at: PartAt | null
  /** A pointer on a part. */
  point: (row: string, part: string) => void
  clear: () => void
  /**
   * Left and Right step a row's parts (`parts` are those with a sentence, in drawn order), Escape
   * drops the one shown. True when the key was the row's parts', so the caller leaves it alone.
   */
  key: (event: KeyboardEvent, row: string, parts: readonly string[]) => boolean
  /** A row's own handlers: a mouse or a focus leaving it drops the sentence. */
  leave: {
    onPointerLeave: (event: PointerEvent) => void
    onBlurCapture: (event: FocusEvent) => void
  }
}

export function usePartFocus(): PartFocus {
  const [at, setAt] = useState<PartAt | null>(null)
  const clear = (): void => setAt(null)
  return {
    at,
    point: (row, part) => setAt({ row, part, keys: false }),
    clear,
    key: (event, row, parts) => {
      if (parts.length === 0) return false
      const from = at?.row === row ? parts.indexOf(at.part) : -1
      const escape = event.key === 'Escape' && from >= 0
      if (!escape && event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return false
      // The parts step by the rows' own rule.
      const to = stepRow(event.key, from < 0 ? null : from, parts.length)
      setAt(typeof to === 'number' ? { row, part: parts[to] as string, keys: true } : null)
      event.preventDefault()
      // The list around the row steps rows on the same keys.
      event.stopPropagation()
      return true
    },
    leave: {
      onPointerLeave: (event) => {
        if (event.pointerType !== 'touch') clear()
      },
      onBlurCapture: (event) => {
        const to = event.relatedTarget
        if (!(to instanceof Node && event.currentTarget.contains(to))) clear()
      },
    },
  }
}

/**
 * The line under a stacked track that carries the shown part's sentence. Every sentence lies in one
 * grid cell, so the line is as tall as the longest at this width and stepping moves nothing.
 */
export function PartLine({
  sentences,
  shown,
}: {
  sentences: readonly { key: string; text: string }[]
  shown: string | undefined
}): ReactElement {
  return (
    <span data-slot="bar-list-part-detail" aria-hidden="true" className="grid min-h-4 text-xs">
      {sentences.map((s) => (
        <span
          key={s.key}
          {...(s.key === shown && { 'data-shown': '' })}
          className={cn(
            'line-clamp-2 wrap-break-word text-muted-foreground [grid-area:1/1]',
            s.key !== shown && 'invisible',
          )}
        >
          {s.text}
        </span>
      ))}
    </span>
  )
}
