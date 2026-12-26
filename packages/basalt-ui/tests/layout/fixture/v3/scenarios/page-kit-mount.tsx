/**
 * The page-kit scenario's browser half: a `PageSummary` whose facts wrap at 390, a `CardGrid`
 * of plain cards and a `Facts` list in a host of a set width. `page-kit.ts` loads it on mount, so the registry the test process imports stays
 * free of DOM, CSS and `src` imports.
 *
 * The v3 fixture has no stylesheet of its own: this imports the layer order and the compiled
 * Tailwind sheet the suite precompiles (`tailwind-precompile.ts`, which scans `src/page`). That
 * sheet is built without preflight (the 2.x fixture needs it that way), so the two resets a
 * composite relies on are written here.
 */
import '../../tailwind-layers.css'
import '../../tailwind.generated.css'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { StatCard } from '../../../../../src/cards/stat-card'
import { CardGrid } from '../../../../../src/page/card-grid'
import { Facts } from '../../../../../src/page/facts'
import { PageSummary } from '../../../../../src/page/page-summary'
import { Card } from '../../../../../src/ui/card'
import { Skeleton } from '../../../../../src/ui/skeleton'
import type { FixtureSpec } from '../../spec'
import type { PageKitSpec } from './page-kit'

const FACTS = [
  <a key="need" href="#need" className="underline">
    3 need you
  </a>,
  'oldest 2 d',
  '41 runs today',
  'median 4 m 12 s',
  '2 stalled',
  '18 resolved this week',
  '7 waiting on review',
]

const RESET = document.createElement('style')
RESET.textContent = '*,::before,::after{box-sizing:border-box}body{margin:0}'

/** The v3 host page links no stylesheet, so the bundle's `main.css` is linked here, once, and awaited. */
function linkStylesheet(): Promise<void> {
  if (document.querySelector('link[data-page-kit]') !== null) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = '/main.css'
    link.dataset['pageKit'] = ''
    link.addEventListener('load', () => resolve())
    link.addEventListener('error', () =>
      reject(new Error('LAYOUT: the fixture bundle emitted no main.css')),
    )
    document.head.append(link)
  })
}

const COVER = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="gray"/></svg>')}`

/** An image card and its skeleton: the cover takes its shape from the track, so no height is named. */
function MediaCard({ loading }: { loading: boolean }) {
  return (
    <Card flush data-testid="grid-card">
      {loading ? (
        <Skeleton ratio={1} />
      ) : (
        <img src={COVER} alt="" className="aspect-square w-full object-cover" />
      )}
      <div className="p-3">
        <div className="truncate text-sm">{loading ? <Skeleton /> : 'Square knot'}</div>
        <div className="truncate text-xs text-muted-foreground">
          {loading ? <Skeleton /> : 'Difficulty 2 of 5'}
        </div>
      </div>
    </Card>
  )
}

let root: Root | null = null

export async function mount(spec: FixtureSpec, container: HTMLElement): Promise<void> {
  await linkStylesheet()
  root?.unmount()
  if (!RESET.isConnected) document.head.append(RESET)
  root = createRoot(container)
  const { pageKit: grid, pageKitFacts: facts } = spec as PageKitSpec
  if (facts !== undefined) {
    // The host's width is the container the list keys on, whatever the viewport is.
    root.render(
      <div data-testid="facts-host" className="p-4">
        <div style={{ width: facts.width }}>
          <Facts
            rows={Array.from({ length: facts.rows ?? 6 }, (_, i) => ({
              label: `Label ${i + 1}`,
              value: `Value ${i + 1}`,
            }))}
          />
        </div>
      </div>,
    )
    return
  }
  root.render(
    grid === undefined ? (
      <div data-testid="w37-summary" className="p-4">
        <PageSummary sentence="12 open, 3 need you" facts={FACTS} aside="Today" />
      </div>
    ) : grid.split !== undefined ? (
      <div data-testid="grid-host" className="p-4">
        <CardGrid split={grid.split}>
          <div data-testid="grid-card" className="min-h-20 rounded-card bg-card" />
          <div data-testid="grid-card" className="flex min-w-0 flex-col gap-3">
            <div className="h-20 rounded-card bg-card" />
            <div className="h-20 rounded-card bg-card" />
          </div>
        </CardGrid>
      </div>
    ) : grid.stat === true ? (
      // The host stands for `Page`, the one container a stat row keys on.
      <div data-testid="grid-host" className="@container p-4">
        <CardGrid min={grid.grid}>
          {Array.from({ length: grid.cards ?? 4 }, (_, i) => (
            <StatCard
              key={i}
              title={`Stat ${i + 1}`}
              value={100 + i}
              footer={[{ label: 'Open', value: i }]}
              onClick={() => undefined}
            />
          ))}
        </CardGrid>
      </div>
    ) : (
      <div data-testid="grid-host" className="p-4">
        <CardGrid min={grid.grid}>
          {Array.from({ length: grid.cards ?? 12 }, (_, i) =>
            grid.media === undefined ? (
              <div key={i} data-testid="grid-card" className="h-20 min-w-0 rounded-card bg-card" />
            ) : (
              <MediaCard key={i} loading={grid.media === 'loading'} />
            ),
          )}
        </CardGrid>
      </div>
    ),
  )
}
