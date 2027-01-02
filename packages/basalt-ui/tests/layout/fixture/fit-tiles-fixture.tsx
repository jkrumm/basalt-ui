/**
 * The `fit-tiles` fixture: a one-row `fit` `RowList`, tiles with dot-only statuses and three tiles
 * with short and with long figures, in a box as wide as the page. Entry of
 * `fit-tiles.layout.test.ts`, which bundles it in memory.
 */
import { createRoot } from 'react-dom/client'
import { RowList } from '../../../src/cards/row-list'
import { StatCell } from '../../../src/cards/stat-cell'
import { StatGroup } from '../../../src/cards/stat-group'

;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')

createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingInline: 8 }}>
    <div data-testid="list">
      <RowList
        bare
        title="News"
        bodyRows="fit"
        separator="hairline"
        items={[{ key: 'a', label: 'Nothing new since yesterday' }]}
      />
    </div>
    <div data-testid="short">
      <StatGroup variant="tiles" label="Runs">
        <StatCell
          title="Builds"
          value={128}
          status={{ tone: 'good', label: 'Success', labelHidden: true }}
        />
        <StatCell
          title="Notices"
          value={7}
          status={{ tone: 'info', label: 'Info', labelHidden: true }}
        />
        <StatCell
          title="Waiting"
          value={99}
          unit="%"
          status={{ tone: 'neutral', label: 'Neutral', labelHidden: true }}
        />
      </StatGroup>
    </div>
    <div data-testid="wide">
      <StatGroup variant="tiles" label="Totals">
        <StatCell title="Visits" value={1_234_567} />
        <StatCell title="Pages" value={42} />
        <StatCell title="Errors" value={3} />
      </StatGroup>
    </div>
    <div data-testid="long">
      <StatGroup variant="tiles" label="Traffic">
        <StatCell title="Requests" value={12_345_678} />
        <StatCell title="Median" value={1740} unit="ms" />
        <StatCell title="Errors" value={3} />
      </StatGroup>
    </div>
  </div>,
)
