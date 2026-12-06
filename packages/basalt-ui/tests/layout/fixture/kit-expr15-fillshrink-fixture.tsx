/**
 * A `height="fill"` Bars in a flex column item that shrinks after mount (Issue 5214): the chart
 * redraws at the item's height. Two columns: one with a definite height, one that is only capped
 * (`max-height`), each with the chart's item (`flex: 1 1 0`, floor 72 px) above a sibling that
 * grows from nothing to 220 px on `window.growSiblings()`. Entry of `kit-expr15-fillshrink.layout.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { Bars } from '../../../src/charts/parts/bars'

const ROWS = Array.from({ length: 7 }, (_, i) => ({ day: `D${i}`, n: 3 + ((i * 5) % 7) }))
const color = { light: 'var(--basalt-chart-1)', dark: 'var(--basalt-chart-1)' }

const COLUMN = { display: 'flex', flexDirection: 'column', inlineSize: 360 } as const

function Chart(): ReactElement {
  return (
    <Bars
      label="Votes"
      data={ROWS}
      height="fill"
      axes="x"
      tooltip={false}
      x={{ value: (d) => d.day }}
      series={[{ mark: 'bar', key: 'n', label: 'Votes', color, y: (d) => d.n }]}
    />
  )
}

function Column(props: { id: string; grown: boolean; capped: boolean }): ReactElement {
  return (
    <div
      data-testid={props.id}
      style={{ ...COLUMN, ...(props.capped ? { maxBlockSize: 300 } : { blockSize: 300 }) }}
    >
      <div data-testid={`${props.id}-item`} style={{ flex: '1 1 0', minBlockSize: 72 }}>
        <Chart />
      </div>
      <div style={{ blockSize: props.grown ? 220 : 0 }} />
    </div>
  )
}

function Fixture(): ReactElement {
  const [grown, setGrown] = useState(false)
  useEffect(() => {
    ;(window as unknown as { growSiblings: () => void }).growSiblings = () => setGrown(true)
  }, [])
  return (
    <main className="flex gap-4 p-4">
      <Column id="definite" grown={grown} capped={false} />
      <Column id="capped" grown={grown} capped />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
