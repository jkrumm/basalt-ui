/** The lanes off the URL: one record of field values on the device or in memory, and its hook. */
import { useSyncExternalStore } from 'react'
import { persisted } from '../../core/persisted'
import type { Raw } from './codec'

/** A record of field values off the URL. The server and hydration render read the empty record. */
export type LocalLane = {
  snapshot(): Raw
  write(name: string, value: unknown): void
  unset(names: readonly string[]): void
  subscribe(cb: () => void): () => void
}
const EMPTY_RECORD: Raw = Object.freeze({})
const serverSnapshot = (): Raw => EMPTY_RECORD

const without = (record: Raw, names: readonly string[]): Raw =>
  Object.fromEntries(Object.entries(record).filter(([name]) => !names.includes(name)))

/** Device fields: one `basalt:<id>` envelope `{ v: 1, value: { <field>: value } }`. */
export function deviceLane(id: string): LocalLane {
  const device = persisted<Raw>(id, { version: 1, initial: EMPTY_RECORD })
  return {
    snapshot: () => device.get(),
    write: (name, value) => device.set((prev) => ({ ...prev, [name]: value })),
    unset: (names) => device.set((prev) => without(prev, names)),
    subscribe: (cb) => device.subscribe(cb),
  }
}

/** Memory fields: session-scoped, shared by every mount of the store, gone on reload. */
export function memoryLane(): LocalLane {
  let values: Raw = EMPTY_RECORD
  const listeners = new Set<() => void>()
  const emit = (next: Raw): void => {
    values = next
    for (const cb of listeners) cb()
  }
  return {
    snapshot: () => values,
    write: (name, value) => emit({ ...values, [name]: value }),
    unset: (names) => emit(without(values, names)),
    subscribe: (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
  }
}

export const NO_LANE: LocalLane = {
  snapshot: serverSnapshot,
  write: () => {},
  unset: () => {},
  subscribe: () => () => {},
}

export const useLaneRecord = (lane: LocalLane): Raw =>
  useSyncExternalStore(lane.subscribe, lane.snapshot, serverSnapshot)
