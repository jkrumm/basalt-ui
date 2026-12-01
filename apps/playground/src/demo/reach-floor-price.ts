/** A year of daily floor prices for one collection, in SOL: the seeded rows the floor query serves. */

export type Window = '7d' | '30d' | '90d' | '1y'

/** One day of the market: the lowest ask, the top bid and the day's trading. */
export type FloorDay = {
  at: Date
  floor: number
  bid: number
  sales: number
  /** Traded volume in SOL. */
  volume: number
  /** A point added where the floor crosses the alert, so the two colors of the line join; no trading of its own. */
  cross: boolean
}

/** The fixed "as of" day of the seed: the figures never read the clock. */
export const AS_OF = new Date(Date.UTC(2026, 10, 28))

/** The fixed moment the page is read at: the as-of day reads relative to it, never to the clock. */
export const NOW = new Date(Date.UTC(2026, 10, 28, 9, 30))

export const COLLECTION = { name: 'Tidepool Shells', items: 6400, marketplaces: 5 }

/** The level the owner is alerted under, in SOL. */
export const ALERT = 38.5

/** The SOL price in US dollars on the as-of day. */
export const SOL_USD = 142.3

export const WINDOW_DAYS: Record<Window, number> = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 }

const DAY = 86_400_000

/** A repeatable wobble in [-0.5, 0.5): the same day always draws the same value. */
const wobble = (i: number): number => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43_758.5453
  return s - Math.floor(s) - 0.5
}

/** The year's shape: day index from a year ago, and the floor there. */
const KNOTS: readonly (readonly [number, number])[] = [
  [0, 31.2],
  [60, 33.5],
  [120, 36.8],
  [180, 39.9],
  [240, 41.6],
  [285, 43.4],
  [300, 41.0],
  [315, 38.0],
  [330, 37.2],
  [342, 38.2],
  [352, 39.6],
  [364, 40.62],
]

function knotAt(i: number): number {
  const next = KNOTS.findIndex(([d]) => d >= i)
  const b = KNOTS[next] ?? KNOTS[KNOTS.length - 1] ?? [i, 0]
  const a = KNOTS[next - 1] ?? b
  if (a[0] === b[0]) return b[1]
  return a[1] + ((b[1] - a[1]) * (i - a[0])) / (b[0] - a[0])
}

const round = (v: number, places: number): number => Math.round(v * 10 ** places) / 10 ** places

const YEAR_DAYS: readonly FloorDay[] = Array.from({ length: 365 }, (_, i) => {
  const floor = round(i === 364 ? 40.62 : knotAt(i) + wobble(i) * 0.7, 2)
  const spread = Math.max(
    0.008,
    0.02 + 0.025 * Math.abs(Math.sin(i / 3.1)) + wobble(i + 400) * 0.01,
  )
  const sales = Math.max(4, Math.round(16 + 9 * Math.sin(i / 9) + wobble(i + 800) * 10))
  return {
    at: new Date(AS_OF.getTime() - (364 - i) * DAY),
    floor,
    bid: round(floor * (1 - spread), 2),
    sales,
    volume: round(sales * floor * (1.04 + wobble(i + 1200) * 0.04), 1),
    cross: false,
  }
})

/** The days with a point added wherever the floor crosses the alert, so both halves of the line end on it. */
export function withCrossings(days: readonly FloorDay[], alert: number): FloorDay[] {
  return days.flatMap((b, i) => {
    const a = days[i - 1]
    if (a === undefined || (a.floor - alert) * (b.floor - alert) >= 0) return [b]
    const t = (alert - a.floor) / (b.floor - a.floor)
    const point: FloorDay = {
      at: new Date(a.at.getTime() + t * (b.at.getTime() - a.at.getTime())),
      floor: alert,
      bid: a.bid + t * (b.bid - a.bid),
      sales: 0,
      volume: 0,
      cross: true,
    }
    return [point, b]
  })
}

/** The last days of the year that fit the window, as a server would cut them. */
export const floorDays = (window: Window): readonly FloorDay[] =>
  YEAR_DAYS.slice(-WINDOW_DAYS[window])
