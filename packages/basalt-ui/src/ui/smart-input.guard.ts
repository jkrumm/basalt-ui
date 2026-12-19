import type { SmartInputProps } from './smart-input'

/**
 * Hand-authored guard for `smart-input` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject. The guard pins the props a caller binds.
 */

// basalt:guard requires
type CalledSmartInput = {
  value: string
  onValueChange: (value: string) => void
  'aria-label': string
  tokens: readonly {
    start: number
    end: number
    tone: 'brand' | 'good' | 'warn' | 'bad' | 'muted'
  }[]
  triggers: readonly {
    char: string
    options: (query: string) => readonly { id: string; label: string }[]
    onPick: (option: { id: string; label: string }, range: { start: number; end: number }) => string
  }[]
}

export const requiresSmartInput = (
  c: CalledSmartInput,
): Pick<SmartInputProps, 'value' | 'onValueChange' | 'aria-label' | 'tokens' | 'triggers'> => c

// basalt:guard closed
// @ts-expect-error a field with no name: a screen reader announces nothing for it
export const unnamed: SmartInputProps = { value: '', onValueChange: () => undefined }

// @ts-expect-error a tone is a status or brand tint, never a color
export const painted: SmartInputProps['tokens'] = [{ start: 0, end: 1, tone: 'red' }]
