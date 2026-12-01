/**
 * Paid campaigns over one 30-day window: seeded, deterministic data for /kit/reach/campaigns.
 * The window ends on AS_OF; every figure is derived from fixed tables and a seeded wave.
 */

import { msg } from '@lingui/core/macro'
import type { MessageDescriptor } from '@lingui/core'

export const AS_OF = '2026-11-28'
export const WINDOW = { from: 'Oct 30', to: 'Nov 28' } as const

export type Channel = 'search' | 'social' | 'video' | 'audio' | 'apps'
export type Objective = 'Prospecting' | 'Retargeting' | 'Winback' | 'Brand search'
export type CampaignStatus = 'live' | 'limited' | 'learning'

export type Campaign = {
  id: string
  name: string
  channel: Channel
  market: string
  objective: Objective
  status: CampaignStatus
  spend: number
  budget: number
  impressions: number
  clicks: number
  conversions: number
  /** Conversions in the 30 days before the window; `null` for a campaign that did not run then. */
  conversionsBefore: number | null
  cpa: number
  cpaBefore: number | null
  roas: number
  targetRoas: number
  /** The share of conversions from first-time buyers, 0 to 1. */
  newBuyers: number
  /** Conversions per day over the window, oldest first. */
  daily: readonly number[]
}

export const CHANNEL_LABELS: Readonly<Record<Channel, MessageDescriptor>> = {
  search: msg`Search`,
  social: msg`Social`,
  video: msg`Video`,
  audio: msg`Audio`,
  apps: msg`App store`,
}

export const OBJECTIVE_LABELS: Readonly<Record<Objective, MessageDescriptor>> = {
  Prospecting: msg`Prospecting`,
  Retargeting: msg`Retargeting`,
  Winback: msg`Winback`,
  'Brand search': msg`Brand search`,
}

/** [name, channel, market, objective, status, spend, budget, conversions, change, roas, target, new buyers] */
const SOURCE = [
  [
    'Summit Pack Fall Launch',
    'apps',
    'DE',
    'Prospecting',
    'live',
    71_400,
    82_000,
    2_610,
    -0.094,
    4.1,
    2.5,
    0.84,
  ],
  [
    'Ridgeline Tent Creator Cut',
    'apps',
    'ES',
    'Prospecting',
    'live',
    64_900,
    68_500,
    2_930,
    0.322,
    4.6,
    2.5,
    0.71,
  ],
  [
    'Cinder Boot Evergreen',
    'search',
    'NL',
    'Retargeting',
    'limited',
    55_200,
    55_800,
    5_480,
    -0.351,
    10.9,
    4.0,
    0.17,
  ],
  [
    'Harbor Sling Creator Cut',
    'audio',
    'DE',
    'Prospecting',
    'live',
    52_300,
    56_000,
    702,
    0.241,
    2.1,
    3.0,
    0.69,
  ],
  [
    'Coastal Shell Retarget',
    'video',
    'US',
    'Retargeting',
    'live',
    41_800,
    54_500,
    1_640,
    -0.058,
    5.1,
    4.5,
    0.13,
  ],
  [
    'Pinecrest Fleece Launch',
    'audio',
    'ES',
    'Prospecting',
    'live',
    36_900,
    38_400,
    196,
    0.364,
    0.9,
    2.5,
    0.86,
  ],
  [
    'Cinder Boot Creator Cut',
    'social',
    'GB',
    'Winback',
    'live',
    35_100,
    44_800,
    702,
    0.401,
    2.3,
    3.0,
    0.16,
  ],
  [
    'Summit Pack Brand Terms',
    'apps',
    'US',
    'Brand search',
    'live',
    33_400,
    37_200,
    2_150,
    0.166,
    7.2,
    8.0,
    0.46,
  ],
  [
    'Summit Pack Evergreen',
    'apps',
    'IT',
    'Brand search',
    'live',
    31_700,
    40_100,
    3_520,
    0.021,
    11.4,
    6.0,
    0.43,
  ],
  [
    'Trailmark Jacket Holiday',
    'search',
    'NL',
    'Winback',
    'live',
    28_600,
    29_700,
    2_840,
    0.238,
    12.6,
    6.0,
    0.28,
  ],
  [
    'Ridgeline Tent Retarget',
    'search',
    'DE',
    'Retargeting',
    'live',
    26_200,
    31_000,
    1_930,
    -0.112,
    6.3,
    7.0,
    0.22,
  ],
  [
    'Harbor Sling Spring Preview',
    'social',
    'FR',
    'Prospecting',
    'learning',
    24_800,
    30_000,
    410,
    null,
    1.8,
    3.0,
    0.91,
  ],
  [
    'Pinecrest Fleece Retarget',
    'video',
    'GB',
    'Retargeting',
    'live',
    23_100,
    26_400,
    1_120,
    0.074,
    4.4,
    4.5,
    0.19,
  ],
  [
    'Cinder Boot Brand Terms',
    'search',
    'US',
    'Brand search',
    'live',
    21_900,
    24_000,
    2_380,
    0.052,
    9.8,
    8.0,
    0.39,
  ],
  [
    'Coastal Shell Creator Cut',
    'social',
    'IT',
    'Prospecting',
    'limited',
    20_400,
    20_600,
    380,
    -0.214,
    1.6,
    3.0,
    0.82,
  ],
  [
    'Trailmark Jacket Launch',
    'video',
    'DE',
    'Prospecting',
    'live',
    19_700,
    25_000,
    640,
    0.118,
    3.1,
    3.5,
    0.77,
  ],
  [
    'Summit Pack Winback',
    'social',
    'ES',
    'Winback',
    'live',
    17_300,
    22_500,
    590,
    -0.067,
    3.6,
    4.0,
    0.12,
  ],
  [
    'Ridgeline Tent Evergreen',
    'audio',
    'US',
    'Prospecting',
    'live',
    16_800,
    21_000,
    230,
    0.042,
    1.4,
    2.5,
    0.88,
  ],
  [
    'Harbor Sling Brand Terms',
    'search',
    'GB',
    'Brand search',
    'live',
    15_200,
    16_000,
    1_610,
    0.093,
    10.2,
    8.0,
    0.35,
  ],
  [
    'Pinecrest Fleece Creator Cut',
    'social',
    'FR',
    'Prospecting',
    'learning',
    14_100,
    20_000,
    260,
    null,
    2.2,
    3.0,
    0.93,
  ],
  [
    'Coastal Shell Evergreen',
    'apps',
    'NL',
    'Retargeting',
    'live',
    12_900,
    15_500,
    880,
    -0.143,
    6.8,
    7.0,
    0.21,
  ],
  [
    'Trailmark Jacket Retarget',
    'video',
    'IT',
    'Retargeting',
    'live',
    11_600,
    14_000,
    520,
    0.031,
    4.9,
    4.5,
    0.18,
  ],
  [
    'Cinder Boot Spring Preview',
    'audio',
    'FR',
    'Prospecting',
    'limited',
    10_300,
    10_400,
    95,
    -0.288,
    0.8,
    2.5,
    0.9,
  ],
  [
    'Summit Pack Creator Cut',
    'video',
    'GB',
    'Prospecting',
    'live',
    9_400,
    12_000,
    300,
    0.155,
    2.9,
    3.5,
    0.74,
  ],
  [
    'Ridgeline Tent Winback',
    'social',
    'DE',
    'Winback',
    'live',
    8_100,
    11_000,
    340,
    0.207,
    4.3,
    4.0,
    0.11,
  ],
  [
    'Harbor Sling Retarget',
    'apps',
    'US',
    'Retargeting',
    'live',
    7_200,
    9_000,
    410,
    -0.041,
    5.7,
    7.0,
    0.24,
  ],
  [
    'Pinecrest Fleece Brand Terms',
    'search',
    'IT',
    'Brand search',
    'live',
    6_300,
    7_500,
    690,
    0.064,
    9.1,
    8.0,
    0.33,
  ],
  [
    'Coastal Shell Launch',
    'audio',
    'ES',
    'Prospecting',
    'learning',
    5_100,
    8_000,
    44,
    null,
    0.9,
    2.5,
    0.95,
  ],
  [
    'Trailmark Jacket Evergreen',
    'apps',
    'FR',
    'Brand search',
    'live',
    4_200,
    5_000,
    260,
    0.012,
    7.4,
    8.0,
    0.41,
  ],
  [
    'Cinder Boot Winback',
    'social',
    'NL',
    'Winback',
    'live',
    3_100,
    4_000,
    120,
    -0.102,
    3.3,
    4.0,
    0.09,
  ],
] as const satisfies readonly (readonly [
  string,
  Channel,
  string,
  Objective,
  CampaignStatus,
  number,
  number,
  number,
  number | null,
  number,
  number,
  number,
])[]

/** A seeded wave per campaign: the same 30 points on every load, ending near the window's daily mean. */
function dailyOf(seed: number, total: number, change: number | null): number[] {
  const mean = total / 30
  const slope = (change ?? 0) * mean
  return Array.from({ length: 30 }, (_, d) => {
    const wave = Math.sin((d + seed * 3) / 2.6) * 0.18 + Math.sin((d * 7 + seed) / 5.3) * 0.09
    const drift = (slope * (d - 15)) / 30
    return Math.max(0, Math.round(mean * (1 + wave) + drift))
  })
}

const round2 = (n: number): number => Math.round(n * 100) / 100

export const CAMPAIGNS: readonly Campaign[] = SOURCE.map(
  (
    [
      name,
      channel,
      market,
      objective,
      status,
      spend,
      budget,
      conversions,
      change,
      roas,
      target,
      fresh,
    ],
    i,
  ) => {
    const before = change === null ? null : Math.round(conversions / (1 + change))
    const cpa = round2(spend / conversions)
    const impressions = Math.round(spend * (42 + ((i * 17) % 31)))
    return {
      id: `cmp-${(4127 + i * 389).toString(36)}`,
      name,
      channel,
      market,
      objective,
      status,
      spend,
      budget,
      impressions,
      clicks: Math.round(impressions * (0.012 + ((i * 7) % 13) / 1000)),
      conversions,
      conversionsBefore: before,
      cpa,
      cpaBefore: before === null ? null : round2((spend * (0.92 + ((i * 5) % 9) / 50)) / before),
      roas,
      targetRoas: target,
      newBuyers: fresh,
      daily: dailyOf(i, conversions, change),
    }
  },
)

/** The 30-day budget of the whole account, of which the campaigns spend a share. */
export const ACCOUNT_BUDGET = 1_020_000

/** The figures the stat strip reads, over the rows the table keeps. */
export type CampaignTotals = {
  spend: number
  budget: number
  impressions: number
  clicks: number
  conversions: number
  conversionsBefore: number
  cpa: number
  cpaBefore: number
  roas: number
  targetRoas: number
  belowTarget: number
  live: number
  count: number
}

export function totalsOf(rows: readonly Campaign[]): CampaignTotals {
  const sum = (pick: (c: Campaign) => number): number => rows.reduce((t, c) => t + pick(c), 0)
  const spend = sum((c) => c.spend)
  const conversions = sum((c) => c.conversions)
  const compared = rows.filter((c) => c.conversionsBefore !== null)
  const conversionsBefore = compared.reduce((t, c) => t + (c.conversionsBefore ?? 0), 0)
  const spendBefore = compared.reduce(
    (t, c) => t + (c.cpaBefore ?? 0) * (c.conversionsBefore ?? 0),
    0,
  )
  const revenue = sum((c) => c.spend * c.roas)
  const targetRevenue = sum((c) => c.spend * c.targetRoas)
  return {
    spend,
    budget: sum((c) => c.budget),
    impressions: sum((c) => c.impressions),
    clicks: sum((c) => c.clicks),
    conversions,
    conversionsBefore:
      conversionsBefore + (conversions - compared.reduce((t, c) => t + c.conversions, 0)),
    cpa: conversions === 0 ? 0 : spend / conversions,
    cpaBefore: conversionsBefore === 0 ? 0 : spendBefore / conversionsBefore,
    roas: spend === 0 ? 0 : revenue / spend,
    targetRoas: spend === 0 ? 0 : targetRevenue / spend,
    belowTarget: rows.filter((c) => c.roas < c.targetRoas).length,
    live: rows.filter((c) => c.status === 'live').length,
    count: rows.length,
  }
}
