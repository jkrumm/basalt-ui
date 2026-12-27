/**
 * The data-driven `FilterSet`: one row of pills, a measured `+N` fold, and below the `@regular`
 * container a `Filters (n)` button that opens a sheet of row forms.
 *
 * - A pill always names its filter beside the value (`Region: All` at rest, `Region: Europe` once set):
 *   its width follows the value, never a name that comes and goes. Active is the value's weight and the dot.
 * - It opens as a `row` form in a popover. A folded pill is that same row form inside the `+N`
 *   panel, never a pill inside a pill (a nested portal would read as an outside click).
 * - The swap between row and button is a container query, not a JS viewport: both are in the server
 *   markup, so hydration has nothing to reconcile.
 * - The count and `Reset all` come from the handles (`useCensus`), not from what is mounted.
 */
import { use, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { useLocale } from '../core/use-locale'
import { useFormat } from '../core/format'
import type { Format } from '../core/format'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { SlotHomeContext } from '../core/slot-home'
import { filters } from '../core/messages/filters'
import type { Translate } from '../core/messages/use-messages'
import { Button, buttonVariants } from '../ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { Sheet, SheetContent, SheetTrigger } from '../ui/sheet'
import type { ControlPresentation } from './contract'
import { FoldedControls } from './control-home'
import { ControlPresentationContext } from './control-frame'
import { ControlView } from './control-view'
import { isActive, isUnrestricted, useCensus, withCurrentValue } from './control-census'
import type { AnySpec } from './control-census'
import { useFold } from './filter-set-fold'
import { FilterMenu, MENU_FROM } from './filter-set-menu'
import type { Match } from './filter-set-menu'
import { describeValue } from './option-text'
import { isPick } from './renderers'

type T = Translate<typeof filters & typeof common>

const hasValueText = (spec: AnySpec): boolean =>
  typeof spec.as === 'object' && spec.as.valueText !== undefined

/**
 * The text a pill prints for `value`: the value itself, the filter's name when there is none. The
 * caller prefixes the filter's name (`Project: pearl`) unless the text already holds it.
 */
function pillText(spec: AnySpec, value: unknown, t: T, format: Format): string {
  const empty = spec.placeholder ?? spec.label
  if (hasValueText(spec)) {
    // A declared kind writes its own value, a multi's too; nothing narrowed still reads the name.
    if (spec.handle.kind === 'multi' && isUnrestricted(spec, value)) return empty
    return describeValue(spec, value, format) || empty
  }
  switch (spec.handle.kind) {
    case 'boolean':
      return `${spec.label}: ${value === true ? t('filters.on') : t('filters.off')}`
    case 'multi': {
      if (isUnrestricted(spec, value)) return empty
      const held = value as readonly unknown[]
      return held.length === 1
        ? describeValue(spec, held, format)
        : t('common.selectedCount', held.length)
    }
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
        ? describeValue(spec, value, format)
        : empty
    // A string too: an option's label, a stepper's day as the locale writes it, typed text as it is.
    default:
      return describeValue(spec, value, format) || empty
  }
}

function ResetAll({
  count,
  reset,
  className = 'self-start',
}: {
  count: number
  reset(): void
  className?: string
}): ReactElement {
  const t = useMessages(filters, common)
  return (
    <button
      type="button"
      data-slot="filter-reset"
      disabled={count === 0}
      data-disabled={count === 0 ? '' : undefined}
      className={`${buttonVariants({ variant: 'ghost', size: 'sm' })} ${className}`}
      onClick={reset}
    >
      {t('common.resetAll')}
    </button>
  )
}

/** One spec as a `row`: label, input, cue. The catalogue always holds the applied value. */
function RowView({ spec }: { spec: AnySpec }): ReactElement {
  const [value] = spec.handle.useValue()
  return <ControlView spec={withCurrentValue(spec, value, useLocale())} />
}

type Census = { count: number; reset(): void }

/** What a pill's popover closes on: an enum's or a picked string's value, a range's preset; a custom range and the rest never close it. */
function pickKey(spec: AnySpec, value: unknown, format: Format): unknown {
  const kind = spec.handle.kind
  if (kind === 'enum' || (kind === 'string' && typeof spec.as !== 'object' && isPick(spec, format)))
    return value
  if (kind !== 'range') return undefined
  const preset = (value as { preset?: string } | null | undefined)?.preset
  return preset === 'custom' ? undefined : preset
}

function Pill({ spec, size }: { spec: AnySpec; size: 'sm' | 'md' }): ReactElement {
  const t = useMessages(filters, common)
  const [value] = spec.handle.useValue()
  const format = useFormat()
  const text = pillText(spec, value, t, format)
  // A kind's own text is a value even when it holds the label (`Member: Member 4`).
  const named = hasValueText(spec) ? text === spec.label : text.includes(spec.label)
  const name = named ? text : `${spec.label}: ${text}`
  const active = isActive(spec, value)
  // A single-value choice is the whole job of its popover: it closes on the pick. An enum is one choice;
  // a range is one only while it picks a preset, its custom dates take two edits and stay open.
  const [open, setOpen] = useState(false)
  const picked = pickKey(spec, value, format)
  const [pickedAtOpen, setPickedAtOpen] = useState(picked)
  if (open && picked !== undefined && picked !== pickedAtOpen) setOpen(false)
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setPickedAtOpen(picked)
        setOpen(next)
      }}
    >
      <PopoverTrigger
        render={
          <Button
            variant="secondary"
            size={size}
            aria-label={name}
            // A written label with its value, or two written-out dates, stay whole up to this cap.
            className="max-w-80"
          />
        }
      >
        <span className="min-w-0 truncate font-normal">
          {!named && <span className="text-muted-foreground">{spec.label}: </span>}
          <span className={active ? 'font-medium' : undefined}>{text}</span>
        </span>
        {active && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-brand" />}
      </PopoverTrigger>
      <PopoverContent aria-label={spec.label} align="start" className="w-80 max-w-[90vw]">
        <FoldedControls>
          <RowView spec={spec} />
        </FoldedControls>
      </PopoverContent>
    </Popover>
  )
}

function Fold({
  folded,
  census,
  size,
}: {
  folded: readonly AnySpec[]
  census: Census
  size: 'sm' | 'md'
}): ReactElement {
  const t = useMessages(filters, common)
  const numbers = useFormat()
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="secondary"
            size={size}
            data-fold-trigger=""
            className="pointer-coarse:min-w-11"
            aria-label={t('filters.moreFilters', folded.length)}
          />
        }
      >
        +{numbers.number(folded.length)}
      </PopoverTrigger>
      <PopoverContent aria-label={t('filters.showMore')} align="end" className="w-80 max-w-[90vw]">
        <FoldedControls>
          <div data-slot="filter-fold" className="flex flex-col gap-4">
            {folded.map((spec) => (
              <RowView key={spec.handle.key} spec={spec} />
            ))}
            <ResetAll {...census} />
          </div>
        </FoldedControls>
      </PopoverContent>
    </Popover>
  )
}

export function PhoneSheet({
  specs,
  census,
  size,
  className = '@regular:hidden',
}: {
  specs: readonly AnySpec[]
  census: Census
  size: 'sm' | 'md'
  className?: string
}): ReactElement {
  const t = useMessages(filters, common)
  return (
    <div className={className}>
      <Sheet>
        <SheetTrigger render={<Button variant="secondary" size={size} />}>
          <span data-slot="filter-count">{t('common.filtersCount', census.count)}</span>
        </SheetTrigger>
        <SheetContent title={t('common.filters')}>
          <FoldedControls>
            <div data-slot="filter-sheet" className="flex flex-col gap-4">
              {specs.map((spec) => (
                <RowView key={spec.handle.key} spec={spec} />
              ))}
              <ResetAll {...census} />
            </div>
          </FoldedControls>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function PillSet({
  specs,
  census,
  presentation,
}: {
  specs: readonly AnySpec[]
  census: Census
  presentation: ControlPresentation
}): ReactElement {
  const t = useMessages(filters, common)
  const rowRef = useRef<HTMLDivElement | null>(null)
  // In a page bar or a section header the row-or-button swap keys on the page's container, the
  // bar's own room, not on the narrower cell the slot sits in (F2 n14).
  const home = use(SlotHomeContext)
  const visible = useFold(
    rowRef,
    specs.map((s) => s.handle.key),
    // In a page bar or a section header the row is sized by its content, so it claims the width of
    // all its pills, folded ones too: what sits beside it shrinks or wraps before a pill folds, and
    // a folded pill comes back when there is room.
    { claim: home !== undefined },
  )
  const size = presentation === 'inline' ? 'sm' : 'md'
  const inBar = home !== undefined
  const folded = specs.slice(visible)
  return (
    <fieldset
      data-slot="filter-set"
      data-presentation={presentation}
      aria-label={t('common.filters')}
      className="m-0 w-full min-w-0 max-w-full border-0 p-0"
    >
      <div className={cn('w-full min-w-0 max-w-full', !inBar && '@container')}>
        <div className="hidden w-full min-w-0 items-center gap-2 @regular:flex">
          <div
            ref={rowRef}
            data-slot="filter-pills"
            className="-mx-1 -my-1 hidden min-w-0 flex-1 flex-nowrap items-center gap-2 overflow-clip p-1 pointer-coarse:-my-2 pointer-coarse:py-2 @regular:flex"
          >
            {specs.map((spec, index) => (
              <div
                key={spec.handle.key}
                data-slot="filter-set-pill"
                data-fold-key={spec.handle.key}
                hidden={index >= visible}
                className="max-w-full min-w-0 shrink-0"
              >
                <Pill spec={spec} size={size} />
              </div>
            ))}
            {folded.length > 0 && <Fold folded={folded} census={census} size={size} />}
          </div>
          {/* Outside the clipped row, so the fold measures what is left beside it. */}
          {census.count > 0 && <ResetAll {...census} className="shrink-0" />}
        </div>
        <PhoneSheet specs={specs} census={census} size={size} />
      </div>
    </fieldset>
  )
}

function RowSet({ specs, census }: { specs: readonly AnySpec[]; census: Census }): ReactElement {
  const t = useMessages(filters, common)
  return (
    <fieldset
      data-slot="filter-set"
      data-presentation="row"
      aria-label={t('common.filters')}
      className="m-0 flex w-full min-w-0 flex-col gap-4 border-0 p-0"
    >
      {specs.map((spec) => (
        <RowView key={spec.handle.key} spec={spec} />
      ))}
      <ResetAll {...census} />
    </fieldset>
  )
}

function Body({
  specs,
  match,
}: {
  specs: readonly AnySpec[]
  match: Match | undefined
}): ReactElement {
  const t = useMessages(filters, common)
  const presentation = use(ControlPresentationContext)
  const home = use(SlotHomeContext)
  const census = useCensus(specs)
  if (presentation === 'row') return <RowSet specs={specs} census={census} />
  // The page bar's view row stays one line: three filters or more are one trigger, not pills.
  if (home === 'page-bar' && specs.length >= MENU_FROM) {
    const labels = {
      title: t('common.filters'),
      name: t('common.filtersCount', census.count),
      reset: t('common.resetAll'),
    }
    return <FilterMenu specs={specs} census={census} match={match} labels={labels} />
  }
  return <PillSet specs={specs} census={census} presentation={presentation} />
}

/**
 * Draws `specs` in the presentation of the home around it. An empty list draws nothing. The body is
 * keyed by the handles it holds, so a changed set remounts it and the census keeps one hook per spec.
 */
export function SpecFilterSet({
  specs,
  match,
}: {
  specs: readonly AnySpec[]
  match?: Match | undefined
}): ReactElement | null {
  if (specs.length === 0) return null
  return <Body key={specs.map((s) => s.handle.key).join('\u0000')} specs={specs} match={match} />
}
