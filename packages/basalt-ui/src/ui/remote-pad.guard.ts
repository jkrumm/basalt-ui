import type { RemotePadProps } from './remote-pad'

/**
 * Hand-authored guard for `remote-pad` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject. The guard pins the props a caller binds.
 */

// basalt:guard requires
type CalledKey = { key: string; label: string; repeat?: boolean }
type CalledRemotePad = {
  dpad: Record<'up' | 'left' | 'select' | 'right' | 'down', CalledKey>
  rows?: readonly (readonly CalledKey[])[]
  onKey: (key: string) => void
  disabled?: boolean
  'aria-label': string
}

export const requiresRemotePad = (
  c: CalledRemotePad,
): Pick<RemotePadProps, 'dpad' | 'rows' | 'onKey' | 'disabled' | 'aria-label'> => c

// basalt:guard closed
// @ts-expect-error a key is named: an icon alone has no accessible name
export const nameless: RemotePadProps['dpad']['up'] = { key: 'up' }
