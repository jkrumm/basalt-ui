/**
 * The `photo-stage` fixture: a viewer over ten photos that steps as an app does (three ahead, one
 * behind), its pictures painted here as JPEGs of the size asked for. `?case=compare` shows four side
 * by side, `?case=broken` loads nothing larger than the placeholder until `stage.repaired` is set.
 * `window.stage` is what the tests read and drive.
 */
import { createRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { PhotoStage } from '../../../src/photos/photo-stage'
import type { PhotoStageControl } from '../../../src/photos/photo-stage'

const query = new URLSearchParams(window.location.search).get('case')
const PHOTOS = Array.from({ length: 10 }, (_, i) => ({
  id: `p${i}`,
  ratio: i % 2 === 0 ? 1.5 : 2 / 3,
}))

const painted = new Map<string, string>()
function paint(id: string, width: number, height: number): string {
  const key = `${id} ${width}`
  const known = painted.get(key)
  if (known !== undefined) return known
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  const fill = context.createLinearGradient(0, 0, width, height)
  fill.addColorStop(0, 'steelblue')
  fill.addColorStop(1, 'sienna')
  context.fillStyle = fill
  context.fillRect(0, 0, width, height)
  context.fillStyle = 'white'
  context.font = `${height / 4}px sans-serif`
  context.fillText(id, width / 10, height / 2)
  const url = canvas.toDataURL('image/jpeg')
  painted.set(key, url)
  return url
}

/** The full file as a drawing: it costs nothing to name on every render, as an app's URL does. */
const drawing = (width: number, height: number): string =>
  `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}'><rect width='100%' height='100%' fill='sienna'/></svg>`

const control = createRef<PhotoStageControl>()
const stage = {
  control,
  steps: [] as number[],
  /** Every size asked for, as `id px`. */
  asked: [] as string[],
  repaired: false,
  src,
  show: (_index: number): void => {},
  current: 'p2',
}
Object.assign(window, { stage })

function src(id: string, px: number): string {
  stage.asked.push(`${id} ${px}`)
  if (query === 'broken' && px > 320 && !stage.repaired) return `/missing-photo.png?${id}`
  const ratio = PHOTOS.find((photo) => photo.id === id)!.ratio
  return paint(id, Math.round(ratio > 1 ? px : px * ratio), Math.round(ratio > 1 ? px / ratio : px))
}

function Fixture() {
  const [at, setAt] = useState(2)
  const [chosen, setChosen] = useState('p2')
  stage.show = setAt
  const compare = query === 'compare'
  const frames = compare ? PHOTOS.slice(2, 6) : [PHOTOS[at]!]
  const current = compare ? chosen : PHOTOS[at]!.id
  stage.current = current
  const near = [at + 1, at + 2, at + 3, at - 1].flatMap((i) => PHOTOS[i]?.id ?? [])
  return (
    <main className="h-screen bg-surface p-4">
      <PhotoStage
        frames={frames}
        current={current}
        onCurrentChange={setChosen}
        near={compare ? [] : near}
        src={src}
        original={(id) => {
          const wide = PHOTOS.find((photo) => photo.id === id)!.ratio > 1
          const [width, height] = wide ? [4200, 2800] : [2800, 4200]
          return { src: drawing(width, height), width, height }
        }}
        control={control}
        overlay={(id) =>
          compare ? <span className="m-1 rounded-chip bg-popover px-2 text-xs">{id}</span> : null
        }
        onStep={(delta) => {
          stage.steps.push(delta)
          setAt((now) => Math.min(PHOTOS.length - 1, Math.max(0, now + delta)))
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
