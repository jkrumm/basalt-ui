/**
 * Fixtures of the chart-series recipes (`src/recipes/{trend-line,band,threshold-recolor,lollipop,
 * forecast-segment,end-marker}.tsx`): small, invented and deterministic, so a shot is the same every run.
 */

/** A smooth wobble in [-1, 1]: two sines, so a series reads as data without a random source. */
const wobble = (i: number, a: number, b: number): number =>
  (Math.sin(i * a) + Math.sin(i * b + 1)) / 2

export type LeadMonth = { at: Date; leads: number; prior: number }

/** Inbound leads per month this year and last. */
export const LEADS: readonly LeadMonth[] = [
  398, 431, 503, 486, 545, 527, 466, 451, 582, 637, 609, 503,
].map((leads, i) => ({
  at: new Date(Date.UTC(2026, i, 1)),
  leads,
  prior: Math.round(leads * 0.82 + wobble(i, 0.9, 1.7) * 30),
}))

export type FloorDay = { at: Date; floor: number; bid: number }

/** The lowest ask and the top bid of a collection, 90 days. */
export const FLOOR: readonly FloorDay[] = Array.from({ length: 90 }, (_, i) => {
  const trend =
    2.42 +
    0.2 * Math.sin(i / 14) -
    (i > 40 && i < 70 ? 0.25 * Math.sin(((i - 40) / 30) * Math.PI) : 0)
  const floor = Math.round((trend + wobble(i, 1.3, 2.9) * 0.03) * 1000) / 1000
  const bid = Math.round((floor - 0.05 - Math.abs(wobble(i, 0.7, 2.1)) * 0.09) * 1000) / 1000
  return { at: new Date(Date.UTC(2026, 6, 19 + i)), floor, bid }
})

/** The alert the owner set on the floor price. */
export const FLOOR_ALERT = 2.3

export type Slo = { name: string; left: number }

/** Error budget left per objective, as a share: below zero is spent. */
export const SLOS: readonly Slo[] = [
  ['Ledger write success', -0.823],
  ['SMS provider availability', -0.567],
  ['Index freshness', -0.369],
  ['Payout batch on time', -0.165],
  ['Fraud score latency', -0.089],
  ['Ledger posting freshness', 0.08],
  ['Payout API availability', 0.175],
  ['Charge API latency', 0.206],
  ['Webhook delivery success', 0.364],
  ['Checkout availability', 0.51],
  ['Search latency', 0.55],
  ['Login success', 0.59],
  ['Refund freshness', 0.68],
  ['Invoice delivery', 0.7],
  ['Report export', 0.75],
  ['Catalog sync', 0.83],
  ['Email delivery', 0.87],
  ['Status page uptime', 0.89],
].map(([name, left]) => ({ name: name as string, left: left as number }))

export type PriceHour = { hour: number; price: number | null; forecast: number | null }

/** The hour now: the price is known up to it and forecast after it. */
export const NOW_HOUR = 18

const PRICES = [
  0.14, 0.12, 0.11, 0.11, 0.12, 0.13, 0.19, 0.27, 0.31, 0.29, 0.24, 0.2, 0.18, 0.17, 0.19, 0.23,
  0.29, 0.34, 0.33, 0.36, 0.31, 0.24, 0.19, 0.16, 0.15,
]

/** Today's grid price per hour, 00 to 24: measured to now, forecast from now on. */
export const GRID: readonly PriceHour[] = PRICES.map((p, hour) => ({
  hour,
  price: hour <= NOW_HOUR ? p : null,
  forecast: hour >= NOW_HOUR ? p : null,
}))

/** The cheap hours of the day, from and to. */
export const CHEAP: readonly [number, number] = [0, 6]

export type ChargeStep = { at: Date; level: number }

/** The car's planned charge tonight, 18:00 to 07:00: flat, then charging 00:00 to 03:00. */
export const CHARGE: readonly ChargeStep[] = Array.from({ length: 14 }, (_, i) => {
  const hour = (18 + i) % 24
  const level = hour >= 18 || hour < 1 ? 62 : hour < 3 ? 62 + ((hour - 0) / 3) * 38 : 100
  return { at: new Date(Date.UTC(2026, 10, i < 6 ? 29 : 30, hour)), level: Math.round(level) }
})
