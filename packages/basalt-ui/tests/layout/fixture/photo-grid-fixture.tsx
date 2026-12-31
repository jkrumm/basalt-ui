/**
 * The `photo-grid` fixture: 50,000 synthetic photos in one grid that fills the page, in day groups, with
 * a fake drag port. What the grid reports is on `window.photoGrid`. `?columns` draws columns,
 * `?broken` gives the first photo a URL that always fails, `?small` draws 40 photos with `windowed={false}`.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { DragLike } from '../../../src/core/ports'
import { PhotoGrid } from '../../../src/photos'
import type { PhotoGridControl, PhotoGridWindow, PhotoSelection } from '../../../src/photos'

export type PhotoGridProbe = {
  registered: Map<Element, Readonly<Record<string, string | number>>>
  packs: (readonly string[])[]
  opened: { id: string; width: number; height: number }[]
  window: PhotoGridWindow | null
  windows: number
  current: string | null
  selection: PhotoSelection
  control: PhotoGridControl | null
  select(count: number): void
  setCurrent(id: string | null): void
  drop(count: number): void
}

const query = new URLSearchParams(window.location.search)
const has = (key: string): boolean => query.has(key)

const RATIOS = [1.5, 1.5, 0.67, 1.33, 1, 1.78, 0.75, 1.5]
const SHADES = ['silver', 'darkgray', 'gray', 'lightgray', 'dimgray']
const ALL = Array.from({ length: has('small') ? 40 : 50_000 }, (_, i) => ({
  id: `p${i}`,
  ratio: RATIOS[(i * 5 + (i >> 3)) % RATIOS.length] as number,
}))
const GROUPS = Array.from({ length: Math.ceil(ALL.length / 60) }, (_, day) => ({
  key: `Day ${day + 1}`,
  start: day * 60,
}))
const picture = (id: string): string =>
  `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='30' height='20'><rect width='30' height='20' fill='${SHADES[Number(id.slice(1)) % SHADES.length]}'/></svg>`

const probe: PhotoGridProbe = {
  registered: new Map(),
  packs: [],
  opened: [],
  window: null,
  windows: 0,
  current: null,
  selection: { ids: new Set(), anchor: null },
  control: null,
  select: () => {},
  setCurrent: () => {},
  drop: () => {},
}
;(window as unknown as { photoGrid: PhotoGridProbe }).photoGrid = probe

const port: DragLike = {
  item({ element, data }) {
    probe.registered.set(element, data)
    return () => probe.registered.delete(element)
  },
  target: () => () => {},
  watch: () => () => {},
}

function Fixture() {
  const [photos, setPhotos] = useState(ALL)
  const [current, setCurrent] = useState<string | null>(null)
  const [selection, setSelection] = useState<PhotoSelection>(probe.selection)
  Object.assign(probe, {
    current,
    selection,
    setCurrent,
    select: (count: number) =>
      setSelection({ ids: new Set(photos.slice(0, count).map(({ id }) => id)), anchor: null }),
    drop: (count: number) => setPhotos(ALL.slice(count)),
  })
  return (
    <main className="flex h-dvh flex-col bg-surface text-sm text-foreground">
      <button type="button" className="self-start">
        Before
      </button>
      <PhotoGrid
        className="flex-1"
        aria-label="Library"
        photos={photos}
        layout={has('columns') ? 'columns' : 'rows'}
        rowHeight={180}
        groups={GROUPS}
        windowed={!has('small')}
        src={(id) => {
          if (!has('broken') || id !== 'p0') return picture(id)
          return '/missing-photo.png'
        }}
        label={(index) => `Photo ${index + 1}`}
        current={current}
        onCurrentChange={setCurrent}
        selection={selection}
        onSelectionChange={setSelection}
        onOpen={(id, box) => probe.opened.push({ id, width: box.width, height: box.height })}
        dim={(id) => Number(id.slice(1)) % 9 === 4}
        badges={(id) =>
          Number(id.slice(1)) % 5 === 2 ? (
            <button type="button" className="bg-surface px-1">
              Badge
            </button>
          ) : undefined
        }
        drag={{
          port,
          data: (ids) => {
            probe.packs.push(ids)
            return { ids: ids.join(' ') }
          },
        }}
        onWindow={(next) => {
          probe.window = next
          probe.windows += 1
        }}
        control={(next) => {
          probe.control = next
        }}
      />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
createRoot(container).render(<Fixture />)
