import { useFormat } from "basalt-ui";
import { Bars, ChartCard, Lines } from "basalt-ui/charts";
import type { ReactElement } from "react";

/** A candidate's five series, each a light and a dark value, as candidates.json holds them. */
export type Candidate = { readonly light: readonly string[]; readonly dark: readonly string[] };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PRODUCTS = [
  { key: "analytics", label: "Analytics", base: 42, step: 3.1 },
  { key: "billing", label: "Billing", base: 30, step: 2.2 },
  { key: "search", label: "Search", base: 24, step: 1.6 },
  { key: "storage", label: "Storage", base: 16, step: 1.9 },
  { key: "messaging", label: "Messaging", base: 9, step: 1.2 },
] as const;
type ProductKey = (typeof PRODUCTS)[number]["key"];
const REQUESTS = MONTHS.map((month, i) => {
  const row: Record<string, number | string> = { month };
  for (const [n, p] of PRODUCTS.entries())
    row[p.key] = Math.round((p.base + p.step * i + Math.sin(i + n) * 2.5) * 10) / 10;
  return row as { month: string } & Record<ProductKey, number>;
});

const QUARTERS = ["Q1 25", "Q2 25", "Q3 25", "Q4 25", "Q1 26", "Q2 26", "Q3 26", "Q4 26"];
const REGIONS = [
  { key: "europe", label: "Europe", base: 120, step: 9 },
  { key: "america", label: "North America", base: 90, step: 11 },
  { key: "asia", label: "Asia Pacific", base: 40, step: 7 },
  { key: "rest", label: "Rest of world", base: 18, step: 2 },
] as const;
type RegionKey = (typeof REGIONS)[number]["key"];
const REVENUE = QUARTERS.map((quarter, i) => {
  const row: Record<string, number | string> = { quarter };
  for (const r of REGIONS) row[r.key] = r.base + r.step * i + ((i * 7) % 5);
  return row as { quarter: string } & Record<RegionKey, number>;
});

const WEEKS = ["W45", "W46", "W47", "W48", "W49", "W50"];
const PRIORITY = [
  { key: "high", label: "High" },
  { key: "medium", label: "Medium" },
  { key: "low", label: "Low" },
] as const;
const TICKETS = WEEKS.map((week, i) => ({
  week,
  high: 6 + ((i * 3) % 5),
  medium: 14 + ((i * 5) % 7),
  low: 9 + ((i * 2) % 6),
}));

const PLANS = [
  { key: "free", label: "Free" },
  { key: "team", label: "Team" },
  { key: "business", label: "Business" },
  { key: "enterprise", label: "Enterprise" },
  { key: "partner", label: "Partner" },
] as const;
const SHARE = MONTHS.slice(6).map((month, i) => ({
  month,
  free: 38 - i * 2,
  team: 24 + i,
  business: 18 + i,
  enterprise: 12 + (i % 2),
  partner: 8,
}));

const TITLES = [
  "Requests by product",
  "Revenue by region",
  "Tickets by priority",
  "Accounts by plan",
];

const SIGNUPS = WEEKS.map((week, i) => ({ week, count: [212, 236, 228, 251, 318, 274][i] ?? 0 }));
const LATENCY = MONTHS.map((month, i) => ({
  month,
  ms: Math.round(182 - i * 4 + Math.sin(i * 1.3) * 9),
}));
const NEUTRAL = {
  line: { light: "var(--basalt-line)", dark: "var(--basalt-line)" },
  bar: { light: "var(--basalt-dim-bar)", dark: "var(--basalt-dim-bar)" },
};

/** One series, the proposed default: the neutral data ink, the accent only on the bar the headline names. */
export function NeutralCharts(): ReactElement {
  const best = SIGNUPS.reduce((top, d) => (d.count > top.count ? d : top));
  const last = LATENCY.at(-1);
  return (
    <div className="grid grid-cols-1 gap-3 @wide:grid-cols-2">
      <ChartCard
        title="Sign-ups per week"
        figure={{ value: String(best.count), period: `best week, ${best.week}` }}
        height="tall"
        chart={() => (
          <Bars
            label="Weekly sign-ups; the best week is highlighted"
            data={SIGNUPS}
            height="fill"
            x={{ value: (d) => d.week }}
            series={[
              {
                mark: "bar" as const,
                key: "count",
                label: "Sign-ups",
                color: NEUTRAL.bar,
                y: (d: (typeof SIGNUPS)[number]) => d.count,
                highlight: (d: (typeof SIGNUPS)[number]) => d.week === best.week,
              },
            ]}
          />
        )}
      />
      <ChartCard
        title="Median response time"
        figure={{ value: `${last?.ms ?? 0} ms`, period: "December" }}
        height="tall"
        chart={() => (
          <Lines
            label="Median response time per month, in milliseconds"
            data={LATENCY}
            height="fill"
            x={{ value: (d) => d.month }}
            series={[
              {
                mark: "line" as const,
                key: "ms",
                label: "Median",
                color: NEUTRAL.line,
                y: (d: (typeof LATENCY)[number]) => d.ms,
              },
            ]}
          />
        )}
      />
    </div>
  );
}

/** What the island waits behind: the four cards loading, each as tall as the ready one. */
export function PaletteChartsFallback(): ReactElement {
  return (
    <div className="grid grid-cols-1 gap-3 @wide:grid-cols-2">
      {TITLES.map((title) => (
        <ChartCard
          key={title}
          title={title}
          figure={{ value: null, period: "" }}
          height="tall"
          phase="loading"
        />
      ))}
    </div>
  );
}

/** The same four charts for every palette on /lab/palette, so the palettes differ only by their colours. */
export function PaletteCharts({ colors }: { colors: Candidate }): ReactElement {
  const f = useFormat();
  const token = (n: number) => ({
    light: colors.light[n - 1] ?? "",
    dark: colors.dark[n - 1] ?? "",
  });
  const lastRequests = REQUESTS.at(-1);
  const total = PRODUCTS.reduce((sum, p) => sum + (lastRequests?.[p.key] ?? 0), 0);
  return (
    <div className="grid grid-cols-1 gap-3 @wide:grid-cols-2">
      <ChartCard
        title="Requests by product"
        figure={{ value: `${f.number(total, { digits: 0 })}M`, period: "December" }}
        height="tall"
        chart={() => (
          <Lines
            label="Monthly requests by product, in millions"
            data={REQUESTS}
            height="fill"
            x={{ value: (d) => d.month }}
            naming="legend"
            series={PRODUCTS.map((p, n) => ({
              mark: "line" as const,
              key: p.key,
              label: p.label,
              color: token(n + 1),
              y: (d: (typeof REQUESTS)[number]) => d[p.key],
            }))}
          />
        )}
      />
      <ChartCard
        title="Revenue by region"
        figure={{ value: "€482K", period: "Q4 26" }}
        height="tall"
        chart={() => (
          <Bars
            label="Quarterly revenue by region, in thousand euros"
            data={REVENUE}
            height="fill"
            x={{ value: (d) => d.quarter }}
            series={REGIONS.map((r, n) => ({
              mark: "bar" as const,
              key: r.key,
              label: r.label,
              color: token(n + 1),
              y: (d: (typeof REVENUE)[number]) => d[r.key],
            }))}
          />
        )}
      />
      <ChartCard
        title="Tickets by priority"
        figure={{ value: "39", period: "W50" }}
        height="tall"
        chart={() => (
          <Bars
            label="Weekly support tickets by priority"
            data={TICKETS}
            height="fill"
            layout="grouped"
            x={{ value: (d) => d.week }}
            series={PRIORITY.map((p, n) => ({
              mark: "bar" as const,
              key: p.key,
              label: p.label,
              color: token(n + 1),
              y: (d: (typeof TICKETS)[number]) => d[p.key],
            }))}
          />
        )}
      />
      <ChartCard
        title="Accounts by plan"
        figure={{ value: "5 plans", period: "share, last six months" }}
        height="tall"
        chart={() => (
          <Bars
            label="Share of accounts by plan per month"
            data={SHARE}
            height="fill"
            layout="normalized"
            x={{ value: (d) => d.month }}
            series={PLANS.map((p, n) => ({
              mark: "bar" as const,
              key: p.key,
              label: p.label,
              color: token(n + 1),
              y: (d: (typeof SHARE)[number]) => d[p.key],
            }))}
          />
        )}
      />
    </div>
  );
}
