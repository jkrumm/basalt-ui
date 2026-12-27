/**
 * The field vocabulary of `defineControls`. Every builder returns plain declarative data plus its
 * codec; no router, no storage. Lanes are declared once, here: a URL field (`url` omitted or true)
 * takes `history` and `remember` (an absent param reads the last pick); a device field
 * (`url: false`) takes `persist` (default true, `basalt:<store id>`) and may have a thunk fallback, which a URL field may not (`defineControls` throws).
 */
import { readLabel } from '../../core/label'
import type { LazyLabel } from '../../core/label'
import {
  booleanCodec,
  canonicalList,
  enumCodec,
  multiCodec,
  numberCodec,
  openMultiCodec,
  rangeCodec,
  stringCodec,
} from './codec'
import type { Codec, CodecKind, NumberBounds, RangeParams, RangeValue } from './codec'

export type History = 'replace' | 'push'

/** Lane options. `remember` exists on URL fields only, `persist` on `url: false` fields only. */
export type LaneOptions =
  | { readonly url?: true; readonly history?: History; readonly remember?: boolean }
  | { readonly url: false; readonly persist?: boolean }

export type ResolvedLane = {
  readonly url: boolean
  readonly persist: boolean
  readonly history: History
  /** A URL field whose absent param reads the value last picked on this device. */
  readonly remember: boolean
}

/** A value, or a thunk resolved per read: `url: false` fields only. */
export type Fallback<V> = V | (() => V)

/** Whether a lane option set keeps the field on the URL. */
export type UrlOf<L> = L extends { readonly url: false } ? false : true

/** The history a lane option set writes with: `'push'` only when declared, else `'replace'`. */
export type HistoryOf<L> = L extends { readonly url: false }
  ? 'replace'
  : L extends { readonly history: infer H extends History }
    ? H
    : 'replace'

/** One option of an enum, multi or range field; labels come from `.labels()`. */
export type FieldOption<V = string> = { readonly value: V; readonly label: string }

type LabelSpec = Pick<FieldSpec<unknown>, 'values' | 'labelMap'>

/**
 * A closed-values field's options, each labelled by `.labels()`, else by its value. `label` is read
 * when it is accessed, never at definition: a route module evaluates before its catalogue has
 * loaded. A lazy label is read at `DEFAULT_LOCALE` (a renderer reads the provider's through the
 * handle's `label`).
 */
export function optionsOf(spec: LabelSpec): readonly FieldOption<never>[] {
  return spec.values.map((value) => ({
    value: value as never,
    get label() {
      return labelOf(spec, value)
    },
  }))
}

/** The label `.labels()` declared for a member, else the member itself. */
export function labelOf(
  spec: Pick<LabelSpec, 'labelMap'>,
  value: unknown,
  locale?: string,
): string {
  const label = spec.labelMap?.[String(value)]
  return label === undefined ? String(value) : readLabel(label, locale)
}

/**
 * A field definition. `U` is whether it lives in the URL, `S` the params it adds to the route's
 * search, keyed later by the field's name (see `ParamsOf` in `define`).
 */
export interface FieldSpec<
  V,
  K extends CodecKind = CodecKind,
  U extends boolean = boolean,
  H extends History = History,
> {
  readonly kind: K
  /** Shared with the handle by reference; never spread. */
  readonly codec: Codec<V>
  readonly fallback: Fallback<V>
  readonly lane: ResolvedLane & { readonly url: U; readonly history: H }
  /** The closed values behind `options` (enum, multi, range); empty for the open kinds. */
  readonly values: readonly string[]
  readonly labelMap: Readonly<Record<string, LazyLabel>> | undefined
  /** `number` only: the clamp and grain a stepper or slider bound to the field uses. */
  readonly bounds?: NumberBounds | undefined
}

/**
 * A field with closed values: `.labels({ value: 'Label' })` names its options at definition. A label
 * may be a function of the locale, read when a control draws the option.
 */
export type Labelled<X> = X & {
  labels(map: Readonly<Record<string, LazyLabel>>): Labelled<X>
}

export interface RangeSpec<
  P extends string,
  C extends boolean,
  Pm extends RangeParams,
  W extends string,
  U extends boolean,
  H extends History = History,
> extends FieldSpec<RangeValue<RangePresets<P, C>>, 'range', U, H> {
  readonly presets: readonly P[]
  readonly custom: C
  readonly params: Pm
  readonly windows: RangeWindows<W>
}

/** The presets a range value ranges over: the declared ones, plus `'custom'` when allowed. */
export type RangePresets<P extends string, C extends boolean> =
  | P
  | (C extends false ? never : 'custom')

/** Resolves a derived preset (`3m`, `ytd`) to ISO days at call time. */
export type RangeWindow = (now: Date) => { readonly from: string; readonly to: string }
export type RangeWindows<W extends string> = Partial<Record<W, RangeWindow>>

export type RangeOptions<P extends string, C extends boolean, Pm extends RangeParams, W> = {
  readonly presets: readonly P[]
  readonly fallback: NoInfer<P>
  /** `true` allows the preset `'custom'` with `from` and `to` ISO days. */
  readonly custom?: C
  /** Renamed params: `{ preset: 'window' }` writes `?window=7d`. */
  readonly params?: Pm
  /** Presets `toWindow()` resolves to `{ from, to }` at call time. */
  readonly window?: { readonly [k in W & string]: RangeWindow }
}

/** A table's or a composite control's state carried by an app codec (data-table E2). */
export type CompositeCodec<V> = Codec<V> & { readonly fallback: V }

const resolveLane = (lane: LaneOptions | undefined): ResolvedLane => {
  const local = lane?.url === false
  return {
    url: !local,
    persist: local && (lane as { persist?: boolean }).persist !== false,
    remember: !local && (lane as { remember?: boolean } | undefined)?.remember === true,
    history:
      !local && (lane as { history?: History } | undefined)?.history === 'push'
        ? 'push'
        : 'replace',
  }
}

/** `persist` on a URL field is a 2.x shape the v3 lanes dropped; refused rather than ignored. */
const assertLane = (lane: object | undefined): void => {
  if (lane === undefined) return
  if ((lane as { url?: unknown }).url === false) {
    if ('remember' in lane) {
      throw new Error(
        'basalt-ui: `remember` is a URL field option; a `url: false` field is already kept on the ' +
          'device (`persist`). Drop `remember`.',
      )
    }
    return
  }
  if ('persist' in lane) {
    throw new Error(
      'basalt-ui: `persist` is a `url: false` lane option. A URL field that reopens on the last ' +
        'pick takes `{ remember: true }`; drop `persist`.',
    )
  }
}

function spec<V, K extends CodecKind, U extends boolean, H extends History>(
  kind: K,
  codec: Codec<V>,
  fallback: Fallback<V>,
  lane: LaneOptions | undefined,
  extra: {
    values?: readonly string[]
    bounds?: NumberBounds
    labelMap?: Record<string, LazyLabel>
  } = {},
): FieldSpec<V, K, U, H> {
  assertLane(lane)
  return {
    kind,
    codec,
    fallback,
    lane: resolveLane(lane) as ResolvedLane & { url: U; history: H },
    values: extra.values ?? [],
    labelMap: extra.labelMap,
    bounds: extra.bounds,
  }
}

/** Adds `.labels()`: a copy with the label map, sharing the same codec object. */
function labelled<X extends { readonly labelMap: Readonly<Record<string, LazyLabel>> | undefined }>(
  base: X,
): Labelled<X> {
  const out = {
    ...base,
    labels: (map: Readonly<Record<string, LazyLabel>>) =>
      labelled({ ...base, labelMap: { ...base.labelMap, ...map } }),
  }
  return out as Labelled<X>
}

type EnumOptions<V extends string> = {
  /** Raw strings mapped to a member before decoding: `{ day: '24h' }`, a rename `{ sync: 'storage' }`. */
  readonly aliases?: Readonly<Record<string, NoInfer<V>>>
}

/**
 * Field builders for `defineControls({ fields })`. The key of each field is its URL param.
 *
 * Documented in `docs/define-controls.md`: `docs/field.md` is the `ui/field` primitive's, so this
 * export carries no `@useWhen`/`@neverWhen` and sits in the gen-docs baseline.
 *
 * @example
 * ```ts
 * export const overview = defineControls({
 *   id: 'overview',
 *   scope: 'page',
 *   fields: {
 *     range: field.enum(['1h', '24h', '7d'], '24h', { aliases: { day: '24h' } }).labels({ '24h': 'Last 24 h' }),
 *     regions: field.multi(['eu', 'us', 'ap'], []),
 *     q: field.string('', { max: 120 }),
 *     page: field.number({ fallback: 0, min: 0, int: true }),
 *     compact: field.boolean(false, { url: false }),
 *     window: field.range({ presets: ['7d', '30d'], fallback: '30d', custom: true }),
 *   },
 * })
 * ```
 */
export const field = {
  /** A closed choice: a tab, a compare mode, a single-select filter. */
  enum<const V extends string, const L extends LaneOptions = {}>(
    values: readonly V[],
    fallback: Fallback<NoInfer<V>>,
    options?: EnumOptions<V> & L,
  ): Labelled<FieldSpec<V, 'enum', UrlOf<L>, HistoryOf<L>>> {
    return labelled(
      spec('enum', enumCodec(values, options?.aliases), fallback, options, { values }),
    )
  },

  /** Any-of over a closed list. Empty is "all" unless the fallback is the full list (then `[]` is written). */
  multi<const V extends string, const L extends LaneOptions = {}>(
    values: readonly V[],
    fallback: Fallback<readonly NoInfer<V>[]> = [],
    lane?: L,
  ): Labelled<FieldSpec<readonly V[], 'multi', UrlOf<L>, HistoryOf<L>>> {
    const canonical =
      typeof fallback === 'function'
        ? fallback
        : values.filter((value) => (fallback as readonly string[]).includes(value))
    return labelled(spec('multi', multiCodec(values), canonical, lane, { values }))
  },

  /**
   * Any-of over values that come from data (project ids from an API): holds any strings, and the
   * control's `filter(handle, label, { options })` offers them. Empty is "all".
   */
  openMulti<const L extends LaneOptions = {}>(
    fallback: Fallback<readonly string[]> = [],
    lane?: L,
  ): FieldSpec<readonly string[], 'multi', UrlOf<L>, HistoryOf<L>> {
    const canonical = typeof fallback === 'function' ? fallback : canonicalList(fallback)
    return spec('multi', openMultiCodec(), canonical, lane)
  },

  /** Free text: a search box. `max` truncates. */
  string<const L extends LaneOptions = {}>(
    fallback: Fallback<string>,
    options?: { readonly max?: number } & L,
  ): FieldSpec<string, 'string', UrlOf<L>, HistoryOf<L>> {
    return spec('string', stringCodec(options?.max), fallback, options)
  },

  /** A number. Out-of-range input clamps; `int` refuses a decimal; `step` defaults to 1 for `int`. */
  number<const L extends LaneOptions = {}>(
    o: {
      readonly fallback: Fallback<number>
      readonly min?: number
      readonly max?: number
      readonly int?: boolean
      readonly step?: number
    },
    lane?: L,
  ): Labelled<FieldSpec<number, 'number', UrlOf<L>, HistoryOf<L>>> {
    const bounds: NumberBounds = {
      min: o.min,
      max: o.max,
      int: o.int === true,
      step: o.step ?? (o.int === true ? 1 : undefined),
    }
    return labelled(spec('number', numberCodec(bounds), o.fallback, lane, { bounds }))
  },

  /** A toggle. Reads `true`, `'true'`, `'1'`, `1` and their false forms. */
  boolean<const L extends LaneOptions = {}>(
    fallback: Fallback<boolean>,
    lane?: L,
  ): FieldSpec<boolean, 'boolean', UrlOf<L>, HistoryOf<L>> {
    return spec('boolean', booleanCodec(), fallback, lane)
  },

  /**
   * A date window over three params. The handle's `toWindow(value)` gives `{ window }` for a preset
   * and `{ from, to }` for a custom range or a preset with a `window` resolver:
   * `field.range({ presets: ['7d', '30d'], fallback: '7d', window: { '7d': (now) => ({ from, to }) } })`
   * makes `toWindow({ preset: '7d' })` return `{ from, to }`, ready for a query key.
   */
  range<
    const P extends string,
    const C extends boolean = false,
    const Pm extends RangeParams = {},
    const W extends P = never,
    const L extends LaneOptions = {},
  >(
    o: RangeOptions<P, C, Pm, W>,
    lane?: L,
  ): Labelled<RangeSpec<P, C, Pm, W, UrlOf<L>, HistoryOf<L>>> {
    const custom = (o.custom ?? false) as C
    const params = (o.params ?? {}) as Pm
    const values = custom ? [...o.presets, 'custom'] : [...o.presets]
    const base = spec<RangeValue<RangePresets<P, C>>, 'range', UrlOf<L>, HistoryOf<L>>(
      'range',
      rangeCodec({ presets: o.presets, custom, params }) as Codec<RangeValue<RangePresets<P, C>>>,
      { preset: o.fallback },
      lane,
      { values },
    )
    const windows = (o.window ?? {}) as RangeWindows<W>
    return labelled({ ...base, presets: o.presets, custom, params, windows })
  },

  /** A whole state object (a table's sort, page and filters) carried by an app codec. */
  composite<V, const L extends LaneOptions = {}>(
    codec: CompositeCodec<V>,
    lane?: L,
  ): FieldSpec<V, 'composite', UrlOf<L>, HistoryOf<L>> {
    return spec('composite', codec, codec.fallback, lane)
  },
}

/** Any field spec, for constraints. */
export type AnyFieldSpec = FieldSpec<unknown>
