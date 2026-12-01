import { Fragment, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import { Kbd, useKeyNames } from '../ui/kbd'
import { chordKeys, isApplePlatform, parseChordSequence } from './chord'
import type { Chord, KeyPlatform } from './chord'

const subscribe = (): (() => void) => () => undefined
const platformNow = (): KeyPlatform => (isApplePlatform() ? 'apple' : 'other')

/** The platform keys are drawn for. The server and the first client render say `other`, so hydration matches. */
export const useKeyPlatform = (): KeyPlatform =>
  useSyncExternalStore(subscribe, platformNow, () => 'other')

/**
 * The keys of a chord or a sequence: one `Kbd` per key in the platform's order and glyphs, `then`
 * between the steps of a sequence. Takes parsed `steps` or the `chord` string as declared.
 */
export function ChordKeys(
  props: { steps: readonly Chord[]; chord?: never } | { chord: string; steps?: never },
): ReactElement {
  const platform = useKeyPlatform()
  const names = useKeyNames()
  const steps = props.steps ?? parseChordSequence(props.chord)
  return (
    <span data-slot="chord-keys" className="flex shrink-0 items-center gap-1">
      {steps.map((step, index) => (
        <Fragment key={index}>
          {index > 0 && <span className="text-xs text-faint">{names.between}</span>}
          {chordKeys(step, platform, names).map((key) => (
            <Kbd key={key}>{key}</Kbd>
          ))}
        </Fragment>
      ))}
    </span>
  )
}
