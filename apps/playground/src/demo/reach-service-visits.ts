/**
 * Service visits: eighteen restaurant kitchens and the six contracted services that keep them open,
 * on a three-week day plan around a fixed today. Every figure derives from the day number, so the
 * same window reads the same in every shot; a week other than today's is built the same way.
 */

import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'

export const AS_OF = '2026-11-13'

const DAY_MS = 86_400_000
const WINDOW_DAYS = 21

export type ServiceId = 'clean' | 'pest' | 'grease' | 'hood' | 'cold' | 'fire'

/** What the crew did with a visit: kept and done, missed, booked and waiting for the vendor, or confirmed. */
export type VisitStatus = 'missed' | 'awaiting' | 'confirmed' | 'done'

/** One service's state over the window, worst first: a miss, a visit due with no booking, one awaiting its crew, or covered. */
export type ServiceState = 'missed' | 'due' | 'awaiting' | 'covered'

export const SERVICES: readonly {
  id: ServiceId
  vendor: string
  cycle: number
}[] = [
  { id: 'clean', vendor: 'Brightline Cleaning', cycle: 14 },
  { id: 'pest', vendor: 'Fieldguard Pest', cycle: 21 },
  { id: 'grease', vendor: 'Clearflow Grease', cycle: 28 },
  { id: 'hood', vendor: 'Updraft Hood Co', cycle: 35 },
  { id: 'cold', vendor: 'Frostline Mechanical', cycle: 21 },
  { id: 'fire', vendor: 'Emberstop Safety', cycle: 42 },
]

export const SERVICE_LABELS: Readonly<Record<ServiceId, MessageDescriptor>> = {
  clean: msg`Deep clean`,
  pest: msg`Pest control`,
  grease: msg`Grease trap`,
  hood: msg`Hood vent`,
  cold: msg`Cold room`,
  fire: msg`Fire system`,
}

/** The short names the coverage line uses, so the miss or the due date fits beside the count. */
export const SERVICE_SHORT: Readonly<Record<ServiceId, MessageDescriptor>> = {
  clean: msg`Clean`,
  pest: msg`Pest`,
  grease: msg`Grease`,
  hood: msg`Hood`,
  cold: msg`Cooling`,
  fire: msg`Fire`,
}

/** The service names a sentence takes mid-line, lowercase. */
export const SERVICE_PHRASE: Readonly<Record<ServiceId, MessageDescriptor>> = {
  clean: msg`deep clean`,
  pest: msg`pest control`,
  grease: msg`grease trap`,
  hood: msg`hood vent`,
  cold: msg`cold room`,
  fire: msg`fire system`,
}

export const STATUS_LABELS: Readonly<Record<VisitStatus, MessageDescriptor>> = {
  missed: msg`Missed`,
  awaiting: msg`Awaiting`,
  confirmed: msg`Confirmed`,
  done: msg`Done`,
}

const KITCHENS = [
  ['Harbor Lane Kitchen', 'Maya Lindqvist'],
  ['Copper Pot Bistro', 'Tomas Reyes'],
  ['Northgate Noodles', 'Aisha Bello'],
  ['Elm Street Diner', 'Owen Park'],
  ['Saltmarsh Oysters', 'Priya Raman'],
  ['Old Mill Bakery', 'Felix Braun'],
  ['Juniper Café', 'Lena Ortiz'],
  ['Ferry Dock Fish Fry', 'Samuel Achebe'],
  ['Ridgeway Smokehouse', 'Hana Kobayashi'],
  ['Brickyard Pizzeria', 'Tomas Reyes'],
  ['Lantern Ramen', 'Aisha Bello'],
  ['Meadow Kitchen', 'Owen Park'],
  ['Canal Street Tacos', 'Lena Ortiz'],
  ['Quarry Grill', 'Felix Braun'],
  ['Willow Dumplings', 'Hana Kobayashi'],
  ['Southbank Brasserie', 'Maya Lindqvist'],
  ['Larkspur Deli', 'Samuel Achebe'],
  ['Pier Nine Canteen', 'Priya Raman'],
] as const

/** One day column of the window. */
export type Day = {
  index: number
  iso: string
  date: string
  weekday: MessageDescriptor
  month: MessageDescriptor
}

/** One planned visit on one day. */
export type Visit = {
  id: string
  service: ServiceId
  vendor: string
  day: string
  index: number
  status: VisitStatus
}

/** One service a kitchen contracts, read over the window. */
export type ServiceCoverage = {
  service: ServiceId
  state: ServiceState
  /** The day of the visit that decides the state (the miss, the due date, the one awaiting). */
  day: string | null
}

export type Kitchen = {
  id: string
  kitchen: string
  manager: string
  /** The vendors with a visit in the window: what the search reads as the crew. */
  crews: readonly string[]
  /** Visits by day offset in the window; a day without one is absent. */
  days: Readonly<Record<number, readonly Visit[]>>
  services: readonly ServiceCoverage[]
  covered: number
  /** Covered over contracted, the coverage column's sort value. */
  share: number
}

const WEEKDAYS = [msg`Su`, msg`Mo`, msg`Tu`, msg`We`, msg`Th`, msg`Fr`, msg`Sa`] as const
const MONTHS = [
  msg`January`,
  msg`February`,
  msg`March`,
  msg`April`,
  msg`May`,
  msg`June`,
  msg`July`,
  msg`August`,
  msg`September`,
  msg`October`,
  msg`November`,
  msg`December`,
] as const

const dayNumber = (iso: string): number => Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY_MS)
const isoOf = (n: number): string => new Date(n * DAY_MS).toISOString().slice(0, 10)

/** The Monday that opens the window holding `day` (an ISO day; '' is the fixed today). */
export function windowStart(day: string): string {
  const n = dayNumber(day === '' ? AS_OF : day)
  const weekday = new Date(n * DAY_MS).getUTCDay()
  return isoOf(n - ((weekday + 6) % 7))
}

/** The window's last day. */
export const windowEnd = (start: string): string => isoOf(dayNumber(start) + WINDOW_DAYS - 1)

export function windowDays(start: string): readonly Day[] {
  const first = dayNumber(start)
  return Array.from({ length: WINDOW_DAYS }, (_, index) => {
    const at = new Date((first + index) * DAY_MS)
    return {
      index,
      iso: isoOf(first + index),
      date: String(at.getUTCDate()),
      weekday: WEEKDAYS[at.getUTCDay()] ?? WEEKDAYS[0],
      month: MONTHS[at.getUTCMonth()] ?? MONTHS[0],
    }
  })
}

const STATE_RANK: Readonly<Record<ServiceState, number>> = {
  missed: 0,
  due: 1,
  awaiting: 2,
  covered: 3,
}

/** A visit's status from its day: past ones done or missed, today and later booked, awaiting or not yet booked. */
function statusOf(
  kitchen: number,
  service: number,
  day: number,
  today: number,
): VisitStatus | 'due' {
  const turn = (kitchen * 37 + service * 53 + day * 11) % 20
  if (day < today) return turn < 3 ? 'missed' : 'done'
  if (turn < 5) return 'due'
  return turn < 10 ? 'awaiting' : 'confirmed'
}

/**
 * The plan for the window opening on `start`. `booked` holds the ids of due visits a booking has
 * since turned into awaiting ones (the stand-in server's writes).
 */
export function planFor(start: string, booked: ReadonlySet<string>): readonly Kitchen[] {
  const first = dayNumber(start)
  const today = dayNumber(AS_OF)
  const kitchens = KITCHENS.map(([kitchen, manager], k): Kitchen => {
    const id = `kitchen-${k + 1}`
    const contracted = SERVICES.filter((_, s) => (k + s) % 5 !== 0)
    const byDay: Record<number, Visit[]> = {}
    const services = contracted.map((service): ServiceCoverage => {
      const s = SERVICES.indexOf(service)
      const offset = (k * 7 + s * 5) % service.cycle
      let state: ServiceState = 'covered'
      let decisive: string | null = null
      for (let index = 0; index < WINDOW_DAYS; index += 1) {
        const n = first + index
        if (n % service.cycle !== offset) continue
        const visitId = `${id}-${service.id}-${isoOf(n)}`
        const raw = statusOf(k, s, n, today)
        const read: ServiceState =
          raw === 'due'
            ? booked.has(visitId)
              ? 'awaiting'
              : 'due'
            : raw === 'missed'
              ? 'missed'
              : raw === 'awaiting'
                ? 'awaiting'
                : 'covered'
        if (STATE_RANK[read] < STATE_RANK[state]) {
          state = read
          decisive = isoOf(n)
        }
        if (read === 'due') continue
        const status: VisitStatus = raw === 'due' ? 'awaiting' : raw
        const list = byDay[index] ?? []
        list.push({
          id: visitId,
          service: service.id,
          vendor: service.vendor,
          day: isoOf(n),
          index,
          status,
        })
        byDay[index] = list
      }
      return { service: service.id, state, day: decisive }
    })
    const covered = services.filter((s) => s.state === 'covered').length
    const crews = [...new Set(Object.values(byDay).flatMap((list) => list.map((v) => v.vendor)))]
    return {
      id,
      kitchen,
      manager,
      crews,
      days: byDay,
      services,
      covered,
      share: covered / services.length,
    }
  })
  return kitchens
}

/** The ids of every due visit in the window that has no booking yet: what Book all books. */
export function dueVisits(
  kitchens: readonly Kitchen[],
  kitchenIds?: ReadonlySet<string>,
): readonly string[] {
  return kitchens
    .filter((k) => kitchenIds === undefined || kitchenIds.has(k.id))
    .flatMap((k) =>
      k.services
        .filter((s) => s.state === 'due' && s.day !== null)
        .map((s) => `${k.id}-${s.service}-${s.day}`),
    )
}

/** Turns a message descriptor into the reader's text: the route's `t`. */
export type Text = (descriptor: MessageDescriptor) => string

/** The coverage's one line: the miss first, then the next service due with no booking, then one awaiting its crew. */
export function coverageLine(k: Kitchen, date: (iso: string) => string, t: Text): string {
  const worst = k.services.toSorted(
    (a, b) => STATE_RANK[a.state] - STATE_RANK[b.state] || (a.day ?? '').localeCompare(b.day ?? ''),
  )[0]
  if (worst === undefined || worst.state === 'covered' || worst.day === null)
    return t(msg`On track`)
  const label = t(SERVICE_SHORT[worst.service])
  if (worst.state === 'missed') return t(msg`${label} missed`)
  const due = worst.state === 'due' ? date(worst.day) : ''
  if (worst.state === 'due') return t(msg`${label} due ${due}`)
  return t(msg`${label} awaits crew`)
}
