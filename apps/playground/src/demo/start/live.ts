/**
 * The start page's company, as the live query serves it: at each beat the open order due soonest is
 * received. It leaves the open orders, its value moves from open to received in the week it was
 * placed, it adds to the stock value, and its receipt leads the notes. After `CYCLE` receipts the
 * morning starts over, so the figures stay believable on a page left open.
 */
import { ORDERS, PARTS, TODAY } from '../ref-inventory'
import type { Order, Part } from '../ref-inventory'

const DAY = 86_400_000
const WEEK = 7 * DAY

export type Week = { start: Date; received: number; open: number }

/** A receipt: an open order that arrived while the page was open. */
export type Receipt = { order: Order; at: number }

export type Company = {
  parts: readonly Part[]
  orders: readonly Order[]
  weeks: readonly Week[]
  receipts: readonly Receipt[]
  /** The value the receipts added to the stock. */
  receivedValue: number
}

export function weekHolds(from: number, order: Order): boolean {
  const at = Date.parse(order.ordered)
  return at >= from - DAY / 2 && at < from + WEEK - DAY / 2
}

const OPEN_ORDERS: readonly Order[] = ORDERS.filter((o) => o.state !== 'received').toSorted(
  (a, b) => a.due.localeCompare(b.due),
)

const total = (list: readonly { total: number }[]): number =>
  list.reduce((sum, item) => sum + item.total, 0)

/** Receipts before the morning starts over. */
export const CYCLE = Math.min(4, OPEN_ORDERS.length)
/** Milliseconds between two receipts. */
export const BEAT_MS = 3_500
/** Minutes between two receipts on the page's clock. */
const RECEIPT_MINUTES = 6

/** The company after `beat` receipts; beat 0 is the fixture as it was committed. */
export function companyAt(beat: number): Company {
  const received = OPEN_ORDERS.slice(0, beat).map((o) => ({ ...o, state: 'received' as const }))
  const ids = new Set(received.map((o) => o.id))
  const all = ORDERS.map((o) => received.find((r) => r.id === o.id) ?? o)
  const weeks = Array.from({ length: 10 }, (_, i) => {
    const from = TODAY - (10 - i) * WEEK
    const placed = all.filter((o) => weekHolds(from, o))
    return {
      start: new Date(from),
      received: total(placed.filter((o) => o.state === 'received')),
      open: total(placed.filter((o) => o.state !== 'received')),
    }
  })
  return {
    parts: PARTS,
    orders: OPEN_ORDERS.filter((o) => !ids.has(o.id)),
    weeks,
    receipts: received
      .map((order, i) => ({ order, at: TODAY - (beat - 1 - i) * RECEIPT_MINUTES * 60_000 }))
      .toReversed(),
    receivedValue: total(received),
  }
}

/** Which beat the clock is on: the page's time since load, in receipts, cycling. */
export function beatAt(sinceLoad: number): number {
  return Math.floor(sinceLoad / BEAT_MS) % (CYCLE + 1)
}
