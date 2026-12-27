/**
 * `filter(handle, label, options)`: the data a control renders from. A spec is plain data, so the
 * home that hosts it (a page bar, a card header, a sheet) picks the surface and a page author never
 * writes markup.
 *
 * The scope is read off the handle, and it is the type that keeps a card slot honest: a widget
 * handle makes a `'widget'` spec, any other handle a `'global' | 'page'` one, and a slot typed
 * `FilterSpec<unknown, 'widget'>` rejects the second kind at compile time.
 */
import type { ControlHandle } from '../core/ports'
import type { FilterOption, FilterScope, FilterSpec, SpecOptions } from './contract'

/** The route a slot is drawn on: what a spec's `when` reads. */
export type SpecRoute = { pathname: string }

const visibleCache = new WeakMap<readonly unknown[], Map<string, readonly unknown[]>>()

/**
 * The specs whose `when` is absent or true on `route`, all of them with no route. Returns `specs`
 * itself when none is hidden, else one cached array per list and visibility, so a render on the same
 * route keeps the identity the slot's subscriptions are keyed on.
 */
export function visibleOn<S extends { when?: ((route: SpecRoute) => boolean) | undefined }>(
  specs: readonly S[],
  route?: SpecRoute,
): readonly S[] {
  if (route === undefined) return specs
  const flags = specs.map((s) => (s.when === undefined || s.when(route) ? '1' : '0')).join('')
  if (!flags.includes('0')) return specs
  let byFlags = visibleCache.get(specs)
  if (byFlags === undefined) {
    byFlags = new Map()
    visibleCache.set(specs, byFlags)
  }
  let visible = byFlags.get(flags) as readonly S[] | undefined
  if (visible === undefined) {
    visible = specs.filter((_, i) => flags[i] === '1')
    byFlags.set(flags, visible)
  }
  return visible
}

/** The scopes a spec built from a non-widget handle can have. */
export type StoreScope = Exclude<FilterScope, 'widget'>

/** What `filter` needs of a handle: the frozen `ControlHandle`, which a widget handle also carries. */
type WidgetHandle<T> = ControlHandle<T> & { readonly scope: 'widget' }

/**
 * A handle whose options are its members, not whole values: a multi's `options` are the members of
 * its array value and a range's are its presets, so neither is a `ControlHandle<T>` (whose options
 * hold a `T`). The router's `FieldHandle` is this shape for every kind.
 */
type MemberHandle<T, M> = Omit<ControlHandle<T>, 'options'> & {
  readonly options: readonly FilterOption<M>[]
}
type WidgetMemberHandle<T, M> = MemberHandle<T, M> & { readonly scope: 'widget' }

/**
 * The data a control is drawn from: a handle, its label and how to offer it (`options`, `facets`,
 * `clearable`, `placeholder`, `as`). A widget handle makes a spec a card slot accepts; a global or page
 * field makes one it refuses. A multi or range handle takes `options` and `facets` by member (a
 * multi's `'a'`, a range's `'7d'`), the way its handle lists them.
 *
 * Options that depend on a query need no special control: call `filter()` during render with the
 * options the data allows. A spec is a plain value, so no `defineControlKind` or memo is needed.
 * Give an option without data `{ disabled: true, reason }`.
 *
 * @useWhen you bind a global, page or widget field to a filter slot
 * @neverWhen you need a control the kinds do not cover (use `defineControlKind`, or `filters.custom` for one alone in its slot)
 * @instead filters, defineControlKind
 *
 * @example
 * filter(overview.widget.latency.range, 'Range', { as: 'segmented' }) // for a card slot
 * filter(globals.field.range, 'Range') // for a page bar or the shell
 * filter(plan.widget.week.start, 'Week', { as: 'date-stepper', unit: 'week', now: AS_OF }) // a fixed clock
 * filter(globals.field.tags, 'Tags', { options: [{ value: 'api', label: 'API' }] }) // a multi
 * // in a component: an option the query data does not back yet
 * filter(page.field.view, 'View', {
 *   as: 'segmented',
 *   options: [
 *     { value: 'all', label: 'All' },
 *     runs.data?.some((r) => r.live)
 *       ? { value: 'live', label: 'Live' }
 *       : { value: 'live', label: 'Live', disabled: true, reason: 'No live run' },
 *   ],
 * })
 */
export function filter<T>(
  handle: WidgetHandle<T>,
  label: string,
  options?: SpecOptions<T>,
): FilterSpec<T, 'widget'>
export function filter<T>(
  handle: ControlHandle<T>,
  label: string,
  options?: SpecOptions<T>,
): FilterSpec<T, StoreScope>
export function filter<T, M>(
  handle: WidgetMemberHandle<T, M>,
  label: string,
  options?: SpecOptions<NoInfer<M>, NoInfer<T>>,
): FilterSpec<T, 'widget'>
export function filter<T, M>(
  handle: MemberHandle<T, M>,
  label: string,
  options?: SpecOptions<NoInfer<M>, NoInfer<T>>,
): FilterSpec<T, StoreScope>
export function filter(
  handle: Omit<ControlHandle<unknown>, 'options'> & {
    readonly options?: readonly FilterOption<unknown>[]
  },
  label: string,
  // Each overload types `as` by its own value; the implementation passes it through.
  options: Omit<SpecOptions<unknown>, 'as'> & { as?: unknown } = {},
): FilterSpec<unknown> {
  const scope = (handle as { scope?: unknown }).scope === 'widget' ? 'widget' : 'page'
  // A member handle's `options` hold members where `ControlHandle` types whole values; a renderer
  // reads them as `{ value, label }` either way (`controls/option-text.tsx` `optionsOf`).
  return {
    handle: handle as ControlHandle<unknown>,
    label,
    scope,
    ...options,
  } as FilterSpec<unknown>
}
