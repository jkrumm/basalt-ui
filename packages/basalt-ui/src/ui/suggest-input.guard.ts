import type { SuggestInputProps } from './suggest-input'

/**
 * Hand-authored guard for `suggest-input` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject.
 */

// basalt:guard requires
type Called = {
  'aria-label': string
  value: string
  onValueChange: (text: string) => void
  suggestions: []
}

export const requiresSuggestInput = (c: Called): Pick<SuggestInputProps, keyof Called> => c

// basalt:guard closed
// @ts-expect-error a suggestion names its value
export const unnamed: Pick<SuggestInputProps, 'suggestions'> = { suggestions: [{ label: 'x' }] }
