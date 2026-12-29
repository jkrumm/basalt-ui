import { cva } from 'class-variance-authority'
import type { FocusEvent, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { isStatRow } from '../core/stat-row'
import { ScrollArea } from '../ui/scroll-area'

/**
 * No card stranded under a fuller row, for a container-tier grid of 3 to 8 cards: it takes the most
 * columns that fit and leave no remainder of one (3 cards: 3 or 1; 4: 4, 2 or 1; 5: 5, 3 or 1). Each class counts the
 * grid's own children and sets the track: for every allowed column count `k` the track is a `k`th of
 * the row when `k` tracks of the tier fit and the whole row when they do not, and `min()` picks the
 * largest that fits; the factor turns the smallest layout-unit excess into more than any row. Tailwind
 * reads literals, so the six are written out. A bigger grid is a catalogue
 * and keeps its tracks.
 */
const NO_LONE_CARD = [
  'has-[>:nth-child(3_of_:not([popover])):nth-last-child(1_of_:not([popover]))]:[--basalt-card-grid-track:min(100%,max((100%_-_2*var(--basalt-card-grid-gap))/3_-_1px,(3*var(--basalt-card-grid-min)_+_2*var(--basalt-card-grid-gap)_-_100%)*999999))]',
  'has-[>:nth-child(4_of_:not([popover])):nth-last-child(1_of_:not([popover]))]:[--basalt-card-grid-track:min(100%,max((100%_-_1*var(--basalt-card-grid-gap))/2_-_1px,(2*var(--basalt-card-grid-min)_+_1*var(--basalt-card-grid-gap)_-_100%)*999999),max((100%_-_3*var(--basalt-card-grid-gap))/4_-_1px,(4*var(--basalt-card-grid-min)_+_3*var(--basalt-card-grid-gap)_-_100%)*999999))]',
  'has-[>:nth-child(5_of_:not([popover])):nth-last-child(1_of_:not([popover]))]:[--basalt-card-grid-track:min(100%,max((100%_-_2*var(--basalt-card-grid-gap))/3_-_1px,(3*var(--basalt-card-grid-min)_+_2*var(--basalt-card-grid-gap)_-_100%)*999999),max((100%_-_4*var(--basalt-card-grid-gap))/5_-_1px,(5*var(--basalt-card-grid-min)_+_4*var(--basalt-card-grid-gap)_-_100%)*999999))]',
  'has-[>:nth-child(6_of_:not([popover])):nth-last-child(1_of_:not([popover]))]:[--basalt-card-grid-track:min(100%,max((100%_-_1*var(--basalt-card-grid-gap))/2_-_1px,(2*var(--basalt-card-grid-min)_+_1*var(--basalt-card-grid-gap)_-_100%)*999999),max((100%_-_2*var(--basalt-card-grid-gap))/3_-_1px,(3*var(--basalt-card-grid-min)_+_2*var(--basalt-card-grid-gap)_-_100%)*999999),max((100%_-_3*var(--basalt-card-grid-gap))/4_-_1px,(4*var(--basalt-card-grid-min)_+_3*var(--basalt-card-grid-gap)_-_100%)*999999),max((100%_-_5*var(--basalt-card-grid-gap))/6_-_1px,(6*var(--basalt-card-grid-min)_+_5*var(--basalt-card-grid-gap)_-_100%)*999999))]',
  'has-[>:nth-child(7_of_:not([popover])):nth-last-child(1_of_:not([popover]))]:[--basalt-card-grid-track:min(100%,max((100%_-_3*var(--basalt-card-grid-gap))/4_-_1px,(4*var(--basalt-card-grid-min)_+_3*var(--basalt-card-grid-gap)_-_100%)*999999),max((100%_-_4*var(--basalt-card-grid-gap))/5_-_1px,(5*var(--basalt-card-grid-min)_+_4*var(--basalt-card-grid-gap)_-_100%)*999999),max((100%_-_6*var(--basalt-card-grid-gap))/7_-_1px,(7*var(--basalt-card-grid-min)_+_6*var(--basalt-card-grid-gap)_-_100%)*999999))]',
  'has-[>:nth-child(8_of_:not([popover])):nth-last-child(1_of_:not([popover]))]:[--basalt-card-grid-track:min(100%,max((100%_-_1*var(--basalt-card-grid-gap))/2_-_1px,(2*var(--basalt-card-grid-min)_+_1*var(--basalt-card-grid-gap)_-_100%)*999999),max((100%_-_2*var(--basalt-card-grid-gap))/3_-_1px,(3*var(--basalt-card-grid-min)_+_2*var(--basalt-card-grid-gap)_-_100%)*999999),max((100%_-_3*var(--basalt-card-grid-gap))/4_-_1px,(4*var(--basalt-card-grid-min)_+_3*var(--basalt-card-grid-gap)_-_100%)*999999),max((100%_-_4*var(--basalt-card-grid-gap))/5_-_1px,(5*var(--basalt-card-grid-min)_+_4*var(--basalt-card-grid-gap)_-_100%)*999999),max((100%_-_5*var(--basalt-card-grid-gap))/6_-_1px,(6*var(--basalt-card-grid-min)_+_5*var(--basalt-card-grid-gap)_-_100%)*999999),max((100%_-_7*var(--basalt-card-grid-gap))/8_-_1px,(8*var(--basalt-card-grid-min)_+_7*var(--basalt-card-grid-gap)_-_100%)*999999))]',
]

/** The grid and its gap, written once: the track math of `NO_LONE_CARD` reads the same value. */
const GRID = 'grid min-w-0 [--basalt-card-grid-gap:--spacing(3)] gap-(--basalt-card-grid-gap)'

/** The tracks of a container tier: `--basalt-card-grid-track` is reset per grid, so none inherits it. */
const TIER = [
  '[--basalt-card-grid-track:min(100%,var(--basalt-card-grid-min))]',
  'grid-cols-[repeat(auto-fit,minmax(var(--basalt-card-grid-track),1fr))]',
  ...NO_LONE_CARD,
]

/**
 * The `CardGrid` cva table: equal tracks that are at least `min` wide and share the row (`auto-fit`: a
 * row of fewer cards than it has tracks collapses the empty ones), so the column count follows the
 * grid's own width and no breakpoint is read; on a container tier 3 to 8 cards never strand one under a
 * fuller row.
 * `min` is a container tier (`narrow` 15rem, `regular` 30rem, `wide` 50rem), `tile` (9rem, three
 * fifths of `narrow`: two image cards on a phone) or `list` (20rem, four thirds of `narrow`: four
 * lists across a 1800 px page, two on a tablet), and `min(100%, ...)` lets one track shrink below the
 * tier on a container narrower than it, so the grid never overflows. `tile` and `list` are
 * `auto-fill`: empty tracks stay, so one search result, a catalogue's last row or a band with two of
 * its seven categories keeps its track's width instead of growing to the page's width.
 *
 * @example
 * cardGridVariants({ min: 'regular' }) // class string for a hand-built grid
 */
export const cardGridVariants = cva(GRID, {
  variants: {
    min: {
      tile: 'grid-cols-[repeat(auto-fill,minmax(min(100%,calc(var(--container-narrow)*0.6)),1fr))]',
      list: 'grid-cols-[repeat(auto-fill,minmax(min(100%,calc(var(--container-narrow)*4/3)),1fr))]',
      narrow: ['[--basalt-card-grid-min:var(--container-narrow)]', ...TIER],
      regular: ['[--basalt-card-grid-min:var(--container-regular)]', ...TIER],
      wide: ['[--basalt-card-grid-min:var(--container-wide)]', ...TIER],
    },
  },
  defaultVariants: { min: 'narrow' },
})

/**
 * The stat row's scrollport (`shrink-0`: in a column page `min-h-0` would squeeze it under its cards and clip them): the padding and negative margin keep each card's ring and shadow inside
 * the box the scroller clips. Below `regular` it snaps (the cards are `ROW`'s); from `regular` the
 * scroller's content wrapper is the page-wide grid again and nothing scrolls.
 */
const SCROLL =
  '-m-1 shrink-0 p-1 @max-regular:snap-x @max-regular:snap-mandatory @max-regular:scroll-px-1 @regular:[&>div]:w-auto'

/** Below `regular`: one line, each card 85% of the container so the next one's edge shows. */
const ROW =
  '@max-regular:flex @max-regular:[&>*:not([popover])]:w-[85cqw] @max-regular:[&>*:not([popover])]:shrink-0 @max-regular:[&>*:not([popover])]:snap-start'

/**
 * The uneven row: one column, and from `wide` a lead and a side on tracks of the written ratio. The
 * first child spans the lead's tracks, the last the side's.
 */
const SPLIT = {
  '2:1': '@wide:grid-cols-3 @wide:[&>:nth-child(1_of_:not([popover]))]:col-span-2',
  '3:2':
    '@wide:grid-cols-5 @wide:[&>:nth-child(1_of_:not([popover]))]:col-span-3 @wide:[&>:nth-last-child(1_of_:not([popover]))]:col-span-2',
}

type EqualTracks = {
  split?: never
  /**
   * The narrowest a card may get. A container tier, never a column count. `tile` is for image cards
   * (a catalogue of covers): two on a phone. `list` is for cards that each hold a list (a band of
   * categories): four across a 1800 px page, two on a tablet. With both, a short row keeps the track's
   * width. Default `narrow`.
   */
  min?: 'tile' | 'narrow' | 'list' | 'regular' | 'wide'
  /**
   * What a row of stat cards does in a container narrower than `regular`: `scroll` lays the cards
   * on one line that scrolls sideways with snap points, one card and the next one's edge per screen;
   * `stack` keeps the tracks. Default `scroll` for a grid of only stat cards, `stack` for any other
   * (a chart card is a plot and does not scroll).
   */
  narrow?: 'stack' | 'scroll'
}

type UnevenRow = {
  /**
   * A lead and a side on one row, `2:1` or `3:2` as wide, stacked while the grid is narrower than
   * `wide`. Takes two children, the lead first and the side second; a side of two cards is one
   * wrapper element (`<div className="flex min-w-0 flex-col gap-3">`). No `min` or `narrow` beside it.
   */
  split: '2:1' | '3:2'
  min?: never
  narrow?: never
}

export type CardGridProps = (EqualTracks | UnevenRow) & { children?: ReactNode }

/**
 * A keyboard stop on a card brings the whole card into view. The browser's own focus scroll leaves a
 * stretched card target (`StatCard`) mostly off-screen: it counts the 34 px edge as seen.
 */
function revealCard(event: FocusEvent<HTMLElement>): void {
  const card = event.target.closest('[data-slot="stat-card"]')
  if (card !== null && event.currentTarget.contains(card)) {
    card.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
}

/**
 * A grid of cards that decides its columns from its own width: every track is at least `min` wide
 * and the tracks share the row. There is no column count and no breakpoint to choose, so the same
 * grid reads right in a phone column, a docked aside and a 1440 page. The cards of one row end on one
 * line. Except with `min="tile"` and `min="list"`, 3 to 8 cards never strand one under a fuller row: three are three
 * across or one per row, and where no count fits each card takes its own row. The count is of
 * children, so a child spanning columns is outside this rule.
 * Cards that each hold a list take `min="list"`: four across a 1800 px page, two on a tablet, and a
 * short row keeps the track's width. Image cards take `min="tile"`,
 * two to a phone row, and hold their loading height with `<Skeleton ratio={1} />` for the cover.
 * Where one card leads, `split` gives it two thirds (`2:1`) or three fifths (`3:2`) of the row instead.
 *
 * @useWhen cards of one kind sit side by side and the column count should follow the space they get
 * @neverWhen each section has its own width or sequence, say from data (use `SectionGrid`), or the page is a plain stack (compose it with `Section`s)
 * @instead SectionGrid, Section
 *
 * @example
 * <CardGrid min="regular">
 *   <ChartCard title="Latency" chart={...} />
 *   <ChartCard title="Errors" chart={...} />
 * </CardGrid>
 * <CardGrid min="tile">{albums.map((album) => <AlbumCard key={album.id} album={album} />)}</CardGrid>
 * <CardGrid split="2:1">
 *   <ChartCard title="This month" chart={...} />
 *   <Card>...</Card>
 * </CardGrid>
 */
export function CardGrid({ min, narrow, split, children }: CardGridProps): ReactElement {
  if (split !== undefined) {
    // Its own container, so the row stacks by the grid's width in an aside as on a page.
    return (
      <div className="@container min-w-0">
        <div
          data-slot="card-grid"
          className={cn(
            GRID,
            '[--basalt-card-grid-gap:var(--basalt-page-split-gap,--spacing(3))]',
            'grid-cols-1 [&>*:not([popover])]:min-w-0',
            SPLIT[split],
          )}
        >
          {children}
        </div>
      </div>
    )
  }
  if ((narrow ?? (isStatRow(children) ? 'scroll' : 'stack')) === 'stack') {
    return (
      <div data-slot="card-grid" className={cn(cardGridVariants({ min }))}>
        {children}
      </div>
    )
  }
  return (
    <ScrollArea orientation="horizontal" className={SCROLL} onFocus={revealCard}>
      <div
        data-slot="card-grid"
        data-narrow="scroll"
        className={cn(cardGridVariants({ min }), ROW)}
      >
        {children}
      </div>
    </ScrollArea>
  )
}
