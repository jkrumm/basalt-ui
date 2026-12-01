/**
 * The tiles region of a frame: one pressable tile per option of a filter, each a toned badge, its count,
 * the share of the total as a number and the shipped meter, and a note at the top end. Kept apart from
 * `frame-regions.tsx` because the meter is a Base UI part and `./charts` draws the regions of that file.
 *
 * Every tile declares its slot in every phase: while the frame loads a count and the share are bars, once
 * it failed or came back empty they are dashes, and the label stays, so the frame never moves between phases.
 */
import type { ReactElement } from 'react'
import { Badge } from '../ui/badge'
import { Meter } from '../ui/meter'
import { cn } from './cn'
import { useFormat } from './format'
import { BAR, Value } from './frame-regions'
import type { RegionPhase } from './frame-regions'
import type { FrameTiles } from './phase'

/**
 * The tiles region: a row of toggle buttons from the regular class up, two columns below it. A tile draws
 * no ring at rest, since it sits on the frame's inset and a ringed box there is a card in a card (rubric
 * Craft 4): it takes the hover ground under the pointer and, pressed, the hover ground and an ink edge. A pressed
 * tile reads `aria-pressed`; pressing it again clears the filter. The share is each count over the sum of
 * the counts, so a multi facet whose rows carry several values shares by value, not by row.
 */
export function FrameTilesRow({
  tiles,
  phase = 'other',
}: {
  tiles: FrameTiles
  phase?: RegionPhase
}): ReactElement {
  const format = useFormat()
  const [pressed, toggle] = tiles.useValue()
  const ready = phase === 'other'
  const labelAt = tiles.labelAt
  const options =
    labelAt === undefined
      ? tiles.options
      : tiles.options.map((option) => ({ ...option, label: labelAt(option.value, format.locale) }))
  const total = tiles.options.reduce((sum, option) => sum + (option.count ?? 0), 0)
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a fieldset brings a legend and a box model that fight the tile grid
      role="group"
      aria-label={tiles.label}
      data-slot="card-tiles"
      data-phase={ready ? undefined : phase}
      className="grid grid-cols-2 gap-2 px-(--basalt-card-region-x) py-3 @regular:auto-cols-fr @regular:grid-flow-col @regular:grid-cols-none"
    >
      {options.map((option) => {
        const share = option.count === undefined ? null : total > 0 ? option.count / total : 0
        return (
          <button
            key={option.value}
            type="button"
            data-slot="card-tile"
            data-value={option.value}
            aria-pressed={pressed.includes(option.value)}
            onClick={() => toggle(option.value)}
            className={cn(
              'flex min-w-0 flex-col gap-1.5 rounded-ctrl border border-transparent bg-transparent p-3 text-start focus-ring',
              'hover:bg-selected aria-pressed:border-foreground aria-pressed:bg-selected',
            )}
          >
            <span className="flex min-h-5 min-w-0 items-center justify-between gap-2">
              <Badge tone={option.tone} dot>
                {option.label}
              </Badge>
              {ready && option.note !== undefined && (
                <span data-slot="tile-note" className="truncate text-xs text-muted-foreground">
                  {option.note}
                </span>
              )}
            </span>
            <span
              data-slot="tile-count"
              data-basalt-figure=""
              className={cn(
                'h-7 text-lg font-semibold tabular-nums',
                !ready || option.count === undefined ? 'text-muted-foreground' : 'text-foreground',
              )}
            >
              <Value value={option.count ?? '–'} phase={phase} bar="h-5 w-10" />
            </span>
            {phase === 'loading' ? (
              <span aria-hidden="true" className="flex h-7 flex-col gap-1">
                <span className={cn(BAR, 'block h-2 w-full')} />
                <span className={cn(BAR, 'block h-3 w-8 self-end')} />
              </span>
            ) : (
              <Meter
                sentence={option.label}
                value={ready ? share : null}
                max={1}
                tone={option.tone}
                format={(fraction) => format.percent(fraction)}
              />
            )}
          </button>
        )
      })}
    </div>
  )
}
