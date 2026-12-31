/**
 * What a part needs to join a focus it may never get: the key a scope carries its store under, the
 * two readers of it and the inert store. Apart from `core/focus-store` because a bundler places whole
 * modules: a `Meter` in an app's first load would otherwise carry `createFocusStore` there for a
 * lazy chunk that alone creates a focus. Never import a value from `core/focus-store` here.
 */
import type { FocusReading, FocusScope, FocusSource, FocusState, FocusStore } from './focus-store'

export const FOCUS_STORE: unique symbol = Symbol.for('basalt.focusStore')

/** The items of a store with no data yet: one array, so a reading keeps its identity. */
export const NO_ITEMS: readonly never[] = []
export const NO_READING: FocusReading = {
  index: null,
  pinned: null,
  indexes: NO_ITEMS,
  inSpan: new Set(),
  entered: false,
}

export function scopeOf<D>(source: FocusSource<D>): FocusScope<D> {
  return FOCUS_STORE in source ? source : source.scope
}

export const storeOf = (source: FocusSource<unknown>): FocusStore => scopeOf(source)[FOCUS_STORE]

const NO_STATE: FocusState = { held: null, series: null, pin: null }
const noop = (): void => undefined

/**
 * The inert store an absent focus subscribes to, so a part's hooks run the same with or without one. A
 * plain object, so a chart kind that never gets a focus carries no store.
 */
export const NO_STORE: FocusStore = {
  subscribe: () => noop,
  getState: () => NO_STATE,
  items: () => NO_ITEMS,
  options: () => ({}),
  read: () => NO_READING,
  commit: noop,
  dispose: noop,
  set: noop,
  point: noop,
  hold: noop,
  pin: noop,
  click: noop,
  setSeries: noop,
  fromChart: noop,
  step: () => undefined,
  release: (clear) => clear(),
  dismiss: noop,
  mark: () => noop,
  groupRow: () => noop,
  claims: { ids: [], listeners: new Set() },
}
