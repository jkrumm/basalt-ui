import type { NativeSelectProps } from './native-select'

/**
 * Hand-authored guard for `native-select` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject.
 */

// basalt:guard requires
type CalledNative = { size?: 'md' | 'sm'; value?: string; name?: string; disabled?: boolean }

export const requiresNativeSelect = (
  c: CalledNative,
): Pick<NativeSelectProps, 'size' | 'value' | 'name' | 'disabled'> => c

// basalt:guard closed
// @ts-expect-error a size outside the union is a type error
export const closedSize: Pick<NativeSelectProps, 'size'> = { size: 'unknown' }
