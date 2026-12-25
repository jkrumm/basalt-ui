/**
 * The census of a list of specs, for a `FilterSet` and a row home's `Reset all`: which specs hold a value that narrows, and how to return them all to
 * their defaults. It reads the handles, never the DOM, so the count is the same whichever surface
 * (pill row, fold panel, phone sheet) is mounted, hidden or clipped.
 */
import { LIST_DEFAULT } from '../core/external-field'
import { handleOptions } from '../core/label'
import { clearTogether } from '../core/write-batch'
import type { FilterSpec } from './contract'

// oxlint-disable-next-line typescript/no-explicit-any -- the concept's `FilterSpec<any>[]`: handles of different `T` share one list
export type AnySpec = FilterSpec<any>

/** One option of a catalogue: a disabled one carries the reason it names. */
export type CatalogueOption = { value: unknown; label: string; disabled?: true; reason?: string }

/**
 * The catalogue a spec offers: its own `options`, else the handle's, labelled at `locale` (default
 * `DEFAULT_LOCALE`; a menu that draws the labels passes the provider's).
 */
export function catalogueOf(spec: AnySpec, locale?: string): readonly CatalogueOption[] {
  if (spec.options !== undefined) return spec.options as readonly CatalogueOption[]
  return locale === undefined
    ? ((spec.handle.options ?? []) as readonly CatalogueOption[])
    : handleOptions(spec.handle as AnySpec['handle'] & { label?: unknown }, locale)
}

/**
 * A multi selection that holds no value or every catalogue value narrows nothing. An open multi's
 * catalogue is what its data offers right now, so only the empty selection narrows nothing there.
 */
export function isUnrestricted(spec: AnySpec, value: unknown): boolean {
  if (spec.handle.kind !== 'multi' || !Array.isArray(value)) return false
  if (value.length === 0) return true
  if ((spec.handle as Partial<CodecHandle>).codec?.open === true) return false
  const catalogue = catalogueOf(spec)
  return catalogue.length > 0 && catalogue.every((o) => value.includes(o.value))
}

/** What a router field handle adds to the port: the codec and the fallback it is judged against. */
type CodecHandle = {
  readonly scope?: string
  readonly codec: { readonly open?: boolean; equals(a: unknown, b: unknown): boolean }
  readonly fallback: unknown
}

function hasCodec(handle: object): handle is CodecHandle {
  const h = handle as Partial<CodecHandle>
  // A widget handle's default is "no override", which a value equal to the fallback does not say.
  return h.scope !== 'widget' && typeof h.codec?.equals === 'function' && 'fallback' in h
}

/**
 * Whether `value` is the handle's default. A router field handle reads its mounted routers in
 * `isDefault`, and none is mounted on the server or on the first client render, so it reports
 * default for `?range=30d`; the `value` that `handle.useValue()` returned is right there, so it is
 * compared against the fallback with the field's codec instead. Other handles keep `isDefault`.
 */
function atDefault(spec: AnySpec, value: unknown): boolean {
  const handle = spec.handle
  if (hasCodec(handle)) return handle.codec.equals(value, handle.fallback)
  return handle.isDefault
}

/**
 * A default that is itself a selection: emptying the multi, or filling it, then moves it off the
 * default. A router handle carries it as `fallback`, a local or an external one under the symbol.
 */
function hasListDefault(handle: object): boolean {
  const h = handle as { fallback?: unknown; [LIST_DEFAULT]?: unknown }
  const fallback = h[LIST_DEFAULT] ?? h.fallback
  return Array.isArray(fallback) && fallback.length > 0
}

/**
 * Whether `value` is off the default and counts. A multi that is empty or holds the full set narrows
 * nothing, so with an empty default it never counts; any other value is active off its default.
 */
export function isActive(spec: AnySpec, value: unknown): boolean {
  if (!hasListDefault(spec.handle) && isUnrestricted(spec, value)) return false
  return !atDefault(spec, value)
}

/**
 * A spec whose catalogue also holds the current value, when the value is not in it (a link, an
 * archived option, a catalogue still loading). The input then shows what is applied instead of an
 * empty box.
 */
export function withCurrentValue(spec: AnySpec, value: unknown, locale?: string): AnySpec {
  const catalogue = catalogueOf(spec, locale)
  if (catalogue.length === 0) return spec
  const kind = spec.handle.kind
  let held: unknown[]
  if (kind === 'multi') held = Array.isArray(value) ? value : []
  else if (kind === 'enum' || kind === 'string')
    held = value === '' || value === undefined ? [] : [value]
  else if (kind === 'range') held = [(value as { preset?: unknown } | undefined)?.preset]
  else return spec
  const missing = held.filter((v) => typeof v === 'string' && !catalogue.some((o) => o.value === v))
  if (missing.length === 0) return spec
  return {
    ...spec,
    options: [...catalogue, ...missing.map((v) => ({ value: v, label: String(v) }))],
  }
}

/**
 * Subscribes to every spec's handle and reports how many are active and a reset for them.
 *
 * Calls one hook per spec, so the caller keeps the list fixed for the lifetime of the mount (the
 * `FilterSet` remounts this when the set of handle keys changes).
 */
export function useCensus(specs: readonly AnySpec[]): { count: number; reset(): void } {
  const active: AnySpec[] = []
  for (const s of specs) {
    // oxlint-disable-next-line react/rules-of-hooks -- the list is fixed per mount (keyed by handle keys)
    const [value] = s.handle.useValue()
    if (isActive(s, value)) active.push(s)
  }
  return {
    count: active.length,
    reset() {
      clearTogether(active.map((s) => s.handle))
    },
  }
}
