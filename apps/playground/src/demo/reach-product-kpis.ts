/**
 * Product KPIs over 4, 13 or 26 weeks against the weeks before: seeded, deterministic data for
 * /kit/reach/product-kpis. Every week is drawn from a fixed seed per product; nothing reads the clock.
 */

import { msg } from '@lingui/core/macro'
import type { MessageDescriptor } from '@lingui/core'

export const AS_OF = '2026-11-21'

export type Range = '4w' | '13w' | '26w'
export const RANGE_WEEKS: Readonly<Record<Range, number>> = { '4w': 4, '13w': 13, '26w': 26 }

export type Category = 'footwear' | 'apparel' | 'gear' | 'packs'
export type ProductState = 'selling' | 'no-sales' | 'returned'

/** One week of one product. */
export type Week = {
  /** The Saturday the week ends on, as an ISO day. */
  ending: string
  revenue: number
  profit: number
  /** Whether the product ran a promotion that week. */
  promo: boolean
  /** The average discount off list price that week, 0 to 1. */
  discount: number
}

/** One product over the chosen range, as the query serves it. */
export type ProductPeriod = {
  id: string
  name: string
  sku: string
  category: Category
  state: ProductState
  weeks: readonly Week[]
  /** The same number of weeks just before the range. */
  before: readonly Week[]
}

/** [name, sku, category, weekly base revenue, growth per week, base margin, promo every n weeks, promo depth, state] */
const SOURCE = [
  ['Granite Trail Boot', 'FT-4821', 'footwear', 31_000, 0.012, 0.36, 3, 0.18, 'selling'],
  ['Ember Hiker Mid', 'FT-2307', 'footwear', 17_500, -0.004, 0.31, 6, 0.22, 'selling'],
  ['Frostline Winter Boot', 'FT-7714', 'footwear', 0, 0, 0.3, 0, 0, 'no-sales'],
  ['Talus Runner', 'FT-3390', 'footwear', 22_000, 0.01, 0.12, 2, 0.32, 'selling'],
  ['Scree Approach Shoe', 'FT-6052', 'footwear', 9_000, 0, 0.28, 0, 0, 'returned'],
  ['Brook Camp Slide', 'FT-1468', 'footwear', 9_500, -0.012, 0.18, 2, 0.26, 'selling'],
  ['Summit Shell Jacket', 'AP-8836', 'apparel', 26_500, 0.03, 0.27, 4, 0.2, 'selling'],
  ['Lowtide Rain Shell', 'AP-5127', 'apparel', 12_800, 0.028, 0.06, 2, 0.35, 'selling'],
  ['Pinecrest Fleece', 'AP-9045', 'apparel', 0, 0, 0.3, 0, 0, 'no-sales'],
  ['Ridge Hike Pant', 'AP-2276', 'apparel', 8_200, 0.026, 0.24, 5, 0.25, 'selling'],
  ['Cairn Base Layer', 'AP-6631', 'apparel', 6_900, 0.004, 0.41, 0, 0, 'selling'],
  ['Driftwood Flannel', 'AP-4419', 'apparel', 11_300, -0.006, 0.33, 4, 0.15, 'selling'],
  ['Northwall Down Parka', 'AP-7702', 'apparel', 38_000, 0.035, 0.29, 6, 0.3, 'selling'],
  ['Harbor Rain Hat', 'AP-1184', 'apparel', 2_400, 0.002, 0.38, 0, 0, 'selling'],
  ['Basin Two Tent', 'GR-3051', 'gear', 19_800, 0.006, 0.22, 3, 0.24, 'selling'],
  ['Moraine Sleeping Bag', 'GR-5528', 'gear', 14_600, 0.022, 0.3, 4, 0.2, 'selling'],
  ['Kettle Camp Stove', 'GR-2290', 'gear', 7_300, -0.002, 0.35, 0, 0, 'selling'],
  ['Lantern Trail Light', 'GR-8817', 'gear', 4_100, 0.008, 0.44, 5, 0.1, 'selling'],
  ['Tarn Water Filter', 'GR-6643', 'gear', 5_600, 0.014, 0.39, 0, 0, 'selling'],
  ['Saddle Trek Poles', 'GR-1937', 'gear', 6_200, 0, 0.21, 2, 0.3, 'selling'],
  ['Bluff Camp Chair', 'GR-4475', 'gear', 0, 0, 0.3, 0, 0, 'returned'],
  ['Cirrus Daypack 22', 'PK-2604', 'packs', 15_900, 0.009, 0.34, 4, 0.16, 'selling'],
  ['Talon Pack 45', 'PK-7368', 'packs', 21_400, 0.018, 0.29, 3, 0.2, 'selling'],
  ['Gorge Hydration Vest', 'PK-5012', 'packs', 8_800, -0.01, 0.16, 2, 0.28, 'selling'],
  ['Meridian Duffel 60', 'PK-3389', 'packs', 10_700, 0.004, 0.37, 6, 0.12, 'selling'],
  ['Shale Sling Bag', 'PK-9150', 'packs', 4_900, 0.02, 0.32, 0, 0, 'selling'],
  ['Crest Roll-top 30', 'PK-1826', 'packs', 0, 0, 0.3, 0, 0, 'no-sales'],
  ['Outpost Hip Pack', 'PK-6274', 'packs', 3_600, -0.003, 0.4, 5, 0.14, 'selling'],
  ['Hollow Bivy Sack', 'GR-7036', 'gear', 5_200, 0.012, 0.09, 2, 0.34, 'selling'],
] as const satisfies readonly (readonly [
  string,
  string,
  Category,
  number,
  number,
  number,
  number,
  number,
  ProductState,
])[]

/** 52 weeks, oldest first, ending on AS_OF. */
const WEEK_COUNT = 52

function weekEnding(back: number): string {
  const [y, m, d] = AS_OF.split('-').map(Number)
  const at = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) - back * 7))
  return at.toISOString().slice(0, 10)
}

/** A deterministic number in [0, 1) from two integers. */
function noise(a: number, b: number): number {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43_758.5453
  return x - Math.floor(x)
}

type Source = (typeof SOURCE)[number]

function weeksOf([, , , base, growth, margin, every, depth]: Source, seed: number): Week[] {
  return Array.from({ length: WEEK_COUNT }, (_, i) => {
    const promo = every > 0 && (i + seed) % every === 0
    const season = 1 + Math.sin((i + seed * 2) / 4.2) * 0.12
    const lift = promo ? 1.45 : 1
    const revenue = Math.round(
      base * (1 + growth * (i - WEEK_COUNT / 2)) * season * lift * (0.9 + noise(seed, i) * 0.2),
    )
    const discount = promo ? depth * (0.85 + noise(i, seed) * 0.3) : noise(seed + 7, i) * 0.04
    const weekMargin = margin - discount * 0.8 + (noise(seed + 3, i) - 0.5) * 0.06
    return {
      ending: weekEnding(WEEK_COUNT - 1 - i),
      revenue: Math.max(0, revenue),
      profit: Math.round(Math.max(0, revenue) * weekMargin),
      promo,
      discount,
    }
  })
}

const HISTORY = SOURCE.map((source, i) => ({ source, weeks: weeksOf(source, i + 1) }))

/** Every product over the last `range` weeks and the same span before it. */
export function productsFor(range: Range): ProductPeriod[] {
  const n = RANGE_WEEKS[range]
  return HISTORY.map(({ source, weeks }) => {
    const [name, sku, category, , , , , , state] = source
    const empty = state !== 'selling'
    return {
      id: sku.toLowerCase(),
      name,
      sku,
      category,
      state,
      weeks: empty ? [] : weeks.slice(WEEK_COUNT - n),
      before: empty ? [] : weeks.slice(WEEK_COUNT - 2 * n, WEEK_COUNT - n),
    }
  })
}

/** The three guardrails a reader tunes: a weekly sales target, a margin floor and a discount ceiling. */
export type Guardrails = { target: number; floor: number; ceiling: number }

export type Verdict = 'on-track' | 'at-risk' | 'off-track'

/** How one week reads on the promo strip. */
export type WeekMark = 'promo' | 'loss' | 'target' | 'quiet'

/** One product scored against the guardrails: what a table row draws. */
export type ScoredProduct = {
  id: string
  name: string
  sku: string
  category: Category
  state: ProductState
  revenue: number
  revenueBefore: number
  profit: number
  margin: number
  discount: number
  weekly: readonly number[]
  weeklyBefore: readonly number[]
  marks: readonly { ending: string; mark: WeekMark }[]
  checks: readonly { label: MessageDescriptor; met: boolean }[]
  met: number
  verdict: Verdict | null
}

const sum = (weeks: readonly Week[], pick: (w: Week) => number): number =>
  weeks.reduce((t, w) => t + pick(w), 0)

export function score(product: ProductPeriod, rails: Guardrails): ScoredProduct {
  const revenue = sum(product.weeks, (w) => w.revenue)
  const profit = sum(product.weeks, (w) => w.profit)
  const margin = revenue === 0 ? 0 : profit / revenue
  const discount = revenue === 0 ? 0 : sum(product.weeks, (w) => w.discount * w.revenue) / revenue
  const weeklyMean = product.weeks.length === 0 ? 0 : revenue / product.weeks.length
  const checks = [
    { label: msg`Revenue`, met: weeklyMean >= rails.target },
    { label: msg`Margin`, met: margin >= rails.floor / 100 },
    { label: msg`Discount`, met: discount < rails.ceiling / 100 },
  ]
  const met = checks.filter((c) => c.met).length
  const selling = product.state === 'selling'
  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    category: product.category,
    state: product.state,
    revenue,
    revenueBefore: sum(product.before, (w) => w.revenue),
    profit,
    margin,
    discount,
    weekly: product.weeks.map((w) => w.revenue),
    weeklyBefore: product.before.map((w) => w.revenue),
    marks: product.weeks.map((w) => ({
      ending: w.ending,
      mark: w.promo
        ? w.profit < 0
          ? 'loss'
          : 'promo'
        : w.revenue >= rails.target
          ? 'target'
          : 'quiet',
    })),
    checks,
    met: selling ? met : 0,
    verdict: !selling ? null : met === 3 ? 'on-track' : met === 2 ? 'at-risk' : 'off-track',
  }
}
