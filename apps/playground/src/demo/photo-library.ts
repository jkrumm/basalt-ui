/**
 * 50,000 made-up photos in day groups, the size `PhotoGrid` is built for. Deterministic, and every picture is
 * a drawn landscape in a data URL, so the page needs no network and a shot is the same shot.
 */
import type { CalendarDate } from 'basalt-ui'
import type { GridGroup, GridPhoto } from 'basalt-ui/photos'

const COUNT = 50_000
const RATIOS = [1.5, 1.5, 0.67, 1.33, 1, 1.78, 0.75, 1.5] as const
const FIRST_DAY = Date.UTC(2026, 10, 14)
const DAY_MS = 86_400_000

const at = <T>(list: readonly T[], n: number): T => list[n % list.length] as T

const ratioAt = (i: number): number => at(RATIOS, i * 5 + (i >> 3))

export const LIBRARY: readonly GridPhoto[] = Array.from({ length: COUNT }, (_, i) => ({
  id: String(i + 1),
  ratio: ratioAt(i),
}))

/** Days of 18 to 77 photos, newest first; a group's key is its day. */
export const LIBRARY_DAYS: readonly GridGroup[] = (() => {
  const days: GridGroup[] = []
  for (let start = 0, day = 0; start < COUNT; start += 18 + ((day * 23) % 60), day++)
    days.push({ key: new Date(FIRST_DAY - day * DAY_MS).toISOString().slice(0, 10), start })
  return days
})()

export const dayOf = (key: string): CalendarDate => key as CalendarDate

/** The photos of the day the photo at `index` was taken, as a half-open range. */
export function dayRange(index: number): { start: number; end: number } {
  const next = LIBRARY_DAYS.findIndex(({ start }) => start > index)
  const at = next === -1 ? LIBRARY_DAYS.length - 1 : next - 1
  return { start: LIBRARY_DAYS[at]?.start ?? 0, end: LIBRARY_DAYS[at + 1]?.start ?? COUNT }
}

const SKIES = ['lightsteelblue', 'lightslategray', 'thistle', 'wheat', 'powderblue', 'gainsboro']
const HILLS = ['darkslategray', 'dimgray', 'slategray', 'darkolivegreen', 'rosybrown', 'cadetblue']

/** The photo as an SVG, `px` pixels on its long edge. */
export function pictureOf(id: string, px: number): string {
  const i = Number(id) - 1
  const ratio = ratioAt(i)
  const w = Math.round(px * Math.min(1, ratio))
  const h = Math.round(px / Math.max(1, ratio))
  const peak = 15 + ((i * 37) % 70)
  const far = 85 - ((i * 53) % 70)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 100 100" preserveAspectRatio="none"><path fill="${at(SKIES, i * 7)}" d="M0 0h100v100H0z"/><path fill="${at(HILLS, i * 5 + 2)}" opacity=".5" d="M0 78 ${far} ${34 + ((i * 11) % 20)} 100 74v26H0z"/><path fill="${at(HILLS, i * 5)}" d="M0 88 ${peak} ${52 + ((i * 17) % 18)} 100 90v10H0z"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
