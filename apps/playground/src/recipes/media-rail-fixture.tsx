/**
 * The media-rail recipe mounted once per phase, so the layout test can hold the four against each
 * other at a phone and a desktop width.
 */
import { createRoot } from 'react-dom/client'
import type { Media } from './media-card'
import { MediaRail } from './media-rail'

const cover = (width: number): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="500"><rect width="${width}" height="500" fill="gray"/></svg>`)}`

// A long title, a short one and a missing cover: none of them may change the card's height.
const ITEMS: Media[] = Array.from({ length: 14 }, (_, i) => ({
  id: String(i),
  title:
    i % 2 === 0 ? 'A title long enough to run past its two lines and be cut off there' : 'Dune',
  meta: '2024 · 2 h 46 min',
  href: `#item-${i}`,
  ...(i !== 1 && { cover: cover(100 + i * 25) }),
}))

const SETTLED = { isPending: false, isError: false, error: null }
const PHASES = {
  loading: { ...SETTLED, isPending: true, data: undefined },
  empty: { ...SETTLED, data: [] },
  error: { ...SETTLED, isError: true, data: undefined, refetch: () => undefined },
  ready: { ...SETTLED, data: ITEMS },
}

const TITLE = 'Continue watching'
const EMPTY = 'Nothing started yet.'

const host = document.getElementById('root')
if (!host) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(host).render(
  <div className="@container flex flex-col gap-6 p-3">
    {Object.entries(PHASES).map(([name, query]) => (
      <div key={name} data-rail={name} className="min-w-0">
        <MediaRail title={TITLE} empty={EMPTY} query={query} />
      </div>
    ))}
  </div>,
)

;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
