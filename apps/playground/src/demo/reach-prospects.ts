/**
 * Prospects: thirty companies that fit the customer profile, each with six month-ends of headcount,
 * a buying-intent score, its contacts, an outreach status and an owner. Fixed figures, so every shot
 * reads the same; the owner and the status change only through the stand-in server's writes.
 */

import { msg } from '@lingui/core/macro'
import type { MessageDescriptor } from '@lingui/core'

export const AS_OF = '2026-11-30'

/** The reader: "My accounts" keeps the companies this person owns. */
export const ME = 'Ines Kovac'

export const TEAM = ['Ines Kovac', 'Rafael Mendes', 'Clara Holm', 'Jonah Fisher'] as const
export type Owner = (typeof TEAM)[number] | 'Unassigned'
export const OWNERS: readonly Owner[] = [...TEAM, 'Unassigned']

export type Industry =
  | 'manufacturing'
  | 'healthcare'
  | 'retail'
  | 'logistics'
  | 'software'
  | 'finance'
  | 'marketing'

export const INDUSTRY_LABELS: Readonly<Record<Industry, MessageDescriptor>> = {
  manufacturing: msg`Manufacturing`,
  healthcare: msg`Healthcare`,
  retail: msg`Retail`,
  logistics: msg`Logistics`,
  software: msg`Software`,
  finance: msg`Finance`,
  marketing: msg`Marketing`,
}

export type Intent = 'high' | 'medium' | 'low'
export const INTENTS: readonly Intent[] = ['high', 'medium', 'low']
export const INTENT_LABELS: Readonly<Record<Intent, MessageDescriptor>> = {
  high: msg`High intent`,
  medium: msg`Medium intent`,
  low: msg`Low intent`,
}

export type Status = 'new' | 'researching' | 'contacted' | 'qualified' | 'disqualified'
export const STATUSES: readonly Status[] = [
  'new',
  'researching',
  'contacted',
  'qualified',
  'disqualified',
]
export const STATUS_LABELS: Readonly<Record<Status, MessageDescriptor>> = {
  new: msg`New`,
  researching: msg`Researching`,
  contacted: msg`Contacted`,
  qualified: msg`Qualified`,
  disqualified: msg`Disqualified`,
}

export type Prospect = {
  id: string
  company: string
  industry: Industry
  city: string
  /** Month-end headcount, oldest first: six months to `AS_OF`. */
  headcount: readonly number[]
  size: number
  /** Headcount change over the six months, a fraction. */
  growth: number
  /** Buying intent, 0 to 100, scored from the signals. */
  score: number
  intent: Intent
  contacts: number
  status: Status
  owner: Owner
}

/** The band a score falls in: high from 65, medium from 40. */
export const intentOf = (score: number): Intent =>
  score >= 65 ? 'high' : score >= 40 ? 'medium' : 'low'

type Seed = readonly [string, Industry, string, number, number, number, number, Status, Owner]

const SEEDS: readonly Seed[] = [
  [
    'Alder & Finch Optics',
    'manufacturing',
    'Gothenburg',
    1170,
    6,
    62,
    71,
    'contacted',
    'Rafael Mendes',
  ],
  ['Bluefen Diagnostics', 'healthcare', 'Leiden', 61, 34, 77, 12, 'new', 'Clara Holm'],
  ['Corvane Outfitters', 'retail', 'Bilbao', 59, 9, 48, 9, 'new', 'Unassigned'],
  ['Driftline Freight', 'logistics', 'Antwerp', 272, 14, 69, 28, 'contacted', 'Jonah Fisher'],
  ['Elmwood Clinics', 'healthcare', 'Porto', 139, 1, 51, 19, 'contacted', 'Clara Holm'],
  ['Fallow Grocers', 'retail', 'Lyon', 853, 2, 36, 47, 'researching', 'Jonah Fisher'],
  ['Gantry Supply Co', 'retail', 'Tallinn', 1168, 1, 42, 110, 'disqualified', 'Ines Kovac'],
  ['Hollis Creative', 'marketing', 'Bristol', 38, -4, 27, 5, 'new', 'Unassigned'],
  ['Ironleaf Castings', 'manufacturing', 'Brno', 2390, -7, 31, 88, 'researching', 'Ines Kovac'],
  ['Juniper Robotics', 'manufacturing', 'Eindhoven', 420, 12, 83, 54, 'qualified', 'Rafael Mendes'],
  ['Kelpie Payments', 'finance', 'Dublin', 156, 22, 74, 23, 'new', 'Ines Kovac'],
  ['Larchmont Ledger', 'finance', 'Vilnius', 55, 5, 45, 7, 'researching', 'Unassigned'],
  ['Mossgate Software', 'software', 'Berlin', 220, 18, 88, 31, 'qualified', 'Ines Kovac'],
  ['Northbeam Analytics', 'software', 'Copenhagen', 94, 27, 81, 16, 'contacted', 'Clara Holm'],
  ['Orrin Medical', 'healthcare', 'Basel', 1495, 3, 58, 66, 'contacted', 'Jonah Fisher'],
  ['Pellucid Media', 'marketing', 'Ghent', 49, -2, 22, 4, 'disqualified', 'Unassigned'],
  ['Quayside Haulage', 'logistics', 'Rotterdam', 663, 4, 39, 41, 'new', 'Rafael Mendes'],
  ['Rookery Foods', 'retail', 'Cork', 340, -3, 33, 18, 'researching', 'Unassigned'],
  ['Saltire Capital', 'finance', 'Edinburgh', 68, 11, 66, 14, 'new', 'Ines Kovac'],
  ['Thistle Labs', 'healthcare', 'Oxford', 67, 41, 91, 21, 'qualified', 'Clara Holm'],
  ['Umber Studio', 'marketing', 'Lisbon', 26, 7, 55, 6, 'contacted', 'Jonah Fisher'],
  ['Vantor Steel', 'manufacturing', 'Linz', 3260, -5, 29, 120, 'disqualified', 'Rafael Mendes'],
  ['Wexley Parcel', 'logistics', 'Hamburg', 1352, 8, 63, 73, 'contacted', 'Ines Kovac'],
  ['Yarrow Health', 'healthcare', 'Uppsala', 181, 16, 72, 25, 'researching', 'Unassigned'],
  ['Zephyr Cloudworks', 'software', 'Helsinki', 331, 24, 86, 39, 'new', 'Jonah Fisher'],
  ['Ashby Textiles', 'manufacturing', 'Lodz', 540, 0, 41, 30, 'new', 'Unassigned'],
  ['Brackenridge Bank', 'finance', 'Luxembourg', 961, 2, 47, 58, 'contacted', 'Clara Holm'],
  ['Cinder Kitchenware', 'retail', 'Malmo', 133, 13, 57, 12, 'researching', 'Rafael Mendes'],
  ['Dovetail Logistics', 'logistics', 'Gdansk', 71, 19, 68, 11, 'new', 'Unassigned'],
  ['Ember Signal', 'software', 'Tartu', 50, 31, 79, 9, 'contacted', 'Ines Kovac'],
]

/** Six month-ends from `start` to a total change of `pct` percent, with a fixed wobble so no two lines are smooth alike. */
function headcountOf(start: number, pct: number, seed: number): readonly number[] {
  const WOBBLE = [0, 0.012, -0.008, 0.01, -0.004, 0]
  return Array.from({ length: 6 }, (_, month) => {
    const trend = 1 + (pct / 100) * (month / 5)
    const wobble = WOBBLE[(month + seed) % WOBBLE.length] ?? 0
    return Math.round(start * (trend + (month === 0 || month === 5 ? 0 : wobble)))
  })
}

export const PROSPECTS: readonly Prospect[] = SEEDS.map(
  ([company, industry, city, start, pct, score, contacts, status, owner], i) => {
    const headcount = headcountOf(start, pct, i)
    const first = headcount[0] ?? start
    const size = headcount[5] ?? start
    return {
      id: `prospect-${i + 1}`,
      company,
      industry,
      city,
      headcount,
      size,
      growth: (size - first) / first,
      score,
      intent: intentOf(score),
      contacts,
      status,
      owner,
    }
  },
)
