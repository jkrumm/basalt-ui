/**
 * Fake control handles for the suites of the counted regions (`frameTabs`, `frameTiles`): a handle whose
 * state lives in `useState` and is mirrored to `state`, so a test reads what a press wrote and what `clear`
 * was called for. Test-only; never exported from the package.
 */
import { useState } from 'react'
import { filter } from '../controls/spec'
import type { FilterSpec } from '../controls/contract'
import type { ControlHandle } from './ports'

export type Probe<T> = { handle: ControlHandle<T>; state: { value: T; cleared: number } }

/** A handle over `initial`, falling back to `fallback` when cleared. `options` are the handle's own. */
export function probeHandle<T>(
  kind: 'enum' | 'multi',
  initial: T,
  fallback: T,
  options: readonly { value: unknown; label: string }[],
): Probe<T> {
  const state = { value: initial, cleared: 0 }
  const handle: ControlHandle<T> = {
    key: 'probe',
    kind,
    options: options as NonNullable<ControlHandle<T>['options']>,
    useValue() {
      const [value, set] = useState(state.value)
      return [
        value,
        (next: T) => {
          state.value = next
          set(next)
        },
      ]
    },
    useSource: () => ({ source: 'own', inherited: undefined }),
    clear() {
      state.cleared += 1
      state.value = fallback
    },
    isDefault: true,
  }
  return { handle, state }
}

export const STATUS_OPTIONS = [
  { value: 'high', label: 'High Intent' },
  { value: 'mid', label: 'Mid Intent' },
  { value: 'low', label: 'Low Intent' },
] as const

type Status = (typeof STATUS_OPTIONS)[number]['value']

/** An enum spec over the three statuses with the given facets. */
export function enumSpec(
  facets?: readonly { value: Status; count: number }[],
  initial?: Status,
): { spec: FilterSpec<Status>; probe: Probe<Status | ''> } {
  const probe = probeHandle<Status | ''>('enum', initial ?? '', '', STATUS_OPTIONS)
  return {
    probe,
    spec: filter(probe.handle as ControlHandle<Status>, 'Intent', {
      ...(facets !== undefined && { facets }),
    }),
  }
}

/** A multi spec over the three statuses with the given facets. */
export function multiSpec(
  facets?: readonly { value: Status; count: number }[],
  initial: readonly Status[] = [],
): { spec: FilterSpec<readonly Status[]>; probe: Probe<readonly Status[]> } {
  const probe = probeHandle<readonly Status[]>('multi', initial, [], STATUS_OPTIONS)
  return {
    probe,
    spec: filter(probe.handle, 'Intent', {
      ...(facets !== undefined && {
        facets: facets as unknown as readonly { value: readonly Status[]; count: number }[],
      }),
    }),
  }
}
