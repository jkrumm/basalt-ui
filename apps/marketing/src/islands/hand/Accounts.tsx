import { col, DataTable, TableToolbar, useDataTable } from "basalt-ui/table";
import type { Tone } from "basalt-ui/table";
import { usePhone } from "basalt-ui/page";
import { ArchiveRestore, TriangleAlert } from "lucide-react";
import { useState } from "react";
import type { ReactElement } from "react";
import { ACCOUNTS, TODAY } from "../../components/hand/data";
import type { Account, Stage } from "../../components/hand/data";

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

const c = col<Account>();
const BASE = [
  c.entity("name", { header: "Account", sub: (row) => row.domain, stacked: true, filter: "text" }),
  c.status("stage", {
    header: "Stage",
    options: ["trial", "active", "risk", "churned"],
    labels: STAGE_LABEL,
    tone: (value) => STAGE_TONE[value],
    filter: "multi",
    board: true,
    // two values do not fit under the name beside the revenue at 390; the row's warn stripe still marks risk
    card: "detail",
  }),
  c.money("mrr", {
    header: "Revenue",
    currency: "EUR",
    per: "mo",
    digits: 0,
    footer: "sum",
    filter: "range",
    card: "value",
  }),
  c.delta("change", { header: "vs last month", polarity: "up-good", unit: "%", card: "meta" }),
  c.number("seats", {
    header: "Seats",
    of: (row) => row.seatsBought,
    warnBelow: 0.6,
    badBelow: 0.4,
    card: "detail",
  }),
  c.spark("usage", {
    header: "Weekly users",
    sentence: (row) => `${row.name}: weekly active users over 12 weeks`,
    points: (row) => row.usage.map((value) => ({ value })),
    form: "area",
    width: 14,
    card: "detail",
  }),
  c.countdown("renewal", { header: "Renews", warn: 30, bad: 7, priority: 2, card: "detail" }),
];

/**
 * The accounts of the made-up company: every column kind a revenue team reads, filters on the toolbar, selection
 * with bulk actions, a menu per row, pages, grouping by any column, and a board by stage or a gallery of the same rows.
 * The actions change the rows on this page, so the board and the footer follow them.
 */
export function Accounts(): ReactElement {
  // client:only, so the first render already knows the width: the table reads its page size once, at mount
  const phone = usePhone();
  const [rows, setRows] = useState<readonly Account[]>(ACCOUNTS);
  const move = (ids: ReadonlySet<string>, stage: Stage) =>
    setRows((all) => all.map((row) => (ids.has(row.id) ? { ...row, stage } : row)));
  const columns = [
    ...BASE,
    c.actions([
      {
        id: "risk",
        label: "Flag as at risk",
        icon: TriangleAlert,
        enabled: (row: Account) => row.stage !== "risk",
        run: (row: Account) => move(new Set([row.id]), "risk"),
      },
      {
        id: "win-back",
        label: "Win back",
        icon: ArchiveRestore,
        enabled: (row: Account) => row.stage === "churned",
        run: (row: Account) => move(new Set([row.id]), "active"),
      },
    ]),
  ];
  const table = useDataTable({
    id: "hand-accounts",
    label: "Accounts",
    columns,
    data: rows,
    getRowId: (row) => row.id,
    mode: { kind: "client" },
    now: TODAY,
    pager: "pages",
    pageSizes: [8, 12, 24],
    pageSize: phone ? 8 : 12,
    layouts: ["table", "board", "gallery"],
    rowTone: (row) => (row.stage === "risk" ? "warn" : undefined),
    selection: {
      bulk: [
        {
          id: "active",
          label: "Mark active",
          run: ({ rows: chosen }) => move(new Set(chosen.map((row) => row.id)), "active"),
        },
        {
          id: "risk",
          label: "Flag as at risk",
          icon: TriangleAlert,
          run: ({ rows: chosen }) => move(new Set(chosen.map((row) => row.id)), "risk"),
        },
      ],
    },
  });
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <TableToolbar table={table} />
      <DataTable table={table} />
    </div>
  );
}
