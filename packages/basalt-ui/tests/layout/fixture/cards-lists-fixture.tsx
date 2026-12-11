/**
 * The `cards-lists` fixture (docs/v3/issues/g1/v3-cards-2-lists.json): `BarList` and `EventList` on
 * their own markup, no shell and no provider. It is the entry the `cards-lists` layout test
 * bundles; the harness is told to "mount" it by a no-op `window.basaltMountFixture`.
 *
 * Probes, each a `data-testid` box around one card:
 * - `cl-bar-<ready|loading|stale|empty|error>` and `cl-event-<...>`: one card per phase, same props,
 *   with more rows than the body holds, so `ready` scrolls;
 * - `cl-bar-short`, `cl-event-short`: three rows, nothing to scroll;
 * - `cl-bar-link`: rows that are a link, a button and plain text;
 * - `cl-event-note`: one entry with no title, three sentences over two paragraphs, with a status;
 * - `cl-event-link`: events dated by a day, one a link and one a button with a folding body;
 * - `cl-row-actions`: link rows that end in two icon buttons (`inlineActions`), one label long enough to truncate;
 * - `cl-row-active`: the same with the second row `active`;
 * - `cl-row-buttons`: one-line button rows, the second `active`;
 * - `cl-row-menu`: plain rows whose one action draws as an icon button;
 * - `cl-row-single`: one row held at `bodyRows={1}`.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { BarList } from '../../../src/cards/bar-list'
import { EventList } from '../../../src/cards/event-list'
import { RowList } from '../../../src/cards/row-list'
import type { BarListProps } from '../../../src/cards/bar-list'
import type { EventListProps } from '../../../src/cards/event-list'
import type { RowListProps } from '../../../src/cards/row-list'

const PHASES = ['ready', 'loading', 'stale', 'empty', 'error'] as const
type Probe = (typeof PHASES)[number]

const NOW = Date.UTC(2026, 8, 3, 12, 0)
const DAY = 86_400_000

const BARS = Array.from({ length: 12 }, (_, i) => ({
  label: i === 2 ? 'a-very-long-project-name-that-must-truncate-at-every-width' : `project-${i}`,
  value: 2400 - i * 180,
  ...(i % 3 === 0 && { secondary: `${40 - i}%` }),
}))

const EVENTS = Array.from({ length: 40 }, (_, i) => ({
  id: `e${i}`,
  at: NOW - i * 5_400_000 - (i > 8 ? DAY : 0),
  ...(i % 2 === 0 && { actor: 'Ada' }),
  title:
    i === 3 ? 'merged a pull request whose title is long enough to need truncating' : `event ${i}`,
  ...(i % 4 === 0 && { body: 'A note on the change' }),
  ...(i % 5 === 0 && { chips: ['main', 'ci'] }),
}))

const ROWS = Array.from({ length: 12 }, (_, i) => ({
  key: `row-${i}`,
  label: i === 2 ? 'a-very-long-row-name-that-must-truncate-at-every-width' : `issue_${2200 + i}`,
  meta: 'building',
  detail:
    i === 3 ? 'a second line long enough to need truncating at every card width' : 'Second line',
  value: `${i + 1} d`,
  valueDetail: '1.2× typical',
  ...(i % 4 === 0 && { status: { tone: 'warn' as const, label: 'Slow' } }),
}))

const Dot = (): ReactElement => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className="size-icon" fill="currentColor">
    <circle cx="8" cy="8" r="4" />
  </svg>
)

const rowProps = (phase: Probe): RowListProps => ({
  title: 'Open Issues',
  subtitle: 'longest first',
  items: ROWS,
  lines: 2,
  mono: true,
  ...(phase === 'ready' || phase === 'loading' || phase === 'stale' ? { phase } : {}),
  ...(phase === 'error' ? { phase: { tag: 'error', retry: () => undefined } } : {}),
  ...(phase === 'empty' ? { items: [], empty: { cause: 'No open Issues' } } : {}),
})

const barProps = (phase: Probe): BarListProps => ({
  title: 'Top projects',
  subtitle: 'by tokens',
  info: 'Tokens spent per project in the range.',
  items: BARS,
  ...(phase === 'ready' || phase === 'loading' || phase === 'stale' ? { phase } : {}),
  ...(phase === 'error' ? { phase: { tag: 'error', retry: () => undefined } } : {}),
  ...(phase === 'empty' ? { items: [], empty: { cause: 'No projects ran this week' } } : {}),
})

const eventProps = (phase: Probe): EventListProps => ({
  title: 'Activity',
  subtitle: 'last 7 days',
  info: 'Everything merged, opened or closed.',
  items: EVENTS,
  now: NOW,
  pageSize: 30,
  ...(phase === 'ready' || phase === 'loading' || phase === 'stale' ? { phase } : {}),
  ...(phase === 'error' ? { phase: { tag: 'error', retry: () => undefined } } : {}),
  ...(phase === 'empty' ? { items: [], empty: { cause: 'No activity this week' } } : {}),
})

function Fixture(): ReactElement {
  return (
    // theme-allow -- the wrappers are the probe's payload (cards in a responsive grid)
    <main lang="en" className="flex flex-col gap-6 p-4 text-foreground">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] items-start gap-4">
        {PHASES.map((phase) => (
          <div key={phase} data-testid={`cl-bar-${phase}`}>
            <BarList {...barProps(phase)} />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] items-start gap-4">
        {PHASES.map((phase) => (
          <div key={phase} data-testid={`cl-event-${phase}`}>
            <EventList {...eventProps(phase)} />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] items-start gap-4">
        {PHASES.map((phase) => (
          <div key={phase} data-testid={`cl-row-${phase}`}>
            <RowList {...rowProps(phase)} />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] items-start gap-4">
        {(['ready', 'loading'] as const).map((phase) => (
          <div key={phase} data-testid={`cl-row-one-${phase}`}>
            <RowList
              title="One-line targets"
              items={ROWS.map(({ key, label, value }) => ({ key, label, value, href: `#${key}` }))}
              {...(phase === 'loading' && { phase })}
            />
          </div>
        ))}
        <div data-testid="cl-row-actions">
          <RowList
            title="Rooms"
            items={ROWS.slice(0, 4).map(({ key, label, value }) => ({
              key,
              label,
              value,
              href: `#${key}`,
            }))}
            actions={[
              { id: 'pin', label: 'Pin', icon: Dot, run: () => undefined },
              { id: 'remove', label: 'Remove', icon: Dot, destructive: true, run: () => undefined },
            ]}
            inlineActions={2}
          />
        </div>
        <div data-testid="cl-row-active">
          <RowList
            title="Open room"
            items={ROWS.slice(0, 3).map(({ key, label, value }) => ({
              key,
              label,
              value,
              href: `#${key}`,
            }))}
            active={ROWS[1]!.key}
            actions={[{ id: 'pin', label: 'Pin', icon: Dot, run: () => undefined }]}
            inlineActions={1}
          />
        </div>
        <div data-testid="cl-row-buttons">
          <RowList
            title="Picked room"
            items={ROWS.slice(0, 3).map(({ key, label, value }) => ({
              key,
              label,
              value,
              onClick: () => undefined,
            }))}
            active={ROWS[1]!.key}
          />
        </div>
        <div data-testid="cl-row-menu">
          <RowList
            title="Parked rooms"
            items={ROWS.slice(0, 3).map(({ key, label, value }) => ({ key, label, value }))}
            actions={[{ id: 'pin', label: 'Pin', icon: () => <svg />, run: () => undefined }]}
            inlineActions={1}
          />
        </div>
        <div data-testid="cl-row-single">
          <RowList title="One room" items={[{ label: 'Team room', value: '1' }]} bodyRows={1} />
        </div>
        <div data-testid="cl-row-short">
          <RowList title="Latest three" items={ROWS.slice(0, 3)} lines={2} />
        </div>
        <div data-testid="cl-bar-short">
          <BarList title="Top three" items={BARS.slice(0, 3)} />
        </div>
        <div data-testid="cl-event-short">
          <EventList title="Latest three" now={NOW} items={EVENTS.slice(0, 3)} />
        </div>
        <div data-testid="cl-event-note">
          <EventList
            title="Notes"
            now={NOW}
            items={[
              {
                id: 'note',
                at: '2026-09-02',
                body: 'Dressed the knot twice before it sat flat against the post.\nThe first try slipped as soon as it took load. The second held for ten minutes without creeping.',
                status: { tone: 'good', label: 'Held' },
              },
            ]}
          />
        </div>
        <div data-testid="cl-event-link">
          <EventList
            title="Journal"
            now={NOW}
            items={[
              {
                id: 'link',
                at: '2026-09-02',
                title: 'Bowline',
                body: 'notes',
                href: 'https://example.com/bowline',
              },
              {
                id: 'button',
                at: '2026-09-01',
                title: 'Clove hitch',
                body: 'Practised on the rail until it held under load. '.repeat(3),
                chips: ['knot'],
                onClick: () => document.body.setAttribute('data-opened', 'button'),
              },
            ]}
          />
        </div>
        <div data-testid="cl-bar-link">
          <BarList
            title="Targets"
            items={[
              { label: 'A link', value: 30, href: '#link' },
              { label: 'A button', value: 20, onClick: () => undefined },
              { label: 'Plain text', value: 10 },
            ]}
          />
        </div>
      </div>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
