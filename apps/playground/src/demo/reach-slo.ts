/** Seeded SLOs of a clinic-booking platform, measured at a fixed instant so every shot reads the same. */

import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'

export type SloTeam = 'platform' | 'payments' | 'growth' | 'data' | 'sre'
export type SloService =
  | 'database'
  | 'bell'
  | 'layers'
  | 'receipt'
  | 'shield'
  | 'calendar'
  | 'wallet'
  | 'video'
  | 'webhook'
  | 'globe'
  | 'card'
  | 'file'
  | 'lock'
  | 'search'
  | 'scale'
  | 'mail'
  | 'activity'
export type SloAlert = 'quiet' | 'ticket' | 'paging'
export type SloState = 'exhausted' | 'risk' | 'healthy'
export type SloWindowDays = 7 | 28 | 30

/** One SLO as the store keeps it: its own objective and window, and the bad-event share it saw per window. */
export type Slo = {
  id: string
  name: string
  service: string
  kind: SloService
  team: SloTeam
  /** The SLO's own objective, a fraction (0.9995). */
  target: number
  /** The SLO's own rolling window in days. */
  window: SloWindowDays
  /** The share of bad events over the last 7, 28 and 30 days. */
  bad: Readonly<Record<SloWindowDays, number>>
  /** The share of bad events over the window before the current one, at the own window. */
  badBefore: number
  alert: SloAlert
  muted: boolean
  /** Budget left at the own objective, one reading every 3 days over the last 90 days, oldest first. */
  history: readonly number[]
}

/** One SLO read at an objective and a window: what the page draws. */
export type SloReading = Slo & {
  objective: number
  days: SloWindowDays
  /** Budget left, a fraction: 1 is untouched, 0 spent, below 0 overspent. */
  left: number
  /** The same in percent at one decimal, as the table's delta column takes it. */
  leftPct: number
  /** Budget left in the window before, read the same way. */
  leftBefore: number
  state: SloState
  /** When the budget runs out at the current burn; past for a spent budget. */
  runsOut: Date
}

/** The instant every figure is measured at. */
export const SLO_AS_OF = new Date(Date.UTC(2026, 10, 24, 9, 40))

/** The reader's fixed clock, a few minutes after the evaluation, so ages read the same in every shot. */
export const SLO_NOW = new Date(SLO_AS_OF.getTime() + 6 * 60_000)

export const SLO_TEAMS = {
  platform: msg`Platform`,
  payments: msg`Payments`,
  growth: msg`Growth`,
  data: msg`Data`,
  sre: msg`SRE`,
} as const satisfies Record<SloTeam, MessageDescriptor>

const DAY_MS = 86_400_000

const SOURCE = [
  ['Booking write success', 'booking-api', 'database', 'platform', 0.9995, 30, -0.71, 'ticket'],
  ['Reminder SMS delivery', 'sms-gateway', 'bell', 'growth', 0.995, 28, -0.48, 'quiet'],
  ['Search index freshness', 'indexer', 'layers', 'data', 0.99, 7, -0.29, 'ticket'],
  ['Invoice run on time', 'billing-cron', 'receipt', 'payments', 0.995, 30, -0.12, 'quiet'],
  ['Insurance check latency', 'claims-proxy', 'shield', 'payments', 0.999, 28, -0.04, 'quiet'],
  ['Calendar sync freshness', 'calendar-sync', 'calendar', 'platform', 0.995, 28, 0.06, 'quiet'],
  ['Payment capture availability', 'payments-api', 'wallet', 'payments', 0.999, 28, 0.14, 'quiet'],
  ['Video room join latency', 'rooms-edge', 'video', 'platform', 0.99, 28, 0.22, 'quiet'],
  ['Webhook delivery success', 'hooks-dispatch', 'webhook', 'platform', 0.999, 28, 0.31, 'paging'],
  ['Patient portal availability', 'portal-web', 'globe', 'growth', 0.9995, 30, 0.44, 'quiet'],
  ['Refund turnaround', 'billing-worker', 'receipt', 'payments', 0.99, 7, 0.51, 'quiet'],
  ['Card tokenise latency', 'payments-api', 'card', 'payments', 0.999, 28, 0.58, 'quiet'],
  ['Export job success', 'exports', 'file', 'data', 0.995, 30, 0.63, 'quiet'],
  ['Sign-in availability', 'auth-edge', 'lock', 'sre', 0.9999, 30, 0.69, 'quiet'],
  ['Directory search latency', 'search-api', 'search', 'data', 0.99, 7, 0.74, 'quiet'],
  ['Ledger reconciliation', 'recon-worker', 'scale', 'payments', 0.995, 28, 0.81, 'quiet'],
  ['Email delivery success', 'mail-relay', 'mail', 'growth', 0.99, 28, 0.87, 'quiet'],
  ['Status page uptime', 'status-web', 'activity', 'sre', 0.999, 30, 0.92, 'quiet'],
] as const satisfies readonly (readonly [
  string,
  string,
  SloService,
  SloTeam,
  number,
  SloWindowDays,
  number,
  SloAlert,
])[]

/** The two SLOs whose alerts are muted. */
const MUTED = new Set([1, 4])

const WINDOWS: readonly SloWindowDays[] = [7, 28, 30]

const round = (v: number, digits: number): number => Math.round(v * 10 ** digits) / 10 ** digits

/** The seeded store: a bad-event share per window that swings most over 7 days, so the window changes the ranking. */
export const SLOS: readonly Slo[] = SOURCE.map(
  ([name, service, kind, team, target, window, left, alert], i) => {
    const ownBad = (1 - left) * (1 - target)
    const swing = (days: SloWindowDays): number =>
      days === window ? 1 : 1 + (days === 7 ? 0.55 : 0.12) * Math.sin(i * 1.3 + days)
    const bad = Object.fromEntries(
      WINDOWS.map((days) => [days, round(ownBad * swing(days), 7)]),
    ) as Record<SloWindowDays, number>
    // Two SLOs crossed zero in this window; the rest moved a little.
    const leftBefore = i === 3 || i === 4 ? 0.05 * i : left + 0.12 * Math.cos(i * 0.9) + 0.04
    const start = Math.min(0.96, left + 0.35 + 0.1 * Math.sin(i))
    return {
      id: `slo-${i + 1}`,
      name,
      service,
      kind,
      team,
      target,
      window,
      bad,
      badBefore: round((1 - leftBefore) * (1 - target), 7),
      alert,
      muted: MUTED.has(i),
      history: Array.from({ length: 30 }, (_, k) =>
        round(start + (left - start) * (k / 29) + 0.06 * Math.sin(k * 0.7 + i) * (1 - k / 29), 3),
      ),
    }
  },
)

/** An objective the reader may read every SLO at, or each SLO's own. */
export type SloObjective = 'own' | '99' | '99.5' | '99.9'
/** A window the reader may read every SLO over, or each SLO's own. */
export type SloWindow = 'own' | '7d' | '28d' | '30d'

const OBJECTIVE = { '99': 0.99, '99.5': 0.995, '99.9': 0.999 } as const
const WINDOW_DAYS = { '7d': 7, '28d': 28, '30d': 30 } as const

/** Budget left from the bad-event share and an objective: the share of the allowance not yet spent. */
const budgetLeft = (bad: number, objective: number): number => 1 - bad / (1 - objective)

const stateOf = (left: number): SloState =>
  left < 0 ? 'exhausted' : left < 0.25 ? 'risk' : 'healthy'

/** Every SLO read at one objective and one window, worst first: the index the page ranks. */
export function readSlos(
  slos: readonly Slo[],
  objective: SloObjective,
  window: SloWindow,
): SloReading[] {
  return slos
    .map((slo): SloReading => {
      const target = objective === 'own' ? slo.target : OBJECTIVE[objective]
      const days = window === 'own' ? slo.window : WINDOW_DAYS[window]
      const left = budgetLeft(slo.bad[days], target)
      // At the current burn the allowance lasts days / (1 - left) from the window's start.
      const runway = (days * left) / (1 - left)
      return {
        ...slo,
        objective: target,
        days,
        left,
        leftPct: round(left * 100, 0),
        // The window before keeps the ratio the own window saw against its own before.
        leftBefore: budgetLeft((slo.badBefore * slo.bad[days]) / slo.bad[slo.window], target),
        state: stateOf(left),
        runsOut: new Date(SLO_AS_OF.getTime() + Math.round(runway) * DAY_MS),
      }
    })
    .toSorted((a, b) => a.left - b.left)
}
