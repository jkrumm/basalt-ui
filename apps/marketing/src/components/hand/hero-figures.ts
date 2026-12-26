import { MRR, PAYMENTS, TODAY } from "./data";
import type { Payment, Plan } from "./data";

/** The payments the hero's feed holds when the page loads: they are already part of the month's total. */
export const SEEDED = 3;
/** Two passes through the payments, then the afternoon starts over, so the figures stay believable. */
export const CYCLE = PAYMENTS.length * 2;
const MINUTE = 60_000;
/** The afternoon the feed runs on: the made-up company's day, 14:00 UTC. */
const OPENED = TODAY + 14 * 60 * MINUTE;

export type LandedPayment = Payment & { id: string; at: number };

/** The payment that lands on beat n (the list repeats), stamped a few minutes after the one before. */
export function paymentAt(n: number): LandedPayment {
  const p = PAYMENTS[n % PAYMENTS.length] ?? PAYMENTS[0];
  return { ...p, id: `pay-${n}`, at: OPENED + n * 4 * MINUTE + (n % 3) * MINUTE };
}

/** The payments the feed holds at this beat, oldest first. */
export function landedAt(beat: number): LandedPayment[] {
  return Array.from({ length: SEEDED + (beat % CYCLE) }, (_, n) => paymentAt(n));
}

/** What the payments landed after the load add to the month's revenue, per plan, in thousands of euros. */
export function addedBy(landed: readonly LandedPayment[]): Record<Plan, number> {
  const added: Record<Plan, number> = { Enterprise: 0, Business: 0, Team: 0 };
  for (const p of landed.slice(SEEDED)) added[p.plan] += p.amount / 1000;
  return added;
}

/** The month's revenue at this point of the feed, in thousands of euros: the last total and what landed since the load. */
export function monthTotal(landed: readonly LandedPayment[]): number {
  const added = addedBy(landed);
  return (MRR.at(-1)?.total ?? 0) + added.Enterprise + added.Business + added.Team;
}
