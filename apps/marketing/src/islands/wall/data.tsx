import { useFormat } from "basalt-ui";
import { BarList, Board, EventList, FocusReadout, KanbanCard, StatCard } from "basalt-ui/cards";
import {
  Bars,
  ChartCard,
  Lines,
  Sankey,
  Sparkline,
  Treemap,
  useChartFocus,
} from "basalt-ui/charts";
import {
  CellMeta,
  CellStack,
  col,
  DataTable,
  DataTableBody,
  TablePager,
  useDataTable,
} from "basalt-ui/table";
import { Table as TableFrame } from "basalt-ui/ui/table";
import type { ReactElement } from "react";
import { AREA_PREVIEWS } from "../../components/components-lab/words";
import { ACCOUNTS, LATENCY, SIGNUPS, TODAY } from "../../components/hand/data";
import type { Account } from "../../components/hand/data";
import { Wall } from "./tile";
import type { PartLinks, Preview } from "./tile";

export type DataArea = "cards" | "table" | "charts";

const series = (n: number) => ({
  light: `var(--basalt-chart-${n})`,
  dark: `var(--basalt-chart-${n})`,
});

const TOP = ACCOUNTS.toSorted((a, b) => b.mrr - a.mrr).slice(0, 6);
const LATEST = LATENCY.slice(-24);

function Figure(): ReactElement {
  const f = useFormat();
  const total = ACCOUNTS.reduce((sum, a) => sum + a.mrr, 0);
  return (
    <StatCard
      title="Monthly revenue"
      value={f.money(total, "EUR", { digits: 0 })}
      delta={{ value: "+8%", polarity: "up-good" }}
      sub="listed accounts"
      height={56}
      chart={(box) => (
        <Sparkline
          form="area"
          height={box.height}
          points={SIGNUPS.map((s) => ({ value: s.organic + s.referral + s.paid }))}
          sentence="Revenue rising over twelve weeks"
        />
      )}
    />
  );
}

function Ranking(): ReactElement {
  const f = useFormat();
  return (
    <BarList
      title="Largest accounts"
      subtitle="by monthly revenue"
      bodyRows={5}
      format={(v) => f.money(v, "EUR", { digits: 0 })}
      items={TOP.map((a) => ({ label: a.name, value: a.mrr }))}
    />
  );
}

const HOUR = 3_600_000;
function Feed(): ReactElement {
  return (
    <EventList
      title="Activity"
      bodyRows="fit"
      now={TODAY}
      items={[
        ["e1", 2, "Mara Lindqvist", "upgraded Juniper Bank to Enterprise"],
        ["e2", 5, "Jonas Weber", "invited three people to Atlas Clinics"],
        ["e3", 27, "Priya Raman", "moved Ridgeway Motors to yearly billing"],
      ].map(([id, hours, actor, title]) => ({
        id: String(id),
        at: TODAY - Number(hours) * HOUR,
        actor: String(actor),
        title: String(title),
      }))}
    />
  );
}

type Deal = { id: string; title: string; meta: readonly [string] };
const deal = (id: string, title: string, owner: string): Deal => ({ id, title, meta: [owner] });
const DEALS = {
  trial: [deal("d1", "Atlas Clinics", "Mara"), deal("d2", "Elm Street Media", "Jonas")],
  talking: [deal("d3", "Ferrous Robotics", "Priya"), deal("d4", "Sable Security", "Aiko")],
  won: [deal("d5", "Juniper Bank", "Tomás")],
};

function Pipeline(): ReactElement {
  return (
    <Board<keyof typeof DEALS, Deal>
      label="Deals"
      move="static"
      columns={[
        { id: "trial", label: "Trial" },
        { id: "talking", label: "Talking", tone: "warn" },
        { id: "won", label: "Won", tone: "good" },
      ]}
      items={DEALS}
      card={(d, move) => <KanbanCard id={d.id} title={d.title} meta={d.meta} move={move} />}
    />
  );
}

const c = col<Account>();
const COLUMNS = [
  c.entity("name", { header: "Account", sub: (row) => row.domain, stacked: true }),
  c.money("mrr", { header: "Revenue", currency: "EUR", per: "mo", digits: 0, card: "value" }),
  c.delta("change", { header: "vs last month", polarity: "up-good", unit: "%", card: "meta" }),
  c.countdown("renewal", { header: "Renews", warn: 30, bad: 7 }),
];

function Table(): ReactElement {
  const table = useDataTable({
    id: "wall-accounts",
    label: "Accounts",
    columns: COLUMNS,
    data: TOP,
    getRowId: (row) => row.id,
    mode: { kind: "client" },
    now: TODAY,
  });
  return <DataTable table={table} />;
}

function Focused(): ReactElement {
  const f = useFormat();
  const focus = useChartFocus(TOP, { announce: (a) => a.name });
  return (
    <div className="flex flex-col gap-3">
      <BarList
        title="Accounts"
        format={(v) => f.money(v, "EUR", { digits: 0 })}
        items={TOP.slice(0, 3).map((a) => ({ label: a.name, value: a.mrr }))}
        focus={{ focus, id: (a) => a.name }}
      />
      <FocusReadout
        focus={focus}
        label="Selected account"
        rest="Point at an account."
        read={(a) => ({
          title: a.name,
          subtitle: a.domain,
          meaning: `${a.plan} plan, owned by ${a.owner}.`,
        })}
      />
    </div>
  );
}

function usePaged(id: string) {
  return useDataTable({
    id,
    label: "Accounts",
    columns: COLUMNS,
    data: ACCOUNTS.slice(0, 12),
    getRowId: (row) => row.id,
    mode: { kind: "client" },
    pager: "pages",
    pageSize: 3,
    pageSizes: [3, 6],
    now: TODAY,
  });
}

function Body(): ReactElement {
  const table = usePaged("wall-body");
  return (
    <TableFrame>
      <DataTableBody table={table} />
    </TableFrame>
  );
}

function Pager(): ReactElement {
  return <TablePager table={usePaged("wall-pager")} />;
}

const PLANS = ["Team", "Business", "Enterprise"] as const;
const FLOW = {
  nodes: [{ id: "Trials" }, { id: "Team" }, { id: "Business" }, { id: "Enterprise" }],
  links: PLANS.map((plan) => ({
    from: "Trials",
    to: plan,
    size: ACCOUNTS.filter((a) => a.plan === plan).length,
  })),
};

function Stacks(): ReactElement {
  const f = useFormat();
  return (
    <ul className="flex flex-col divide-y divide-border text-sm">
      {TOP.slice(0, 3).map((a) => (
        <li key={a.id} className="flex items-center justify-between gap-3 py-2">
          <CellStack text={a.name} sub={a.domain} />
          <CellStack text={f.money(a.mrr, "EUR", { digits: 0 })} sub={`${a.seats} seats`} />
        </li>
      ))}
    </ul>
  );
}

function Metas(): ReactElement {
  return (
    <ul className="flex flex-col divide-y divide-border text-sm">
      {TOP.slice(0, 4).map((a) => (
        <li key={a.id} className="py-2">
          <CellMeta items={[a.name, a.plan, a.owner]} />
        </li>
      ))}
    </ul>
  );
}

const lines = (): ReactElement => (
  <div className="h-56">
    <Lines
      label="API latency per hour, median and 95th percentile"
      data={LATENCY}
      height="fill"
      x={{ value: (d) => d.at }}
      series={[
        { mark: "line", key: "p95", label: "p95", color: series(1), y: (d) => d.p95 },
        { mark: "line", key: "p50", label: "Median", color: series(2), y: (d) => d.p50 },
      ]}
    />
  </div>
);

const bars = (): ReactElement => (
  <div className="h-56">
    <Bars
      label="Weekly sign-ups by channel"
      data={SIGNUPS}
      height="fill"
      x={{ value: (d) => d.week }}
      series={[
        { mark: "bar", key: "organic", label: "Organic", color: series(1), y: (d) => d.organic },
        { mark: "bar", key: "referral", label: "Referral", color: series(2), y: (d) => d.referral },
      ]}
    />
  </div>
);

export const PREVIEWS: Record<(typeof AREA_PREVIEWS)[DataArea][number], Preview> = {
  StatCard: { bare: true, body: () => <Figure /> },
  BarList: { bare: true, body: () => <Ranking /> },
  EventList: { bare: true, wide: true, body: () => <Feed /> },
  Board: { bare: true, wide: true, body: () => <Pipeline /> },
  DataTable: { bare: true, wide: true, body: () => <Table /> },
  FocusReadout: { bare: true, wide: true, body: () => <Focused /> },
  DataTableBody: { wide: true, body: () => <Body /> },
  TablePager: { wide: true, body: () => <Pager /> },
  CellStack: { body: () => <Stacks /> },
  CellMeta: { body: () => <Metas /> },
  ChartCard: {
    bare: true,
    wide: true,
    body: () => (
      <ChartCard
        title="API latency"
        figure={{ value: `${Math.max(...LATENCY.map((d) => d.p95))} ms`, period: "worst p95" }}
        height="tall"
        chart={() => (
          <Lines
            label="API latency, 95th percentile"
            data={LATENCY}
            height="fill"
            x={{ value: (d) => d.at }}
            series={[
              {
                mark: "line",
                key: "p95",
                label: "p95",
                color: series(1),
                y: (d) => d.p95,
                area: "fade",
              },
            ]}
          />
        )}
      />
    ),
  },
  Sankey: {
    wide: true,
    body: () => (
      <div className="h-56">
        <Sankey
          label="Trials by the plan they moved to"
          nodes={FLOW.nodes}
          links={FLOW.links}
          nodeId={(n) => n.id}
          nodeName={(n) => n.id}
          source={(l) => l.from}
          target={(l) => l.to}
          value={(l) => l.size}
          height="fill"
        />
      </div>
    ),
  },
  Treemap: {
    wide: true,
    body: () => (
      <div className="h-56">
        <Treemap
          label="Revenue by account"
          data={TOP}
          id={(a) => a.id}
          name={(a) => a.name}
          value={(a) => a.mrr}
          height="fill"
        />
      </div>
    ),
  },
  Lines: { wide: true, body: lines },
  Bars: { wide: true, body: bars },
  Sparkline: {
    wide: true,
    body: () => (
      <Sparkline
        height={56}
        form="area"
        points={LATEST.map((d) => ({ value: d.p95 }))}
        sentence="95th percentile latency over the last 24 hours"
      />
    ),
  },
};

/** The live parts of one data area, at their real size. */
export function DataWall({ area, links }: { area: DataArea; links: PartLinks }): ReactElement {
  return <Wall names={AREA_PREVIEWS[area]} previews={PREVIEWS} links={links} />;
}

const WAITING: Record<(typeof AREA_PREVIEWS)["charts"][number], Preview> = {
  ChartCard: {
    bare: true,
    wide: true,
    body: () => (
      <ChartCard
        title="API latency"
        figure={{ value: null, period: "worst p95" }}
        height="tall"
        phase="loading"
      />
    ),
  },
  Lines: { wide: true, body: () => <div className="h-56" /> },
  Bars: { wide: true, body: () => <div className="h-56" /> },
  Sparkline: { wide: true, body: () => <div className="h-14" /> },
  Sankey: { wide: true, body: () => <div className="h-56" /> },
  Treemap: { wide: true, body: () => <div className="h-56" /> },
};

/** What the chart wall waits behind: the same tiles, each as tall as the drawn one. */
export function ChartsFallback({ links }: { links: PartLinks }): ReactElement {
  return <Wall names={AREA_PREVIEWS.charts} previews={WAITING} links={links} />;
}
