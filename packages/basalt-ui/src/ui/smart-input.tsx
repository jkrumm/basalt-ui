import { Popover as BasePopover } from '@base-ui/react/popover'
import { Input as UiInput } from '@ui-sdk/react/input'
import { cva } from 'class-variance-authority'
import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactElement, Ref } from 'react'
import { cn } from '../core/cn'
import { ControlScopeProvider } from '../core/control-scope'
import { optionRowVariants } from '../core/list/option-row'
import { POPUP_POSITIONER, POPUP_POSITIONER_CLASS } from '../core/popup-position'
import type { IconComponent } from '../core/ports'

/**
 * The `SmartInput` cva table: the field box the input and its painted layer share. It looks like an
 * `Input` and outlines on focus anywhere inside.
 *
 * @example
 * smartInputVariants() // class string for a hand-built field box
 */
export const smartInputVariants = cva(
  'flex h-ctl w-full min-w-0 cursor-text items-center rounded-ctrl border border-input bg-field text-sm text-foreground transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand',
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const smartInputParts = { 'smart-input': 'smart-input' } as const

/** The tint of a recognised span: a brand or status tint, or the neutral fill. */
export type SmartInputTone = 'brand' | 'good' | 'warn' | 'bad' | 'muted'

const TONE: Readonly<Record<SmartInputTone, string>> = {
  brand: 'bg-brand/15',
  good: 'bg-good-tint',
  warn: 'bg-warn-tint',
  bad: 'bg-bad-tint',
  muted: 'bg-accent',
}

/** One recognised span of the value, as the app parsed it: `end` is exclusive. */
export type SmartInputToken = {
  start: number
  end: number
  tone: SmartInputTone
  /** What the span means, read to a screen reader (`List: inbox`). */
  label?: string
}

/** One completion a trigger offers. */
export type SmartInputOption = {
  id: string
  label: string
  icon?: IconComponent
  /** A muted word at the row's end (a count, a key). */
  hint?: string
}

/** The trigger word: from the trigger character to the end of the word, `end` exclusive. */
export type SmartInputRange = { start: number; end: number }

/** A character that opens a list of completions when it starts a word. */
export type SmartInputTrigger = {
  char: string
  /** The options for the text typed after `char` up to the caret; the app filters and ranks. */
  options: (query: string) => readonly SmartInputOption[]
  /** Returns the whole new value with the picked option in place of `range`. */
  onPick: (option: SmartInputOption, range: SmartInputRange) => string
}

export type SmartInputProps = {
  value: string
  onValueChange: (value: string) => void
  /** The spans to tint. The app parses the value; the part only paints. Overlapping spans after the first are dropped. */
  tokens?: readonly SmartInputToken[]
  triggers?: readonly SmartInputTrigger[]
  /** A muted text at the field's end, such as the parsed date. */
  trailing?: string
  /** Enter, when no list is open and no IME composition runs. */
  onSubmit?: (value: string) => void
  /** Shift+Enter, under the same conditions. */
  onSubmitAlt?: (value: string) => void
  placeholder?: string
  'aria-label': string
  /** Layout only (`w-full`, `max-w-md`). */
  className?: string
  /** The input element, for the app to focus or read it (`ref.current?.focus()`). */
  ref?: Ref<HTMLInputElement>
}

type Active = { trigger: SmartInputTrigger; range: SmartInputRange; query: string }

const SPACE = /\s/

/** The trigger word the caret is in, if its first character is a trigger character. */
function activeTrigger(
  value: string,
  caret: number | null,
  triggers: readonly SmartInputTrigger[],
): Active | null {
  if (caret === null || triggers.length === 0) return null
  let start = caret
  while (start > 0 && !SPACE.test(value[start - 1]!)) start -= 1
  const trigger = triggers.find((t) => t.char !== '' && value.startsWith(t.char, start))
  if (trigger === undefined || caret < start + trigger.char.length) return null
  let end = caret
  while (end < value.length && !SPACE.test(value[end]!)) end += 1
  return { trigger, range: { start, end }, query: value.slice(start + trigger.char.length, caret) }
}

type Segment = { start: number; text: string; tone?: SmartInputTone }

/** The value cut into plain runs and tinted spans, in order, each span inside the value. */
function segments(value: string, tokens: readonly SmartInputToken[]): Segment[] {
  const out: Segment[] = []
  let at = 0
  for (const token of tokens.toSorted((a, b) => a.start - b.start)) {
    const start = Math.max(token.start, at)
    const end = Math.min(token.end, value.length)
    if (token.start < at || end <= start) continue
    if (start > at) out.push({ start: at, text: value.slice(at, start) })
    out.push({ start, text: value.slice(start, end), tone: token.tone })
    at = end
  }
  if (at < value.length) out.push({ start: at, text: value.slice(at) })
  return out
}

/**
 * One line of text that tints the words the app recognised and completes after a trigger
 * character. The app parses the value into `tokens` and the part paints them as tinted spans
 * behind the text, in a layer that follows the input's scroll; the caret and the selection stay
 * the browser's own. A trigger character (`#`, `@`, `!`) at the start of a word opens a list
 * under that word: ArrowUp and ArrowDown move, Tab or Enter pick, Escape closes only the list,
 * typing filters. Enter submits when no list is open and no IME composition runs; Shift+Enter is
 * `onSubmitAlt`. Controlled only.
 *
 * @useWhen one line the app parses as it is typed (a quick add with a list, a priority and a date) and the recognised words should read differently inside the field
 * @neverWhen the values are separate entries (use TagInput), one value from a known list (use Combobox) or free text with nothing to recognise (use Input)
 * @instead TagInput, Combobox, Input
 * @example
 * <SmartInput aria-label="Add a task" value={text} onValueChange={setText}
 *   tokens={parse(text).tokens} trailing={parse(text).due}
 *   triggers={[{ char: '#', options: (q) => lists(q), onPick: (o, r) => replace(text, r, `#${o.label} `) }]}
 *   onSubmit={add} />
 */
export function SmartInput({
  value,
  onValueChange,
  tokens = [],
  triggers = [],
  trailing,
  onSubmit,
  onSubmitAlt,
  placeholder,
  'aria-label': ariaLabel,
  className,
  ref,
}: SmartInputProps): ReactElement {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  // The part keeps its own handle on the input and hands the same element to the app's ref.
  const setInput = useCallback(
    (el: HTMLInputElement | null): void => {
      input.current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [ref],
  )
  const track = useRef<HTMLSpanElement>(null)
  const anchor = useRef<HTMLSpanElement>(null)
  const pendingCaret = useRef<number | null>(null)
  const [caret, setCaret] = useState<number | null>(null)
  const [focused, setFocused] = useState(false)
  // The trigger word whose list was closed (Escape, a pick, an outside press), as typed then. It
  // stays closed while the reader types on or deletes back along it; another word opens it again.
  const [dismissed, setDismissed] = useState<{ start: number; word: string } | null>(null)
  const [highlight, setHighlight] = useState({ key: '', index: 0 })

  const active = activeTrigger(value, caret, triggers)
  const options = active === null ? [] : active.trigger.options(active.query)
  const typedWord =
    active === null
      ? ''
      : value.slice(
          active.range.start,
          active.range.start + active.trigger.char.length + active.query.length,
        )
  const closed =
    dismissed !== null &&
    active !== null &&
    dismissed.start === active.range.start &&
    (typedWord.startsWith(dismissed.word) || dismissed.word.startsWith(typedWord))
  const open = focused && active !== null && options.length > 0 && !closed
  const listKey = active === null ? '' : `${active.range.start}:${active.query}`
  const index = highlight.key === listKey ? Math.min(highlight.index, options.length - 1) : 0
  const listId = `${id}-list`
  const labels = tokens.flatMap((t) => (t.label === undefined ? [] : [t.label]))

  /** The painted layer follows the input's own horizontal scroll. */
  const sync = (): void => {
    if (track.current === null || input.current === null) return
    track.current.style.transform = `translateX(${-input.current.scrollLeft}px)`
  }
  const readCaret = (): void => {
    setCaret(input.current?.selectionStart ?? null)
    sync()
  }
  useLayoutEffect(() => {
    const el = input.current
    if (el !== null && pendingCaret.current !== null && el.value === value) {
      el.setSelectionRange(pendingCaret.current, pendingCaret.current)
      pendingCaret.current = null
    }
    sync()
  })

  const pick = (at: number): void => {
    const option = options[at]
    if (active === null || option === undefined) return
    const next = active.trigger.onPick(option, active.range)
    const nextCaret = active.range.end + next.length - value.length
    pendingCaret.current = nextCaret
    setCaret(nextCaret)
    setDismissed({ start: active.range.start, word: next.slice(active.range.start, nextCaret) })
    onValueChange(next)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (open && active !== null) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const step = event.key === 'ArrowDown' ? 1 : -1
        setHighlight({ key: listKey, index: (index + step + options.length) % options.length })
        return
      }
      if (event.key === 'Enter' || (event.key === 'Tab' && !event.shiftKey)) {
        event.preventDefault()
        pick(index)
        return
      }
      if (event.key === 'Escape') {
        // Only the list closes: a dialog around the field stays open.
        event.preventDefault()
        event.stopPropagation()
        setDismissed({ start: active.range.start, word: typedWord })
      }
      return
    }
    if (event.key !== 'Enter') return
    const submit = event.shiftKey ? onSubmitAlt : onSubmit
    if (submit === undefined) return
    event.preventDefault()
    submit(value)
  }

  const optionId = (at: number): string => `${id}-option-${at}`
  const hasTriggers = triggers.length > 0

  return (
    <div data-slot="smart-input" className={cn(smartInputVariants(), className)}>
      <div className="relative min-w-0 flex-1 self-stretch">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center overflow-hidden px-3 whitespace-pre text-transparent"
        >
          <span ref={track} data-smart-input-track="" className="grid">
            <span className="[grid-area:1/1]">
              {segments(value, tokens).map((s) =>
                s.tone === undefined ? (
                  s.text
                ) : (
                  <span
                    key={s.start}
                    data-tone={s.tone}
                    className={cn('-mx-0.5 rounded-chip px-0.5 py-0.5', TONE[s.tone])}
                  >
                    {s.text}
                  </span>
                ),
              )}
            </span>
            {active !== null && (
              <span className="[grid-area:1/1]">
                {value.slice(0, active.range.start)}
                <span ref={anchor}>{value.slice(active.range.start, active.range.end)}</span>
              </span>
            )}
          </span>
        </div>
        <UiInput
          ref={setInput}
          value={value}
          placeholder={placeholder}
          aria-label={ariaLabel}
          autoComplete="off"
          spellCheck={false}
          {...(labels.length > 0 && { 'aria-describedby': `${id}-tokens` })}
          {...(hasTriggers && {
            role: 'combobox',
            'aria-autocomplete': 'list' as const,
            'aria-expanded': open,
            ...(open && { 'aria-controls': listId, 'aria-activedescendant': optionId(index) }),
          })}
          onChange={(event) => {
            const text = event.currentTarget.value
            const at = event.currentTarget.selectionStart
            const typed = activeTrigger(text, at, triggers)
            // A trigger character typed anew opens its list again.
            if (typed !== null && at === typed.range.start + typed.trigger.char.length) {
              setDismissed(null)
            }
            setCaret(at)
            onValueChange(text)
          }}
          onKeyDown={onKeyDown}
          onSelect={readCaret}
          onScroll={sync}
          onFocus={() => {
            setFocused(true)
            readCaret()
          }}
          onBlur={() => setFocused(false)}
          className="relative h-full w-full min-w-0 bg-transparent px-3 text-foreground outline-none placeholder:text-faint"
        />
      </div>
      {trailing !== undefined && trailing !== '' && (
        <span className="shrink-0 pe-3 text-muted-foreground">{trailing}</span>
      )}
      {labels.length > 0 && (
        <span id={`${id}-tokens`} className="sr-only">
          {labels.join(', ')}
        </span>
      )}
      <BasePopover.Root
        open={open}
        onOpenChange={(next) => {
          if (!next && active !== null) setDismissed({ start: active.range.start, word: typedWord })
        }}
      >
        <ControlScopeProvider value={null}>
          <BasePopover.Portal>
            <BasePopover.Positioner
              {...POPUP_POSITIONER}
              anchor={anchor}
              side="bottom"
              align="start"
              sideOffset={4}
              className={POPUP_POSITIONER_CLASS}
            >
              <BasePopover.Popup
                initialFocus={false}
                finalFocus={false}
                id={listId}
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the popup of an input combobox, which a select or datalist cannot be
                role="listbox"
                aria-label={ariaLabel}
                className="max-h-(--available-height) max-w-(--available-width) min-w-48 overflow-x-hidden overflow-y-auto rounded-ctrl border border-border bg-popover p-1 text-sm shadow-overlay outline-none"
              >
                {options.map((option, at) => {
                  const Icon = option.icon
                  return (
                    // The input keeps focus; a row is picked with a press, never focused.
                    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- the input's keys drive the list (aria-activedescendant)
                    <div
                      key={option.id}
                      id={optionId(at)}
                      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an activedescendant option, which a native option cannot be
                      role="option"
                      tabIndex={-1}
                      aria-selected={at === index}
                      {...(at === index && { 'data-highlighted': '' })}
                      className={optionRowVariants({ size: 'md' })}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseMove={() => {
                        if (at !== index) setHighlight({ key: listKey, index: at })
                      }}
                      onClick={() => pick(at)}
                    >
                      {Icon !== undefined && (
                        <Icon
                          className="size-icon shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                      <span className="min-w-0 flex-1 truncate">{option.label}</span>
                      {option.hint !== undefined && (
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {option.hint}
                        </span>
                      )}
                    </div>
                  )
                })}
              </BasePopover.Popup>
            </BasePopover.Positioner>
          </BasePopover.Portal>
        </ControlScopeProvider>
      </BasePopover.Root>
    </div>
  )
}
