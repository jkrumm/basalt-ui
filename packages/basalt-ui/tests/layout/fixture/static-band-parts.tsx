import type { ReactElement } from 'react'
import { SiteBand, SiteFacts, SiteHero, SiteHighlight, SitePhoneFrame } from '../../../src/static'
import type { SiteBandProps } from '../../../src/static/band'
import { seriesInk } from '../../../src/core/series-ink'
import { groupTokens } from '../../../src/tokens'

/** The app's own series; the test writes its sheet with `emitExtra`. */
export const SERIES = { fixture: { rooms: { light: '#ca6e00', dark: '#ca864d' } } }
const fixture = groupTokens('fixture', SERIES.fixture)

const TONES = ['canvas', 'raised', 'inverted', 'night', 'brand'] as const
const BACKDROPS = ['none', 'grid', 'dots', 'field', 'mesh'] as const

const hero = (name: string, props: Omit<SiteBandProps, 'children'>): ReactElement => (
  <SiteBand key={name} id={name} {...props}>
    <SiteHero
      title={
        <>
          Title <SiteHighlight>word</SiteHighlight>
        </>
      }
      description="Muted text"
      actions={[
        { href: '#a', label: 'Primary', primary: true },
        { href: '#b', label: 'Outline' },
      ]}
    >
      <p className="text-brand">Brand text</p>
      <p className="bg-primary text-primary-foreground">Primary ink</p>
      <p className="text-faint">Faint text</p>
      <p className="text-good">Good text</p>
      <p className="text-warn">Warn text</p>
      <p className="text-bad">Bad text</p>
      <p style={{ color: seriesInk(fixture.rooms) }}>Series figure</p>
      <div className="rounded-card bg-card-face p-4">
        <p className="text-faint">Faint on a card</p>
      </div>
    </SiteHero>
  </SiteBand>
)

/** One band per tone and backdrop, each with every ink a page may put on it. */
export function Parts(): ReactElement {
  return (
    <main>
      {TONES.flatMap((tone) =>
        BACKDROPS.map((backdrop) => hero(`${tone}-${backdrop}`, { tone, backdrop })),
      )}
      <SiteBand id="facts">
        <SiteFacts facts={[{ value: 'MIT', label: 'Licence' }]} />
      </SiteBand>
      <SiteBand id="phone" backdrop="field">
        <SitePhoneFrame>
          <div />
        </SitePhoneFrame>
      </SiteBand>
    </main>
  )
}
