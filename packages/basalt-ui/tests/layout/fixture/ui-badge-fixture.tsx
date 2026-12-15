/**
 * The `ui-badge` fixture: every `Badge` tone, `CountBadge` form and `DeltaBadge` tone on the page
 * ground and inside a `Card`, no shell and no provider. The entry `ui-badge.browser.test.ts` bundles;
 * the harness is told to "mount" it by a no-op `window.basaltMountFixture`.
 *
 * Probes, each carrying a `data-testid`: `ui-badge-page` and `ui-badge-card` hold the chips on that ground.
 */
import { createRoot } from 'react-dom/client'
import { Badge, CountBadge, DeltaBadge } from '../../../src/ui/badge'
import { Card } from '../../../src/ui/card'

const TONES = ['neutral', 'accent', 'good', 'warn', 'bad', 'info'] as const

function Chips() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {TONES.map((tone) => (
        <Badge key={tone} tone={tone}>
          {`${tone} word`}
        </Badge>
      ))}
      {TONES.map((tone) => (
        <Badge key={`dot-${tone}`} tone={tone} dot>
          {`${tone} state`}
        </Badge>
      ))}
      <CountBadge count={3} />
      <CountBadge count={7} attention />
      <DeltaBadge value={4.2} polarity="up-good" />
      <DeltaBadge value={-4.2} polarity="up-good" />
      <DeltaBadge value={0} polarity="up-good" />
    </div>
  )
}

function Fixture() {
  return (
    <main className="flex flex-col gap-6 p-4 text-foreground">
      <h1 className="text-lg font-medium">Badge</h1>
      <section aria-label="Page ground" data-testid="ui-badge-page">
        <Chips />
      </section>
      <Card data-testid="ui-badge-card">
        <Chips />
      </Card>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
