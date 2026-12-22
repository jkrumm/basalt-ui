import { createRoot } from 'react-dom/client'
import { RowList } from '../../../src/cards/row-list'
import { useChartFocus } from '../../../src/charts'
import { MiniBars } from '../../../src/core/spark/mini-bars'
import { PageSummary } from '../../../src/page/page-summary'

const ITEMS = Array.from({ length: 25 }, (_, i) => ({ label: `deploy ${i + 1}`, value: `${i} d` }))

function Fixture() {
  const focus = useChartFocus(ITEMS, { announce: (item) => item.label })
  return (
    <main style={{ display: 'flex', flexDirection: 'column', gap: 24, padding: 16 }}>
      <PageSummary
        phase={{
          tag: 'error',
          message: 'The deploy service did not answer within 30 seconds.',
          retry: () => {},
        }}
        facts={[]}
      />
      <MiniBars
        form="capsules"
        height={50}
        sentence="Last 3 runs: 1 failed"
        points={[
          { value: 9, tone: 'good' },
          { value: 30, tone: 'bad' },
          { value: 12, tone: 'good' },
          { value: 1, tone: 'bad' },
        ]}
      />
      <RowList
        title="Deploys"
        items={ITEMS}
        bodyRows={5}
        focus={{ focus, id: (item: { label: string }) => item.label }}
      />
      <RowList title="Deploys" items={[]} phase={{ tag: 'error', retry: () => {} }} />
    </main>
  )
}

;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(document.getElementById('root')!).render(<Fixture />)
