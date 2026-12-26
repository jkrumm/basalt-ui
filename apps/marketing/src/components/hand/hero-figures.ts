import { PAYMENTS } from "./data";
import type { Plan } from "./data";

/** The payments the hero's feed holds when the page loads: they are already part of the month's total. */
export const SEEDED = 3;
/** Two passes through the payments, then the afternoon starts over, so the figures stay believable. */
export const CYCLE = PAYMENTS.length * 2;

/** What the payments landed since the load add to the month's revenue at this beat, per plan, in thousands of euros. */
export function addedBy(beat: number): Record<Plan, number> {
  const added: Record<Plan, number> = { Enterprise: 0, Business: 0, Team: 0 };
  for (let n = SEEDED; n < SEEDED + (beat % CYCLE); n++) {
    const p = PAYMENTS[n % PAYMENTS.length];
    if (p) added[p.plan] += p.amount / 1000;
  }
  return added;
}
