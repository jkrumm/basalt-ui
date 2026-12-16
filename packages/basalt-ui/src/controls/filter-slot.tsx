/**
 * `filterSlot(specs)`: the typed-data channel a composite takes its controls through. A composite
 * (`PageBar`, `Section`, `StatCard`, `ChartCard`, `DataPanel`, `AppShell globalControls`) gets a
 * `ControlsSlot`, never children, so a page author cannot hand it a raw `Select`. The slot draws
 * each spec with `ControlView`, which reads its presentation from the home around it; a pill home
 * folds several filters into a `FilterSet` and draws a lone enum filter as its input (in the page
 * bar, below the `@regular` container, behind the `Filters (n)` button).
 *
 * `filterSlot.custom(handle, label, render)` is the one escape: the author draws the input from the
 * slot's `ControlBinding`, the slot keeps the label, the override cue and the reset. It is a seam:
 * `lint --stats` records each use in the app's `.basalt/record.txt`.
 */
import { use } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { useFormat } from '../core/format'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { home as homeMessages } from '../core/messages/home'
import type { ControlHandle, ControlsSlot } from '../core/ports'
import { SlotHomeContext } from '../core/slot-home'
import { Badge } from '../ui/badge'
import { buttonVariants } from '../ui/button'
import { bindingOf } from '../core/binding'
import type {
  ControlBinding,
  ControlPresentation,
  FilterScope,
  FilterSetProps,
  FilterSpec,
} from './contract'
import { ControlPresentationContext, ControlView } from './control-view'
import { useCensus } from './filter-set-census'
import { PhoneSheet, SpecFilterSet } from './filter-set-spec'
import { describeValue } from './renderers'
import { visibleOn } from './spec'
import type { ControlSize } from './renderers'

/** The name an escape slot carries; `countEscapes` counts slots by it. */
export const FILTER_SLOT_CUSTOM = 'filterSlot.custom'

/** A slot made by `filterSlot.custom`: a `ControlsSlot` that says it is an escape. */
export type CustomControlsSlot = ControlsSlot & {
  readonly count: 1
  readonly escape: typeof FILTER_SLOT_CUSTOM
  readonly handles: readonly { readonly key: string }[]
}

/** What `filterSlot.custom` hands its `render` beside the binding. */
export type CustomControlHome = {
  /** Unsets the field (`handle.clear()`). */
  clear(): void
  /** The control height the home asks for. */
  size: ControlSize
}

const SIZE: Record<ControlPresentation, ControlSize> = { pill: 'md', row: 'md', inline: 'sm' }

// oxlint-disable-next-line typescript/no-explicit-any -- the concept's `FilterSpec<any>[]`: handles of different `T` share one list
type AnySpec = FilterSpec<any>

function ResetAll({ specs }: { specs: readonly AnySpec[] }): ReactElement | null {
  const t = useMessages(homeMessages, common)
  // Subscribe to every handle so the button appears and goes with the values.
  for (const s of specs) {
    // oxlint-disable-next-line react/rules-of-hooks -- a slot's specs are fixed for its lifetime
    s.handle.useValue()
  }
  const changed = specs.filter((s) => !s.handle.isDefault)
  if (changed.length === 0) return null
  return (
    <button
      type="button"
      data-slot="filter-reset"
      className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'self-start')}
      onClick={() => {
        for (const s of changed) s.handle.clear()
      }}
    >
      {t('common.resetAll')}
    </button>
  )
}

/**
 * A lone enum in the page bar: its input, and below the `@regular` container the `Filters (n)` button
 * and sheet in its place. Keyed on `@max-regular`, so with no container around the input stays.
 */
function LoneInBar({ spec }: { spec: AnySpec }): ReactElement {
  const specs = [spec]
  const census = useCensus(specs)
  return (
    <>
      <div className="contents @max-regular:hidden">
        <ControlView spec={spec} />
      </div>
      <PhoneSheet specs={specs} census={census} size="md" className="hidden @max-regular:block" />
    </>
  )
}

function SlotView({
  specs,
  match,
}: {
  specs: readonly AnySpec[]
  match: FilterSlotOptions['match']
}): ReactElement | null {
  const presentation = use(ControlPresentationContext)
  const home = use(SlotHomeContext)
  // A pill home (`page-bar`, `section-header`) draws the folding `FilterSet`, except for one enum:
  // its input is drawn as it is, so the choice is two interactions where a pill and its popover
  // make three.
  // A date stepper is the same: folded into a pill it would take a popover to step a day.
  const lone =
    specs.length === 1 && (specs[0]?.handle.kind === 'enum' || specs[0]?.as === 'date-stepper')
  if (home !== undefined && presentation === 'pill' && !lone)
    return <SpecFilterSet specs={specs} match={match} />
  // The page bar shares its one line with the view tabs, which a lone enum's input would push off a
  // narrow page.
  if (home === 'page-bar' && specs.length === 1 && specs[0]?.handle.kind === 'enum')
    return <LoneInBar key={specs[0].handle.key} spec={specs[0]} />
  return (
    <>
      {specs.map((s) => (
        <ControlView key={s.handle.key} spec={s} />
      ))}
      {presentation === 'row' && specs.length > 1 && <ResetAll specs={specs} />}
    </>
  )
}

function CustomView<T>({
  handle,
  label,
  render,
}: {
  handle: ControlHandle<T>
  label: string
  render: (bind: ControlBinding<T>, home: CustomControlHome) => ReactNode
}): ReactElement {
  const presentation = use(ControlPresentationContext)
  const t = useMessages(homeMessages, common)
  const format = useFormat()
  const [value, set] = handle.useValue()
  // oxlint-disable-next-line react/rules-of-hooks -- a handle's hooks are fixed for its lifetime
  const { source, inherited } = handle.useSource()
  const overrides = source === 'override'
  const row = presentation === 'row'
  const title = t(
    'common.overridesGlobal',
    describeValue({ handle, label, scope: 'page' } satisfies FilterSpec<T>, inherited, format),
  )
  const clear = (): void => {
    handle.clear()
  }
  const bind = bindingOf(
    value,
    (next: T | null) => {
      if (next === null) clear()
      else set(next)
    },
    { label },
  )
  const input = render(bind, { clear, size: SIZE[presentation] })
  const badge = overrides && (
    <span data-slot="override-badge" title={title} className="inline-flex shrink-0">
      <Badge>{t('common.local')}</Badge>
    </span>
  )
  const reset = (
    <button
      type="button"
      data-slot="override-reset"
      className={buttonVariants({ variant: 'ghost', size: 'sm' })}
      onClick={() => {
        handle.clear()
      }}
    >
      {row ? t('common.useGlobal') : t('common.resetToGlobal', label)}
    </button>
  )
  return (
    <div
      data-slot="control-view"
      data-source={source}
      data-presentation={presentation}
      data-escape={FILTER_SLOT_CUSTOM}
      className={cn('flex min-w-0 max-w-full gap-1.5', row ? 'flex-col' : 'flex-wrap items-center')}
    >
      <span
        className={row ? 'text-sm font-medium text-foreground' : 'text-xs text-muted-foreground'}
      >
        {label}
      </span>
      {badge}
      {input}
      {overrides && reset}
    </div>
  )
}

/** What `filterSlot` takes beside its specs. */
export type FilterSlotOptions = {
  /**
   * The rows the filters keep, of all. In the page bar three filters or more fold into one
   * `Filter` trigger whose popover says `Showing N of M` from it; build the slot in render to pass it.
   */
  match?: FilterSetProps['match']
}

/**
 * Typed data a composite takes its controls through. Specs render with `ControlView` in the
 * presentation of the home around them; in a pill home (`page-bar`, `section-header`) they draw as
 * `FilterSet`, so the measured fold and the phone's `Filters (n)` sheet apply (three or more in the
 * page bar: one `Filter` trigger, its popover counting `match`; one enum there stays its input and
 * folds behind `Filters (n)` on a narrow page); a `row` home with
 * several specs adds `Reset all`. No specs, nothing drawn. The slot keeps its specs' scope in its type: a card (`StatCard`, `ChartCard`,
 * `DataPanel`) takes widget specs only, so a global or page spec in a card slot is a type error.
 *
 * @useWhen you give a composite (`PageBar`, `Section`, a card) its controls
 * @neverWhen the control needs an input the kinds do not draw and is alone in its slot: use `filterSlot.custom` (beside other specs, `defineControlKind`)
 * @instead FilterSet, spec
 *
 * @example
 * <PageBar controls={filterSlot([spec(overview.field.q, 'Search')])} />
 */
export function filterSlot<
  Scope extends FilterScope,
  // oxlint-disable-next-line typescript/no-explicit-any -- the concept's `FilterSpec<any>[]`: handles of different `T` share one list
  const S extends readonly FilterSpec<any, Scope>[],
>(
  // oxlint-disable-next-line typescript/no-explicit-any -- as above; the intersection lets the specs name the scope
  specs: S & readonly FilterSpec<any, Scope>[],
  options: FilterSlotOptions = {},
): ControlsSlot<Scope> & {
  /** The number of specs, typed as the list's length, so a card head can hold one or two. */
  readonly count: S['length']
  readonly handles: readonly { readonly key: string }[]
} {
  return {
    kind: 'controls-slot',
    count: specs.length,
    handles: specs.map((s) => s.handle),
    render: (route) => {
      const visible = visibleOn(specs, route)
      return visible.length === 0 ? null : <SlotView specs={visible} match={options.match} />
    },
  }
}

/**
 * The counted escape: one control bound to `handle`, its input drawn by `render`. The slot keeps the
 * label, the `Local` cue and the reset, so the escape cannot drop the override. Every use is a
 * line of the app's record (`lint --stats`). The slot is the control alone: beside other specs in a
 * filter list, a one-off control is a `defineControlKind` used once (`spec(handle, label, { as: kind })`).
 *
 * @useWhen no kind draws the input you need and the control still has to keep its URL state and cue, alone in its slot
 * @neverWhen a kind or an `as` hint draws it (use `filterSlot` with a `spec`), or the control shares a filter list (use `defineControlKind`)
 *
 * @example
 * filterSlot.custom(globals.field.range, 'Range', (bind) => <MyPicker {...bind} />)
 */
filterSlot.custom = function custom<T>(
  handle: ControlHandle<T>,
  label: string,
  render: (bind: ControlBinding<T>, home: CustomControlHome) => ReactNode,
): CustomControlsSlot {
  return {
    kind: 'controls-slot',
    count: 1,
    handles: [handle],
    escape: FILTER_SLOT_CUSTOM,
    render: () => <CustomView handle={handle} label={label} render={render} />,
  }
}

/** How many of `slots` are the app's own `filterSlot.custom`. The fixtures read this. */
export function countEscapes(slots: readonly ControlsSlot[]): number {
  return slots.filter((s) => (s as { escape?: unknown }).escape === FILTER_SLOT_CUSTOM).length
}
