/**
 * The `order-graph` fixture: a plan of 5, one of 17 and one of 98 steps, each as an `OrderGraph` in a
 * box of 1550, 1140, 700 and 358 px. The plans are generated (seeded, no clock): long names, a
 * detail on some, waits that skip columns, implied waits, steps with none and, in the large plan,
 * chapters. Probes: `og-<steps>-<width>`.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { OrderGraph } from '../../src/cards/order-graph'

type Step = { id: string; name: string; detail?: string; chapter?: string; waitsOn: string[] }

const VERBS = ['Move', 'Read', 'Draw', 'Retire', 'Guard', 'Measure', 'Name', 'Cut over']
const THINGS = [
  'the billing export to the new cluster',
  'every chat of a product',
  'the order of a plan',
  'the old queue',
  'a lane per cause on one time axis',
  'the figures of the last week',
  'what waits for his answer',
  'the writing box',
]
const CHAPTERS = ['Ground', 'The frame', 'App core', 'Charts', 'The chat', 'Old reads']

function plan(count: number): Step[] {
  let seed = count
  const rnd = (n: number): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return Math.floor((seed / 2147483648) * n)
  }
  return Array.from({ length: count }, (_, i) => {
    const part = Math.floor((i / count) * CHAPTERS.length)
    // The last few wait for nothing and hold nothing back.
    const loose = i >= count - Math.max(1, Math.floor(count / 8))
    const near = Math.max(0, i - 1 - rnd(3))
    const waits = i === 0 || loose ? [] : [`s${near}`]
    if (!loose && i > 3 && rnd(3) === 0) waits.push(`s${rnd(i - 2)}`)
    return {
      id: `s${i}`,
      name: `${VERBS[rnd(VERBS.length)]} ${THINGS[rnd(THINGS.length)]} (${i + 1})`,
      ...(rnd(5) === 0 && { detail: 'Starts two days after it' }),
      ...(count > 40 && { chapter: CHAPTERS[part] ?? 'Ground' }),
      waitsOn: waits,
    }
  })
}

function Plan({ count, width }: { count: number; width: number }): ReactElement {
  const steps = plan(count)
  return (
    <div data-testid={`og-${count}-${width}`} style={{ width, maxWidth: '100%' }}>
      <OrderGraph
        label={`Plan of ${count} steps`}
        nodes={steps}
        getId={(s) => s.id}
        waitsOn={(s) =>
          s.waitsOn.map((id, i) =>
            i === 0 && Number(s.id.slice(1)) % 4 === 3 ? { id, note: '7 days later' } : id,
          )
        }
        step={(s) => ({ name: s.name, detail: s.detail, chapter: s.chapter })}
        onPress={() => {}}
      />
    </div>
  )
}

;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(document.getElementById('root') as HTMLElement).render(
  <div className="flex flex-col gap-16 p-4">
    {[5, 17, 98].flatMap((count) =>
      [1550, 1140, 700, 358].map((width) => (
        <Plan key={`${count}-${width}`} count={count} width={width} />
      )),
    )}
  </div>,
)
