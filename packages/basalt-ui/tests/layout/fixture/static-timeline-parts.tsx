import type { ReactElement } from 'react'
import { SiteDayBars, SiteDayBarsGroup, SiteTimeline } from '../../../src/static'
import type { SiteTimelinePin, SiteTimelineSpan } from '../../../src/static'

/** jkrumm.com's own timeline, as of December 2026. */
const work: SiteTimelineSpan[] = [
  { label: 'Web agencies', note: 'PHP, TYPO3', start: '2015-08', end: '2018-09' },
  { label: 'SquareTrade', note: 'Java', start: '2018-10', end: '2021-03' },
  { label: 'IU University', note: 'TypeScript, Kafka', start: '2021-04', open: true },
]
const study: SiteTimelineSpan[] = [
  { label: 'B.Sc. Computer Science', start: '2017-10', end: '2020-10' },
]
const pins: SiteTimelinePin[] = [
  { label: 'Bitcoin payments', note: 'bachelor thesis, Java', at: '2020-11', href: '#btc' },
  { label: 'Trading bot', note: 'Python', at: '2020-12', href: '#bot' },
  { label: 'Free Planning Poker', at: '2023-02', href: '#fpp' },
  { label: 'Basalt UI', at: '2025-12', href: '#basalt' },
  { label: 'RollHook', at: '2026-02', href: '#rollhook' },
  { label: 'Software Factory', at: '2026-11', href: '#factory' },
]

const dates = Array.from({ length: 90 }, (_, i) =>
  new Date(Date.UTC(2026, 2, 1 + i)).toISOString().slice(0, 10),
)

export function Parts(): ReactElement {
  return (
    <main style={{ padding: 16 }}>
      <div id="strip">
        <SiteTimeline
          label="Programming since 2015"
          locale="en-GB"
          from="2015-01"
          to="2027-01"
          lanes={[work, study]}
          pins={pins}
        />
      </div>
      <SiteDayBarsGroup>
        {['commits', 'tokens'].map((id, chart) => (
          <SiteDayBars
            key={id}
            title={id}
            locale="en-GB"
            dates={dates}
            series={[{ label: id, values: dates.map((_, i) => (i % 7) + chart + 1) }]}
            format={String}
            resting={`all ${id}`}
          />
        ))}
      </SiteDayBarsGroup>
    </main>
  )
}
