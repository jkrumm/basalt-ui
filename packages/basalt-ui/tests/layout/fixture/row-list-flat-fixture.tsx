/**
 * The `row-list-flat` fixture: a flat `RowList` of three rows, loading and loaded, at each height in
 * a 900 px and a 400 px box. Entry of `row-list-flat.layout.test.ts`, which bundles it in memory.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { RowList } from '../../../src/cards/row-list'
import { Meter } from '../../../src/ui/meter'
import type { RowListItem } from '../../../src/cards/row-list'
import type { RowSize } from '../../../src/cards/row-list-flat'

const Dot = ({ size }: { size?: number | string }): ReactElement => (
  <svg width={size} height={size} viewBox="0 0 16 16">
    <circle cx="8" cy="8" r="4" fill="currentColor" />
  </svg>
)

const ITEMS: readonly RowListItem[] = [
  'Mailbox filter',
  'Drafts have their own tab',
  'A name that is as long as a name gets before a reader gives up',
].map((label) => ({
  label,
  detail: 'Writes the test for two filters and then the next one after that',
  sign: { icon: Dot, label: 'building' },
  place: 'Argo',
  seat: 'Sonnet, medium',
  value: '12 min',
  onClick: () => {},
}))

const LONG =
  'Unlock the mini console and stay connected until every waiting job has run through to its end'

const ACTS: readonly RowListItem[] = [
  {
    label: LONG,
    labelLines: 2,
    detail: 'Native Lab. The app stays off your iPhone until then.',
    value: 'takes 10 min',
    href: '#x',
  },
]

const ONE_LINE: readonly RowListItem[] = ITEMS.map(({ label }, i) => ({
  label,
  sign: { icon: Dot, label: 'building' },
  value: '12 min',
  // One row has a chart under its figure, a second line; the others keep the figure in the middle.
  ...(i === 0 && {
    chart: () => <Meter bare value={12} max={60} target={20} sentence="12 of 20 minutes" />,
  }),
}))

/** A folded row whose long figure sizes the track of every row. */
const LONG_VALUE: readonly RowListItem[] = [
  {
    label: 'x',
    value: 'after a change whose name is seventy characters long, as titles often are',
  },
]

/** 190 characters, to be read whole. */
const SENTENCE =
  'A rule of this app says that a sentence is never cut, so the row that carries one has to grow until the last word of it stands on the screen, however narrow the box of the reading phone is now'

const ACTIONS = [{ id: 'stop', label: 'Stop', run: () => {} }]

function Box({ width, size }: { width: number; size: RowSize }): ReactElement {
  return (
    <div style={{ width }}>
      <div data-testid={`loaded-${size}-${width}`}>
        <RowList size={size} items={ITEMS} actions={ACTIONS} />
      </div>
      <div data-testid={`loading-${size}-${width}`}>
        <RowList size={size} items={[]} phase="loading" bodyRows={3} />
      </div>
    </div>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
const SHOWN: readonly RowListItem[] = ITEMS.map((item, i) => ({
  ...item,
  key: `shown-${i}`,
  // The stuck row leaves the meter and the seat empty: their tracks stay.
  ...(i !== 1 && {
    chart: () => (
      <Meter bare value={12} max={60} target={20} sentence="12 of the usual 20 minutes" />
    ),
  }),
  ...(i === 1 && {
    seat: undefined,
    detail: 'Waits for the machine',
    sign: { icon: Dot, label: 'stuck', tone: 'warn' },
  }),
}))

createRoot(container).render(
  <div className="bg-background p-4 text-foreground">
    {/* The full width at 390, and the Console's column of 640 px on a wide screen. */}
    <div data-testid="acts" style={{ maxWidth: 640 }}>
      <RowList size={72} label="Yours" items={ACTS} />
    </div>
    {/* `detailLines` on a link row, at every size and in a narrow box with facts to stack. */}
    {[360, 900].map((width) => (
      <div key={width} data-testid={`wraps-${width}`} style={{ width }}>
        {([32, 48, 72] as const).map((size) => (
          <RowList
            key={size}
            size={size}
            label={`Wraps ${size}`}
            items={[{ label: 'A', detail: SENTENCE, detailLines: 2, href: '#x', place: 'Argo' }]}
          />
        ))}
      </div>
    ))}
    <div data-testid="whole">
      <RowList size={72} label="Whole" items={[{ key: 'a', label: SENTENCE, labelLines: 'all' }]} />
      <RowList
        size={32}
        label="Whole, short"
        items={[
          { label: SENTENCE, labelLines: 'all', detail: 'Since 12:41.', value: '19 min' },
          { label: 'Short', labelLines: 'all' },
        ]}
      />
    </div>
    <div data-testid="narrow-chart" style={{ width: 480 }}>
      <RowList size={48} label="Narrow" items={SHOWN.slice(0, 1)} />
    </div>
    <div data-testid="facts" style={{ width: 360 }}>
      <RowList
        size={72}
        label="Facts"
        items={[
          'Ends 20:32 · a sentence the reader needs, long enough to fill the line',
          'Ends 20:32',
        ].map((detail) => ({
          label: 'A name',
          detail,
          place: 'a-long-product-name',
          seat: 'A question',
          value: '1 min',
        }))}
      />
    </div>
    <div data-testid="one-line" style={{ width: 360 }}>
      <RowList size={32} label="One line" items={ONE_LINE} />
    </div>
    {[360, 560].map((width) => (
      <div key={width} data-testid={`long-value-${width}`} style={{ width }}>
        <RowList
          size={32}
          groups={[
            {
              label: 'Open',
              items: [
                { label: 'Short name', ...(width === 560 && { place: 'Argo', seat: 'Sonnet' }) },
                { label: 'Another name', value: LONG_VALUE[0]!.value! },
              ],
            },
            { label: 'Later', fold: 'closed', items: LONG_VALUE },
          ]}
        />
      </div>
    ))}
    <div data-testid="mixed" style={{ width: 900 }}>
      <RowList
        size={32}
        items={ITEMS.slice(0, 2).map((item, i) => ({
          ...item,
          key: `mixed-${i}`,
          ...(i === 1 && { act: { label: 'Go back', onClick: () => {} } }),
        }))}
      />
    </div>
    <div data-testid="grouped-loaded" style={{ width: 900 }}>
      <RowList size={32} groups={[{ label: 'Building', items: ITEMS }]} />
    </div>
    <div data-testid="grouped-loading" style={{ width: 900 }}>
      <RowList size={32} groups={[]} phase="loading" />
    </div>
    <div data-testid="shown" style={{ width: 900 }} className="flex flex-col gap-4">
      <RowList
        size={32}
        items={[
          {
            label: 'Argo does not answer',
            detail: 'Since 12:41.',
            tone: 'bad',
            sign: { icon: Dot, label: 'broken', tone: 'bad' },
            value: '19 min',
            act: { label: 'Go back', onClick: () => {} },
          },
        ]}
      />
      <RowList
        size={32}
        actions={ACTIONS}
        groups={[
          { label: 'Building', items: SHOWN },
          { label: 'Set aside', fold: 'closed', items: SHOWN },
        ]}
      />
      <RowList size={32} items={[]} empty={{ cause: 'Nothing is yours.' }} />
    </div>
    {([32, 48, 72] as const).map((size) => (
      <div key={size}>
        <Box width={900} size={size} />
        <Box width={400} size={size} />
      </div>
    ))}
  </div>,
)
