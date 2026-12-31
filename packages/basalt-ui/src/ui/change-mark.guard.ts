import type { ChangeMarkProps } from './change-mark'

/**
 * Hand-authored guard for `change-mark` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject.
 */

// basalt:guard requires
type CalledChangeMark = {
  change: string
  label: string
  state?: 'shipped' | 'working' | 'ready' | 'blocked' | 'stuck' | 'asks'
}

export const requiresChangeMark = (
  c: CalledChangeMark,
): Pick<ChangeMarkProps, 'change' | 'label' | 'state'> => c

// basalt:guard closed
// @ts-expect-error a mark has a name: a square alone says nothing
export const nameless: ChangeMarkProps = { change: '1' }

// @ts-expect-error the states are a closed set, not a free string
export const otherState: Pick<ChangeMarkProps, 'state'> = { state: 'late' }
