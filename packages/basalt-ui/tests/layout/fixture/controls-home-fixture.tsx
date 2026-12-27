/**
 * The `controls-home` fixture (docs/v3/issues/g1/v3-ctl-4b-control-home.json): `ControlHome` and
 * `filters` on their own markup, no shell and no provider. The entry the `controls-home` layout
 * test bundles; the harness is told to "mount" it by a no-op `window.basaltMountFixture`.
 *
 * Probes, each a `data-testid` box:
 * - `ch-<home>-8` and `ch-<home>-0`: a home with eight filters and with none;
 * - `ch-<pill|row|inline>-<bound|override>`: one widget control per presentation, once following
 *   its global and once overriding it;
 * - `ch-fold`: a page-bar home whose fold opens a popover holding the same controls;
 * - `ch-custom`: a `filters.custom` control, counted in `window.basaltEscapes`;
 * - `bar-lone`: a real `PageBar` with three view tabs and one enum filter;
 * - `bar-many-1`, `bar-many-2`: a real `PageBar` in a narrow box whose eleven view tabs outgrow it,
 *   beside one and two filters;
 * - `bar-squeeze`: one pill beside a long action, resized to squeeze it below its own width;
 * - `bar-narrow`: the same tabs where two long filters cannot both stay, so one folds;
 * - `bar-layout`: a real `PageBar` with a Board or List layout toggle.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement, ReactNode } from 'react'
import type { ControlHome as HomeName } from '../../../src/controls/contract'
import { ControlHome, FoldedControls } from '../../../src/controls/control-home'
import { memoryHandle, widgetHandle } from '../../../src/controls/control-view.handles'
import { countEscapes, filters } from '../../../src/controls/filter-slot'
import { filter } from '../../../src/controls/spec'
import { Page } from '../../../src/page/page'
import { PageBar } from '../../../src/page/page-bar'
import { Button } from '../../../src/ui/button'
import { Input } from '../../../src/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '../../../src/ui/popover'

const RANGES = [
  { value: '1h', label: 'Last hour' },
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
]
const REGIONS = [
  { value: 'eu', label: 'Europe' },
  { value: 'us', label: 'United States' },
  { value: 'ap', label: 'Asia Pacific' },
]

function eight(id: string) {
  return [
    filter(
      memoryHandle(`${id}.env`, 'prod', {
        kind: 'enum',
        options: [
          { value: 'prod', label: 'Production' },
          { value: 'staging', label: 'Staging' },
        ],
      }),
      'Environment',
    ),
    filter(
      memoryHandle(`${id}.view`, 'all', {
        kind: 'enum',
        options: [
          { value: 'all', label: 'All' },
          { value: 'errors', label: 'Errors' },
        ],
      }),
      'View',
      { as: 'segmented' },
    ),
    filter(
      memoryHandle<readonly string[]>(`${id}.regions`, ['eu'], {
        kind: 'multi',
        options: REGIONS as never,
      }),
      'Regions',
    ),
    filter(memoryHandle(`${id}.q`, 'latency', { kind: 'string' }), 'Search', {
      clearable: true,
      placeholder: 'Search',
    }),
    filter(
      memoryHandle(`${id}.limit`, 20, { kind: 'number', bounds: { min: 1, max: 100, int: true } }),
      'Limit',
      { clearable: true },
    ),
    filter(memoryHandle(`${id}.live`, true, { kind: 'boolean' }), 'Live'),
    filter(memoryHandle(`${id}.range`, '24h', { kind: 'enum', options: RANGES }), 'Range'),
    filter(
      memoryHandle(`${id}.tier`, 'a', {
        kind: 'enum',
        options: [
          { value: 'a', label: 'Tier A' },
          { value: 'b', label: 'Tier B' },
        ],
      }),
      'Tier',
    ),
  ]
}

const widget = (key: string, override?: string) =>
  widgetHandle<string>(key, '24h', {
    kind: 'enum',
    options: RANGES,
    ...(override !== undefined && { override }),
  })

function Frame({ testid, children }: { testid: string; children: ReactNode }): ReactElement {
  return (
    <div
      data-testid={testid}
      className="flex w-full min-w-0 flex-col gap-3 rounded-card border border-border bg-card p-3"
    >
      {children}
    </div>
  )
}

const HOMES: readonly HomeName[] = [
  'page-bar',
  'view-mode',
  'card-header',
  'tool',
  'aside',
  'sheet',
]
const SHARED = { page: 'pill', row: 'row', inline: 'inline' } as const
// `page-bar` draws `filters` as the folding `FilterSet`; `view-mode` is the pill home that keeps one `ControlView` per spec.
const SHARED_HOME: Record<keyof typeof SHARED, HomeName> = {
  page: 'view-mode',
  row: 'aside',
  inline: 'card-header',
}

const customHandle = memoryHandle('ch.custom', 'abc', { kind: 'string' })
const customSlot = filters.custom(customHandle, 'Free text', (bind) => <Input {...bind} />)
const plainSlot = filters([eight('plain')[0]!])
;(window as unknown as { basaltEscapes: number }).basaltEscapes = countEscapes([
  customSlot,
  plainSlot,
])

function Fold(): ReactElement {
  const slot = filters(eight('fold').slice(0, 3))
  return (
    <Frame testid="ch-fold">
      <ControlHome home="page-bar">
        <ControlHome home="view-mode">{filters([eight('foldbar')[0]!]).render()}</ControlHome>
        <Popover>
          <PopoverTrigger render={<Button variant="secondary" />}>More filters</PopoverTrigger>
          <PopoverContent aria-label="More filters" className="w-80 max-w-[90vw]">
            <FoldedControls>
              <ControlHome home="page-bar">{slot.render()}</ControlHome>
            </FoldedControls>
          </PopoverContent>
        </Popover>
      </ControlHome>
    </Frame>
  )
}

const viewHandle = memoryHandle('bar.view', 'overview', {
  kind: 'enum',
  options: [
    { value: 'overview', label: 'Overview' },
    { value: 'activity', label: 'Activity' },
    { value: 'licences', label: 'Licences' },
  ],
})
const tagHandle = memoryHandle('bar.tag', 'all', {
  kind: 'enum',
  options: [
    { value: 'all', label: 'All departments' },
    { value: 'ops', label: 'Operations' },
  ],
})

const siteHandle = memoryHandle('bar.site', 'site-0', {
  kind: 'enum',
  options: Array.from({ length: 11 }, (_, i) => ({ value: `site-${i}`, label: `Property ${i}` })),
})
const rangeHandle = memoryHandle('bar.range', '30d', { kind: 'enum', options: RANGES })

const flagHandle = memoryHandle('bar.flag', true, { kind: 'boolean' })

const barWords = memoryHandle('words.bar', '', { kind: 'string' })
const toolWords = memoryHandle('words.tool', '', { kind: 'string' })
const longFlagHandle = memoryHandle('words.flag', false, { kind: 'boolean' })

const layoutHandle = memoryHandle<string>('bar.layout', 'board', { kind: 'enum' })
const Square = ({ className }: { className?: string }): ReactElement => (
  <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true">
    <rect x="3" y="3" width="10" height="10" />
  </svg>
)

function Fixture(): ReactElement {
  return (
    <main lang="en" className="flex flex-col gap-4 p-4 text-foreground">
      {HOMES.flatMap((home) => [
        <Frame key={`${home}-8`} testid={`ch-${home}-8`}>
          <ControlHome home={home}>{filters(eight(home)).render()}</ControlHome>
        </Frame>,
        <Frame key={`${home}-0`} testid={`ch-${home}-0`}>
          <ControlHome home={home}>{filters([]).render()}</ControlHome>
        </Frame>,
      ])}
      {(Object.keys(SHARED) as (keyof typeof SHARED)[]).flatMap((kind) => [
        <Frame key={`${kind}-bound`} testid={`ch-${kind}-bound`}>
          <ControlHome home={SHARED_HOME[kind]}>
            {filters([filter(widget(`${kind}.bound`), 'Range')]).render()}
          </ControlHome>
        </Frame>,
        <Frame key={`${kind}-override`} testid={`ch-${kind}-override`}>
          <ControlHome home={SHARED_HOME[kind]}>
            {filters([filter(widget(`${kind}.override`, '7d'), 'Range')]).render()}
          </ControlHome>
        </Frame>,
      ])}
      <Fold />
      <div data-testid="bar-lone">
        <Page>
          <PageBar
            tabs={{ state: viewHandle, label: 'Views' }}
            controls={filters([filter(tagHandle, 'Department')])}
          />
        </Page>
      </div>
      {[1, 2].map((count) => (
        <div key={count} data-testid={`bar-many-${count}`} className="w-190 max-w-full">
          <Page>
            <PageBar
              tabs={{ state: siteHandle, label: 'Sites' }}
              controls={filters(
                [filter(rangeHandle, 'Range'), filter(tagHandle, 'Department')].slice(0, count),
              )}
            />
          </Page>
        </div>
      ))}
      <div data-testid="bar-narrow" className="w-140 max-w-full">
        <Page>
          <PageBar
            tabs={{ state: siteHandle, label: 'Sites' }}
            controls={filters([
              filter(rangeHandle, 'Range of the reported period'),
              filter(tagHandle, 'Department of the property'),
            ])}
          />
        </Page>
      </div>
      <div data-testid="bar-squeeze" className="max-w-full">
        <Page>
          <PageBar
            tabs={{ state: siteHandle, label: 'Sites' }}
            controls={filters([filter(flagHandle, 'Only the reported properties')])}
            actions={[
              { id: 'export', label: 'Export the whole report', primary: true, onClick: () => {} },
            ]}
          />
        </Page>
      </div>
      <div data-testid="bar-words">
        <Page>
          <PageBar search={{ state: barWords, label: 'Search by number, subject or owner' }} />
        </Page>
      </div>
      <Page>
        <Frame testid="ch-words">
          <ControlHome home="tool">
            {filters([
              filter(toolWords, 'Find', {
                as: 'search',
                placeholder: 'Search by number or subject',
              }),
            ]).render()}
          </ControlHome>
          <ControlHome home="section-header">
            {filters([
              filter(longFlagHandle, 'Only the items that wait for my own answer'),
            ]).render()}
          </ControlHome>
        </Frame>
      </Page>
      <div data-testid="bar-layout">
        <Page>
          <PageBar
            layout={{
              state: layoutHandle,
              label: 'View',
              options: [
                { value: 'board', label: 'Board', icon: Square },
                { value: 'list', label: 'List', icon: Square },
              ],
            }}
          />
        </Page>
      </div>
      <Frame testid="ch-custom">
        <ControlHome home="card-header">{customSlot.render()}</ControlHome>
      </Frame>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
