/**
 * Everything around a bound control: the label, the override cue, the reset and, in a `row` home,
 * `Reset all`. The input is handed in, so what draws it (`ControlView` with every kind,
 * `toggleSlot` with two) decides what a bundle carries.
 */
import { createContext, use } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { useFormat } from '../core/format'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { controls } from '../core/messages/controls'
import { home as homeMessages } from '../core/messages/home'
import { Badge } from '../ui/badge'
import { buttonVariants } from '../ui/button'
import { FitWords } from '../core/fit-words'
import type { ControlPresentation, ControlSize, FilterSpec } from './contract'
import { useCensus } from './control-census'
import { describeValue } from './option-text'
import type { RendererProps } from './renderers'

/** Supplied by `ControlHome`; read by every slot and view. */
export const ControlPresentationContext = createContext<ControlPresentation>('pill')

export const SIZE: Record<ControlPresentation, ControlSize> = {
  pill: 'md',
  row: 'md',
  inline: 'sm',
}
const WIDTH: Record<ControlPresentation, string> = {
  pill: 'w-44 max-w-full',
  row: 'w-full',
  inline: 'w-32 max-w-full',
}
/** The same widths as a floor, for a field that grows to hold its placeholder. */
const FLOOR: Record<ControlPresentation, string> = {
  pill: 'min-w-[min(11rem,100%)]',
  row: 'w-full',
  inline: 'min-w-[min(8rem,100%)]',
}
/** The text and select kinds; a number field's steppers take room this does not count. */
const PLACEHOLDER_KINDS: ReadonlySet<string> = new Set(['string', 'enum', 'multi'])
/** A segmented group sizes to its labels; only a `row` stretches it to the column. */
const SEGMENTED_WIDTH: Record<ControlPresentation, string> = {
  ...WIDTH,
  pill: 'max-w-full',
  inline: 'max-w-full',
}

function ResetIcon(): ReactElement {
  return (
    <svg viewBox="0 0 16 16" className="size-3" fill="none" aria-hidden="true">
      <path
        d="M3 8a5 5 0 1 0 1.6-3.7M3 3v3h3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export type ControlFrameProps = {
  // oxlint-disable-next-line typescript/no-explicit-any -- the concept's `FilterSpec<any>`: a list of specs of different `T` is mapped to views
  spec: FilterSpec<any>
  /** Layout only. */
  className?: string | undefined
  input(props: RendererProps<unknown>): ReactNode
}

export function ControlFrame({ spec, className, input: draw }: ControlFrameProps): ReactElement {
  const presentation = use(ControlPresentationContext)
  const t = useMessages(controls, common)
  const [value, set] = spec.handle.useValue()
  // oxlint-disable-next-line react/rules-of-hooks -- a handle's hooks are fixed for its lifetime; one spec per mount
  const { source, inherited } = spec.handle.useSource()
  const overrides = source === 'override'
  const format = useFormat()
  const title = t('common.overridesGlobal', describeValue(spec, inherited, format))
  const row = presentation === 'row'

  // A row already takes the column; anywhere else a written placeholder sets the field's width.
  const words =
    !row &&
    PLACEHOLDER_KINDS.has(spec.handle.kind) &&
    spec.as !== 'segmented' &&
    spec.as !== 'slider' &&
    spec.as !== 'date-stepper'
      ? spec.placeholder
      : undefined

  const drawn = draw({
    spec,
    value,
    onChange: set,
    onClear: () => {
      spec.handle.clear()
    },
    size: SIZE[presentation],
    className:
      words === undefined
        ? (spec.as === 'segmented' ? SEGMENTED_WIDTH : WIDTH)[presentation]
        : 'w-full',
  })
  const input =
    words === undefined ? (
      drawn
    ) : (
      <div className={cn('flex max-w-full flex-col', FLOOR[presentation])}>
        <FitWords words={words} size={SIZE[presentation]} pad="ps-4 pe-10">
          {drawn}
        </FitWords>
      </div>
    )

  const badge = overrides && (
    <span data-slot="override-badge" title={title} className="inline-flex shrink-0">
      <Badge>{t('common.local')}</Badge>
    </span>
  )

  const reset = (label: string, visible: boolean): ReactElement => (
    <button
      type="button"
      data-slot="override-reset"
      className={buttonVariants({
        variant: 'ghost',
        size: visible ? 'sm' : 'md',
        shape: visible ? 'default' : 'icon',
      })}
      {...(!visible && { 'aria-label': label })}
      onClick={() => {
        spec.handle.clear()
      }}
    >
      {visible ? label : <ResetIcon />}
    </button>
  )

  if (row) {
    return (
      <div
        data-slot="control-view"
        data-source={source}
        data-presentation={presentation}
        className={cn('flex min-w-0 flex-col gap-1.5', className)}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-foreground">{spec.label}</span>
          {badge}
        </div>
        {input}
        {overrides && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <p data-slot="override-note" className="min-w-0 text-xs text-muted-foreground">
              {title}
            </p>
            {reset(t('common.useGlobal'), true)}
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      data-slot="control-view"
      data-source={source}
      data-presentation={presentation}
      className={cn('flex min-w-0 max-w-full flex-wrap items-center gap-1.5', className)}
    >
      <span className="shrink-0 text-xs text-muted-foreground">{spec.label}</span>
      {input}
      {badge}
      {overrides && reset(t('common.resetToGlobal', spec.label), false)}
    </div>
  )
}

/** `Reset all` for a `row` home with several specs; nothing while every value is its default. */
// oxlint-disable-next-line typescript/no-explicit-any -- the concept's `FilterSpec<any>[]`: handles of different `T` share one list
export function ResetAll({ specs }: { specs: readonly FilterSpec<any>[] }): ReactElement | null {
  const t = useMessages(homeMessages, common)
  const { count, reset } = useCensus(specs)
  if (count === 0) return null
  return (
    <button
      type="button"
      data-slot="filter-reset"
      className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'self-start')}
      onClick={reset}
    >
      {t('common.resetAll')}
    </button>
  )
}
