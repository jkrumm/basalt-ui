import { SitePhoneFrame } from "basalt-ui/static";
import { col, DataTable, TableToolbar, useDataTable } from "basalt-ui/table";
import type { Tone } from "basalt-ui/table";
import { Button } from "basalt-ui/ui/button";
import { useState } from "react";
import type { ReactElement } from "react";
import { LIVE_TABLE, SERVICES } from "../lib/landing";
import type { Service, ServiceStatus } from "../lib/landing";

const TONE: Record<ServiceStatus, Tone> = { healthy: "good", degraded: "warn", down: "bad" };

const c = col<Service>();
const COLUMNS = [
  c.entity("name", { header: LIVE_TABLE.columns.name, sub: (row) => row.team, stacked: true }),
  c.status("status", {
    header: LIVE_TABLE.columns.status,
    options: ["healthy", "degraded", "down"],
    labels: LIVE_TABLE.status,
    tone: (value) => TONE[value],
    filter: "multi",
    board: true,
  }),
  c.number("deploys", { header: LIVE_TABLE.columns.deploys }),
  c.number("p95", { header: LIVE_TABLE.columns.p95, unit: "ms" }),
  c.date("lastDeploy", { header: LIVE_TABLE.columns.lastDeploy }),
];

/**
 * A live `DataTable` over the sample fleet: sort, search, filter and a table, board or gallery layout,
 * with a switch that draws it at phone width. The server renders the complete table.
 */
export function LiveTable(): ReactElement {
  const [phone, setPhone] = useState(false);
  const table = useDataTable({
    id: "landing-services",
    label: LIVE_TABLE.label,
    columns: COLUMNS,
    data: SERVICES,
    getRowId: (row) => row.name,
    mode: { kind: "client" },
    layouts: ["table", "board", "gallery"],
  });
  const view = (
    <>
      <TableToolbar table={table} />
      <DataTable table={table} />
    </>
  );
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Button
        className="hidden self-start @regular:inline-flex"
        aria-pressed={phone}
        onClick={() => setPhone(!phone)}
      >
        {LIVE_TABLE.phone}
      </Button>
      {phone ? (
        <SitePhoneFrame>
          <div className="px-3">{view}</div>
        </SitePhoneFrame>
      ) : (
        <div className="min-w-0">{view}</div>
      )}
    </div>
  );
}
