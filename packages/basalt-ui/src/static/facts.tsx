import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { seriesInk } from '../core/series-ink'
import type { GroupRef } from '../tokens/core'
import { BLOCK_FRAME } from './blocks'
import { FactSource } from './fact-source'
import type { SiteLink } from './types'

/** One checkable fact: the value, what it counts and, where it has one, the page that proves it. */
export type SiteFact = {
  value: string
  label: string
  /** The series the value reads, a `groupTokens` ref: the value alone takes its hue, at text contrast; in an `inverted`, `night` or `brand` `SiteBand` it takes the ink of the band. A page colors the figures of three series at most. */
  series?: GroupRef | undefined
  source?: SiteLink
}

/** A value past this many characters with a letter in it is a name or a phrase: it sets below the section heading. */
const WORD_LENGTH = 12

const isWord = (value: string): boolean => value.length > WORD_LENGTH && /[a-z]/i.test(value)

const valueClass = (value: string, dense: boolean, large: boolean): string => {
  if (!dense) return isWord(value) ? 'text-lg' : 'text-title'
  return large && !isWord(value) ? 'font-sans text-figure font-bold tracking-tight' : 'text-lg'
}

export type SiteFactsProps = {
  /** Three to eight facts. */
  facts: readonly SiteFact[]
  /** `dense` is a row for inside a section of your own: no block width or padding, smaller figures and labels, four then two columns as it narrows. */
  density?: 'default' | 'dense'
  /** `large` sets the figures of a `dense` row at 32px, bold, in the body face; a name or a phrase stays small. */
  valueSize?: 'default' | 'large'
  className?: string
}

/**
 * A row of facts a reader can check, set under a hero: each a large value, a label and an optional
 * link to its source. The block is its own container: two columns below 40rem, one row from there.
 * `density="dense"` holds up to eight: two columns, four from 30rem, one row from 56rem, and the last
 * of an odd count takes the whole row of two.
 *
 * @useWhen a landing page backs its opening claim with numbers the reader can verify
 * @neverWhen the figures are live data of an app (use `StatGroup`)
 * @instead StatGroup
 *
 * @example
 * <SiteFacts
 *   facts={[
 *     { value: '0 kB', label: 'script on a content page', source: { href: '/size', label: 'measured' } },
 *     { value: 'MIT', label: 'licence' },
 *     { value: '2', label: 'color schemes' },
 *   ]}
 * />
 */
export function SiteFacts({
  facts,
  density = 'default',
  valueSize = 'default',
  className,
}: SiteFactsProps): ReactElement {
  const dense = density === 'dense'
  const large = valueSize === 'large'
  return (
    <section data-slot="site-facts" className={cn('@container', className)}>
      <dl
        className={cn(
          'grid grid-cols-2',
          dense
            ? 'gap-x-5 gap-y-4 @regular:grid-cols-4 @[56rem]:auto-cols-fr @[56rem]:grid-flow-col @[56rem]:grid-cols-none'
            : cn(
                BLOCK_FRAME,
                'gap-x-6 gap-y-8 py-8 @[40rem]:auto-cols-fr @[40rem]:grid-flow-col @[40rem]:grid-cols-none',
              ),
        )}
      >
        {facts.map((fact) => (
          <div
            key={fact.label}
            className={cn(
              'flex min-w-0 flex-col',
              dense ? 'gap-0.5 odd:last:col-span-2 @regular:odd:last:col-span-1' : 'gap-1',
            )}
          >
            <dt className={cn('order-2', dense ? 'text-xs text-faint' : 'text-sm text-foreground')}>
              {fact.label}
            </dt>
            <dd
              className={cn(
                'order-1 font-head font-semibold break-words text-foreground tabular-nums',
                valueClass(fact.value, dense, large),
              )}
              style={fact.series !== undefined ? { color: seriesInk(fact.series) } : undefined}
            >
              {fact.value}
            </dd>
            {fact.source !== undefined && (
              <dd className="order-3">
                <FactSource source={fact.source} />
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  )
}
