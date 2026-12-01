/** Inbound leads per month for 2026 against 2025: the seeded rows the leads query serves. */

export type Grain = 'month' | 'quarter'

/** One period of leads: this year's count and the same period a year earlier. */
export type LeadPeriod = {
  key: string
  at: Date
  label: string
  /** The period's name in a readout: `July`, `Q3`. */
  name: string
  leads: number
  prior: number
}

/** The fixed "as of" moment of the seed: the figures never read the clock. */
export const AS_OF = new Date(Date.UTC(2027, 0, 5, 8, 45))

/** The fixed moment the page is read at: the update reads relative to it, never to the clock. */
export const NOW = new Date(Date.UTC(2027, 0, 5, 11, 50))

export const YEAR = 2026

const MONTHS = [
  ['Jan', 'January', 372, 331],
  ['Feb', 'February', 418, 362],
  ['Mar', 'March', 489, 384],
  ['Apr', 'April', 471, 418],
  ['May', 'May', 532, 409],
  ['Jun', 'June', 508, 441],
  ['Jul', 'July', 446, 377],
  ['Aug', 'August', 431, 352],
  ['Sep', 'September', 566, 431],
  ['Oct', 'October', 624, 476],
  ['Nov', 'November', 597, 502],
  ['Dec', 'December', 488, 419],
] as const

const BY_MONTH: readonly LeadPeriod[] = MONTHS.map(([label, name, leads, prior], i) => ({
  key: `${YEAR}-${String(i + 1).padStart(2, '0')}`,
  at: new Date(Date.UTC(YEAR, i, 1)),
  label,
  name,
  leads,
  prior,
}))

const BY_QUARTER: readonly LeadPeriod[] = [0, 1, 2, 3].map((q) => {
  const months = BY_MONTH.slice(q * 3, q * 3 + 3)
  return {
    key: `${YEAR}-q${q + 1}`,
    at: new Date(Date.UTC(YEAR, q * 3, 1)),
    label: `Q${q + 1}`,
    name: `Q${q + 1}`,
    leads: months.reduce((sum, m) => sum + m.leads, 0),
    prior: months.reduce((sum, m) => sum + m.prior, 0),
  }
})

/** The rows at one grain, as the server would sum them. */
export const leadsBy = (grain: Grain): readonly LeadPeriod[] =>
  grain === 'month' ? BY_MONTH : BY_QUARTER

/** The least-squares line over the periods in order: its value at a period and its slope per period. */
export function linearTrend(rows: readonly LeadPeriod[]): {
  at: (p: LeadPeriod) => number
  slope: number
} | null {
  const n = rows.length
  if (n < 2) return null
  const meanX = (n - 1) / 2
  const meanY = rows.reduce((sum, r) => sum + r.leads, 0) / n
  const num = rows.reduce((sum, r, i) => sum + (i - meanX) * (r.leads - meanY), 0)
  const den = rows.reduce((sum, _r, i) => sum + (i - meanX) ** 2, 0)
  const slope = num / den
  const index = new Map(rows.map((r, i) => [r.key, i]))
  return { at: (p) => meanY + slope * ((index.get(p.key) ?? 0) - meanX), slope }
}

/** The trailing mean over three periods; the first two periods have none. */
export function movingAverage(rows: readonly LeadPeriod[]): (p: LeadPeriod) => number | null {
  const means = new Map(
    rows.map((r, i) => {
      const window = rows.slice(Math.max(0, i - 2), i + 1)
      return [r.key, window.length < 3 ? null : window.reduce((s, w) => s + w.leads, 0) / 3]
    }),
  )
  return (p) => means.get(p.key) ?? null
}
