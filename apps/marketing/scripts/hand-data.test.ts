import { describe, expect, test } from "bun:test";
import { ACCOUNTS, BRIDGE, BRIDGE_START, MRR } from "../src/components/hand/data";
import { landedAt, monthTotal } from "../src/components/hand/hero-figures";

const last = MRR.at(-1)?.total ?? 0;
const before = MRR.at(-2)?.total ?? 0;
const bridge = BRIDGE.reduce((sum, step) => sum + step.value, BRIDGE_START);

describe("home page revenue figures", () => {
  test("BRIDGE sums to the gain between the last two MRR totals", () => {
    expect(bridge).toBeCloseTo(last - before, 6);
  });

  test("the listed accounts sum to at most 60 % of the last MRR total", () => {
    const listed = ACCOUNTS.reduce((sum, account) => sum + account.mrr, 0) / 1000;
    expect(listed).toBeLessThanOrEqual(last * 0.6);
  });

  test("the hero's gain at rest equals BRIDGE", () => {
    expect(monthTotal(landedAt(0)) - before).toBeCloseTo(bridge, 6);
  });
});
