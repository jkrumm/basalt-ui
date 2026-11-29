/**
 * Compile-time proof that a table action's identity is `id`, as on the page and shell actions.
 * Checked by `tsc --noEmit`; every `@ts-expect-error` is one "never".
 */
import type { Action } from '../core/action'
import type { BulkTarget } from './contract'

type Item = { n: number }
const noop = (): void => undefined

export const row: Action<Item> = { id: 'open', label: 'Open', run: noop }
export const bulk: Action<BulkTarget<Item>> = { id: 'archive', label: 'Archive', run: noop }

export const staleRow: Action<Item> = {
  id: 'open',
  // @ts-expect-error the old identity `key` is gone
  key: 'open',
  label: 'Open',
  run: noop,
}

export const staleBulk: Action<BulkTarget<Item>> = {
  id: 'archive',
  // @ts-expect-error the old identity `key` is gone
  key: 'archive',
  label: 'Archive',
  run: noop,
}

// @ts-expect-error an action has an `id`
export const noId: Action<Item> = { label: 'Open', run: noop }
