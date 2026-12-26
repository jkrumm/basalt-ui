/**
 * `Page fill="last"` in a scrollport as `AppShell` draws one (a grid row, `min-h-0 overflow-auto`).
 * The URL hash picks the last block: a `ChartCard`, the same under a `Section`, or a hand-built row
 * of a sidebar and a card whose canvas takes the height. The `-live` blocks put a focus's live region
 * after a card, or after the row, which has no height of its own. A popup's focus guard follows the block.
 */
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { useChartFocus } from '../../../src/charts/focus'
import { ChartCard } from '../../../src/charts/parts/chart-card'
import { Lines } from '../../../src/charts/parts/lines'
import { Page } from '../../../src/page/page'
import { Section } from '../../../src/page/section'
import { Card, CardBand, CardPhase, Inset } from '../../../src/ui/card'

const rows = Array.from({ length: 30 }, (_, i) => ({ t: i, v: 100 + (i % 7) * 9 }))

const chart = (
  <ChartCard
    title="Price"
    height="fill"
    chart={(box) => (
      <Lines
        label="Price per day"
        data={rows}
        x={{ value: (d) => d.t }}
        series={[
          {
            key: 'v',
            mark: 'line',
            label: 'Price',
            y: (d) => d.v,
            color: { light: '#000', dark: '#fff' },
          },
        ]}
        height={box.height}
      />
    )}
  />
)

const handBuilt = (
  <div className="flex min-w-0 flex-col gap-3 @wide:flex-row">
    <div className="@wide:w-60">Sidebar</div>
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      <p>Plan line</p>
      <Card flush className="flex-1">
        <CardBand title="Depot" />
        <Inset className="flex flex-1 flex-col">
          <CardPhase className="flex flex-col">
            <div className="relative min-h-64 flex-1">
              <div data-testid="canvas" className="absolute inset-0" />
            </div>
            <div>Toolbar</div>
          </CardPhase>
        </Inset>
      </Card>
    </div>
  </div>
)

/** A block with its focus's live region after it, as a fragment renders `{focus.live}`. */
function Live({ block }: { block: ReactElement }): ReactElement {
  const focus = useChartFocus(rows, { announce: (d) => String(d.v) })
  return (
    <>
      {block}
      {focus.live}
    </>
  )
}

const BLOCKS: Record<string, ReactElement> = {
  chart,
  section: <Section title="History">{chart}</Section>,
  built: handBuilt,
  live: <Live block={chart} />,
  'built-live': <Live block={handBuilt} />,
  'section-built-live': (
    <Section title="History">
      <Live block={handBuilt} />
    </Section>
  ),
}

function App({ block }: { block: string }): ReactElement {
  return (
    <div className="grid h-svh grid-rows-[3rem_minmax(0,1fr)]">
      <header>Header</header>
      <div data-testid="main" className="min-h-0 min-w-0 overflow-auto">
        <Page fill="last">
          <div>View tabs</div>
          <p>Plan line</p>
          {BLOCKS[block]}
          <span aria-hidden="true" className="sr-only" />
        </Page>
      </div>
    </div>
  )
}

;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {
    const root = createRoot(document.getElementById('root')!)
    const draw = (): void => {
      const block = location.hash.slice(1) || 'chart'
      root.render(<App key={block} block={block} />)
      document.body.dataset['block'] = block
    }
    window.addEventListener('hashchange', draw)
    draw()
  }
