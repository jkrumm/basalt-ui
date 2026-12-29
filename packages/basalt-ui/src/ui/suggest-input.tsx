import { cva } from 'class-variance-authority'
import { useId, useState } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'
import { cn } from '../core/cn'
import type { IconComponent } from '../core/ports'
import { Input } from './input'
import type { InputProps } from './input'

/**
 * The `SuggestInput` cva table: the box the field fills and the list hangs under. A width class
 * sizes the box; height belongs to the field.
 *
 * @example
 * suggestInputVariants() // class string for a hand-built wrapper
 */
export const suggestInputVariants = cva('relative block w-full min-w-0')

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const suggestInputParts = ['suggest-input'] as const

/** One row of the list. `value` is the text the field takes, and the row's identity. */
export type Suggestion = {
  value: string
  /** What the row says, when it says more than the value. */
  label?: string
  /** A short second word at the row's end: a kind, a host, a shortcut. */
  hint?: string
  icon?: IconComponent
}

export type SuggestInputProps<S extends Suggestion = Suggestion> = Omit<
  InputProps,
  'value' | 'defaultValue' | 'onValueChange' | 'onSelect' | 'onSubmit' | 'aria-label' | 'end'
> & {
  /** Names the field. */
  'aria-label': string
  /** The typed text. */
  value: string
  onValueChange: (text: string) => void
  /** The rows for the typed text, already filtered and ordered by the caller. Empty hides the list. */
  suggestions: readonly S[]
  /** A row was chosen by click or Enter. Its `value` has already gone to `onValueChange`. */
  onPick?: (suggestion: S) => void
  /** Enter with no row highlighted: the typed text itself. */
  onSubmit?: (text: string) => void
  /** Highlight the first row, so Enter takes it. */
  autoHighlight?: boolean
}

/**
 * A search field with suggestions, small enough for a first load: an input and a list under it, with
 * no popup engine. The list is as wide as the field and always opens downwards, inside the field's
 * own stacking and scrolling context.
 *
 * @useWhen a search or launcher field suggests rows the app filters itself and free text is a valid answer
 * @neverWhen the field sits in a scrolling or clipping box, or the list needs groups, a loader, windowing or flipping (use Autocomplete)
 * @instead Combobox, Input
 *
 * @example
 * <SuggestInput aria-label="Search" value={q} onValueChange={setQ} suggestions={matches} onPick={open} onSubmit={webSearch} />
 */
export function SuggestInput<S extends Suggestion = Suggestion>({
  value,
  onValueChange,
  suggestions,
  onPick,
  onSubmit,
  autoHighlight = false,
  className,
  onKeyDown,
  onFocus,
  onBlur,
  ...props
}: SuggestInputProps<S>): ReactElement {
  const listId = useId()
  const [wanted, setWanted] = useState(false)
  // By value, not index: rows that change under a highlight never move it onto another row.
  const [highlighted, setHighlighted] = useState<string>()
  const open = wanted && suggestions.length > 0 && !props.disabled && !props.readOnly
  const found = suggestions.findIndex((row) => row.value === highlighted)
  const active = open ? (found === -1 && autoHighlight ? 0 : found) : -1

  const close = (): void => {
    setWanted(false)
    setHighlighted(undefined)
  }
  const pick = (row: S): void => {
    close()
    onValueChange(row.value)
    onPick?.(row)
  }
  const move = (step: 1 | -1): void => {
    const count = suggestions.length
    // Without a forced first row, one step past either end is the typed text again.
    const slots = autoHighlight ? count : count + 1
    const from = autoHighlight ? active : active + 1
    const to = (from + step + slots) % slots
    setHighlighted(suggestions[autoHighlight ? to : to - 1]?.value)
  }

  // A text field that owns a listbox is the ARIA 1.2 combobox; no native element is one.
  const combobox = {
    role: 'combobox',
    'aria-autocomplete': 'list',
    'aria-expanded': open,
    'aria-controls': open ? listId : undefined,
    'aria-activedescendant': active === -1 ? undefined : `${listId}-${active}`,
  } as const

  const keyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    onKeyDown?.(event as never)
    // An input method's Enter and arrows belong to the composition.
    // Safari ends the composition before its confirming Enter, so the key code is checked too.
    if (event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (suggestions.length === 0) return
      event.preventDefault()
      if (open) move(event.key === 'ArrowDown' ? 1 : -1)
      else setWanted(true)
    } else if (event.key === 'Enter') {
      const row = suggestions[active]
      if (row === undefined && onSubmit === undefined) return
      event.preventDefault()
      if (row !== undefined) return pick(row)
      close()
      onSubmit?.(value)
    } else if (event.key === 'Escape' && open) {
      // The first Escape closes the list only; a Sheet around the field stays.
      event.preventDefault()
      event.stopPropagation()
      close()
    }
  }

  return (
    <div data-slot="suggest-input" className={cn(suggestInputVariants(), className)}>
      {/* oxlint-disable-next-line basalt/control-home -- the part's own field, placed by its caller; no basalt-ui gap */}
      <Input
        autoComplete="off"
        {...props}
        {...combobox}
        value={value}
        onValueChange={(text) => {
          setWanted(true)
          setHighlighted(undefined)
          onValueChange(text)
        }}
        onKeyDown={keyDown}
        onFocus={(event) => {
          setWanted(true)
          onFocus?.(event)
        }}
        onBlur={(event) => {
          close()
          onBlur?.(event)
        }}
      />
      {open && (
        <div
          id={listId}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a styled listbox, a datalist takes no rows
          role="listbox"
          aria-label={props['aria-label']}
          className="absolute inset-x-0 top-full z-overlay mt-1 max-h-80 overflow-y-auto rounded-ctrl border border-border bg-popover p-1 shadow-overlay"
          // A press keeps the focus in the field, or the blur would close the list before the click.
          onPointerDown={(event) => event.preventDefault()}
        >
          {suggestions.map((row, index) => (
            // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- the field holds focus and owns the keys
            <div
              key={row.value}
              id={`${listId}-${index}`}
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an option row with an icon and a hint
              role="option"
              tabIndex={-1}
              aria-selected={index === active}
              ref={index === active ? scrollToRow : undefined}
              className="flex w-full items-center gap-2 rounded-chip px-2 py-1.5 text-sm select-none aria-selected:bg-accent pointer-coarse:min-h-11"
              onPointerMove={() => setHighlighted(row.value)}
              onClick={() => pick(row)}
            >
              {row.icon !== undefined && (
                <row.icon className="size-icon shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1 truncate">{row.label ?? row.value}</span>
              {row.hint !== undefined && (
                <span className="shrink-0 text-xs text-muted-foreground">{row.hint}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function scrollToRow(row: HTMLDivElement | null): void {
  row?.scrollIntoView?.({ block: 'nearest' })
}
