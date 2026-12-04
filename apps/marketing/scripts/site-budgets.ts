import { join } from "node:path";

import { readRaiseFiles } from "../../../packages/basalt-ui/scripts/check-budgets/raises";
import base from "../site-budgets.json";

export type SiteBudgets = typeof base;

export function readSiteBudgets(dir = join(import.meta.dir, "../site-budget-raises")): SiteBudgets {
  const budgets = { ...base };
  for (const [row, files] of readRaiseFiles(dir)) {
    if (!Object.hasOwn(base, row)) throw new Error(`Unknown site budget row: ${row}`);
    const key = row as keyof SiteBudgets;
    for (const [name, text] of files) {
      const path = join(dir, row, name);
      if (key === "staticModuleJsGzip" || key === "guideCls")
        throw new Error(`${path}: ${key} must stay at zero`);
      const entry = JSON.parse(text) as { by?: unknown; reason?: unknown } | null;
      const { by, reason } = entry ?? {};
      if (
        !/^issue-\d+\.json$/.test(name) ||
        typeof by !== "number" ||
        !Number.isFinite(by) ||
        by <= 0 ||
        (key !== "cls" && !Number.isSafeInteger(by)) ||
        typeof reason !== "string" ||
        !reason.trim()
      ) {
        throw new Error(`${path}: expected issue-<n>.json with a positive delta and a reason`);
      }
      budgets[key] += by;
    }
  }
  return budgets;
}
