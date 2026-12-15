import { col, DataTable, TableToolbar, useDataTable } from "basalt-ui/table";
import type { Tone } from "basalt-ui/table";
import type { ReactElement } from "react";
import { ACCOUNTS, TODAY } from "../../components/hand/data";
import type { Account, Plan, Stage } from "../../components/hand/data";

const STAGE_TONE: Record<Stage, Tone> = {
  trial: "info",
  active: "good",
  risk: "warn",
  churned: "neutral",
};
const STAGE_LABEL: Record<Stage, string> = {
  trial: "Trial",
  active: "Active",
  risk: "At risk",
  churned: "Churned",
};
const PLAN_TONE: Record<Plan, Tone> = { Team: "neutral", Business: "info", Enterprise: "good" };

const c = col<Account>();
const COLUMNS = [
  c.entity("name", { header: "Account", sub: (row) => row.domain, stacked: true, filter: "text" }),
  c.status("stage", {
    header: "Stage",
    options: ["trial", "active", "risk", "churned"],
    labels: STAGE_LABEL,
    tone: (value) => STAGE_TONE[value],
    filter: "multi",
    board: true,
  }),
  c.tags("plans", {
    header: "Plan",
    priority: 2,
    tone: (tag) => PLAN_TONE[tag as Plan] ?? "neutral",
    filter: "multi",
  }),
  c.money("mrr", {
    header: "Revenue",
    currency: "EUR",
    per: "mo",
    digits: 0,
    footer: "sum",
  }),
  c.number("seats", {
    header: "Seats",
    of: (row) => row.seatsBought,
    warnBelow: 0.6,
    badBelow: 0.4,
  }),
  c.spark("usage", {
    header: "Weekly users",
    sentence: (row) => `${row.name}: weekly active users over 12 weeks`,
    points: (row) => row.usage.map((value) => ({ value })),
    form: "area",
    width: 14,
  }),
  c.countdown("renewal", { header: "Renews", warn: 30, bad: 7, priority: 2 }),
];

/** The accounts of the made-up company: one table with its toolbar, switchable to a board by stage or a gallery. */
export function Accounts(): ReactElement {
  const table = useDataTable({
    id: "hand-accounts",
    label: "Accounts",
    columns: COLUMNS,
    data: ACCOUNTS.slice(0, 16),
    getRowId: (row) => row.id,
    mode: { kind: "client" },
    now: TODAY,
    layouts: ["table", "board", "gallery"],
  });
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <TableToolbar table={table} />
      <DataTable table={table} />
    </div>
  );
}
