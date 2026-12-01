/**
 * The frame kit: the regions every shipped frame draws, for a frame built by hand from `Card flush`,
 * `CardBand` (the head, with its actions and menu) and `Inset` (`basalt-ui/ui/card`), so it reads as a
 * shipped one. The legend rides on `CardFooter`. Each part is
 * typed data, never a node or a class; each takes the frame's phase, so its loading, empty and error
 * frames keep the ready height.
 */
import type { ReactElement } from 'react'
import { FigureRow } from '../core/frame-figure'
import { FrameFooterRow, FrameLegend, FrameStripRow, FrameTabsRow } from '../core/frame-regions'
import type { RegionPhase } from '../core/frame-regions'
import type { FrameFigure, FrameFooter, FrameStrip, FrameTabs, LegendEntry } from '../core/phase'

/**
 * Counted tabs at the top of a hand-built frame's inset, bound to an enum handle through `frameTabs`.
 *
 * @useWhen a hand-built frame's body is one list split by a status the reader switches between
 * @neverWhen the frame is a DataPanel or a ChartCard (pass `tabs`) or the tabs switch the page (`ViewTabs`)
 * @instead ViewTabs, DataPanel
 * @example
 * <Inset><CardTabs tabs={frameTabs(spec(store.field.status, 'Status', { facets }))} />…</Inset>
 */
export function CardTabs({ tabs, phase }: { tabs: FrameTabs; phase?: RegionPhase }): ReactElement {
  return (
    <div className="-mx-(--basalt-card-region-x) -mt-3 mb-3 border-b border-border">
      <FrameTabsRow tabs={tabs} {...(phase !== undefined && { phase })} />
    </div>
  )
}

/**
 * A stat strip inside a hand-built frame's inset, hairline-divided, edge to edge.
 *
 * @useWhen a hand-built frame states two or more headline stats beside its body
 * @neverWhen the frame is a DataPanel or a ChartCard (pass `strip`) or the stats stand alone on the page (`StatGroup`)
 * @instead StatGroup, DataPanel
 * @example
 * <CardStrip stats={[{ label: 'Spend', value: '$643.6K' }, { label: 'Sales', value: 2488 }]} phase="other" />
 */
export function CardStrip({
  stats,
  phase,
}: {
  stats: FrameStrip
  phase?: RegionPhase
}): ReactElement {
  return (
    <div className="-mx-(--basalt-card-region-x) border-y border-border first:-mt-3 first:border-t-0 last:-mb-3 last:border-b-0">
      <FrameStripRow stats={stats} {...(phase !== undefined && { phase })} />
    </div>
  )
}

/**
 * The headline figure of a hand-built frame: label, value with unit and delta, readout line and facts.
 *
 * @useWhen a hand-built frame leads with one figure the way a ChartCard does
 * @neverWhen the frame is a ChartCard (pass `figure`) or a StatCard (its own figure)
 * @instead ChartCard, StatCard
 * @example
 * <CardFigure figure={{ label: 'Lowest ask', value: '2.418', unit: 'ETH' }} />
 */
export function CardFigure({
  figure,
  phase = 'other',
}: {
  figure: FrameFigure
  phase?: RegionPhase
}): ReactElement {
  return (
    <FigureRow
      figure={figure}
      loading={phase === 'loading'}
      failed={phase === 'error'}
      blank={phase === 'error' || phase === 'empty'}
    />
  )
}

/**
 * The footer on a hand-built frame's shell: two facts, or a status line with one fact at its end.
 *
 * @useWhen a hand-built frame closes with its source, its time or a count of what it shows
 * @neverWhen the frame is shipped (pass `footer`) or the text is the frame's headline
 * @instead FootFacts, ChartCard, StatCard
 * @example
 * <CardFooter footer={{ line: ['Showing 18 of 18', '2 muted'], end: { label: 'Evaluated', value: '14:20' } }} />
 */
export function CardFooter({
  footer,
  legend,
  phase,
}: {
  footer: FrameFooter
  /** A legend on the footer's start side: one swatch, label and value per entry. */
  legend?: readonly LegendEntry[] | undefined
  phase?: RegionPhase
}): ReactElement | null {
  return (
    <FrameFooterRow
      slot="card"
      footer={footer}
      {...(phase !== undefined && { phase })}
      legend={
        legend === undefined ? undefined : (
          <FrameLegend entries={legend} inline {...(phase !== undefined && { phase })} />
        )
      }
    />
  )
}

/** Every `data-slot` the kit renders. */
export const frameKitParts = [
  'card-tiles',
  'card-tile',
  'tile-count',
  'card-tabs',
  'tab-count',
  'card-strip',
  'card-strip-stat',
  'chart-figure',
  'data-panel-legend',
  'card-footer',
] as const
