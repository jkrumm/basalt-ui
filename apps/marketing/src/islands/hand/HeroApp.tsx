import { useFormat } from "basalt-ui";
import { BarList, StatCard } from "basalt-ui/cards";
import { ChartCard, Lines, Sparkline } from "basalt-ui/charts";
import { Segmented } from "basalt-ui/ui/segmented";
import { useState } from "react";
import type { ReactElement } from "react";
import { ACCOUNTS, MRR, RATES } from "../../components/hand/data";
import { APP } from "../../components/hand/app-words";

const SERIES = {
  enterprise: { light: "var(--basalt-chart-1)", dark: "var(--basalt-chart-1)" },
  business: { light: "var(--basalt-chart-2)", dark: "var(--basalt-chart-2)" },
  team: { light: "var(--basalt-chart-3)", dark: "var(--basalt-chart-3)" },
} as const;

const SPAN = { "3M": 3, "6M": 6, "12M": 12 } as const;
type Span = keyof typeof SPAN;
const SPANS = Object.keys(SPAN) as Span[];

const last = MRR.at(-1) ?? MRR[0];
const before = MRR.at(-2) ?? MRR[0];
const paying = ACCOUNTS.filter((a) => a.stage === "active" || a.stage === "risk");
const atRisk = ACCOUNTS.filter((a) => a.stage === "risk");
const top = ACCOUNTS.toSorted((a, b) => b.mrr - a.mrr).slice(0, 6);

/**
 * The hero's picture: a revenue page of a made-up app, drawn live from the shipped cards and charts.
 * The rail is page markup (the app's own shell would take the whole viewport); everything right of it
 * is the parts an agent composes.
 */
export function HeroApp(): ReactElement {
  const f = useFormat();
  const [span, setSpan] = useState<Span>("12M");
  const months = MRR.slice(-SPAN[span]);
  const eur = (k: number): string => f.money(k * 1000, "EUR", { notation: "compact", digits: 1 });
  const growth = (last?.total ?? 0) / (before?.total ?? 1) - 1;
  return (
    <div className="grid h-full grid-cols-1 bg-background text-start @wide:grid-cols-[auto_minmax(0,1fr)]">
      <aside
        className="hidden w-52 flex-col gap-6 border-e border-border bg-card px-3 py-4 text-sm text-muted-foreground @wide:flex"
        aria-hidden="true"
      >
        <div className="flex items-center gap-2 px-2 font-semibold text-foreground">
          <span className="size-4 rounded-chip bg-brand-fill" />
          {APP.name}
        </div>
        <ul className="flex flex-col gap-0.5">
          {APP.nav.map((item) => (
            <li
              key={item}
              className={
                item === APP.active
                  ? "rounded-ctrl bg-selected px-2 py-1.5 font-medium text-foreground"
                  : "rounded-ctrl px-2 py-1.5"
              }
            >
              {item}
            </li>
          ))}
        </ul>
        <div className="mt-auto flex items-center gap-2 px-2">
          <span className="grid size-6 place-items-center rounded-full bg-inset text-xs text-foreground">
            ML
          </span>
          {APP.user}
        </div>
      </aside>
      <div className="flex min-w-0 flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="font-head text-lg font-semibold text-foreground">{APP.title}</span>
          <Segmented<Span>
            aria-label="Period"
            value={span}
            onValueChange={setSpan}
            options={SPANS.map((value) => ({ value, label: value }))}
          />
        </div>
        <div className="grid grid-cols-1 gap-3 @regular:grid-cols-2 @wide:grid-cols-4">
          <StatCard
            title="Monthly revenue"
            value={eur(last?.total ?? 0)}
            delta={{ value: f.percent(growth, { digits: 1, signed: true }), polarity: "up-good" }}
            sub="all plans, this month"
            chart={(box) => (
              <Sparkline
                points={months.map((m) => ({ value: m.total }))}
                height={box.height}
                form="area"
                tone="info"
                sentence="Monthly revenue rising every month"
              />
            )}
            height={48}
          />
          <StatCard
            title="Paying accounts"
            value={f.number(paying.length * 53)}
            delta={{ value: "+38", polarity: "up-good" }}
            sub={`${atRisk.length * 11} at risk of churn`}
            chart={(box) => (
              <Sparkline
                points={months.map((m, i) => ({ value: 1100 + i * 18 + m.team * 2 }))}
                height={box.height}
                sentence="Paying accounts growing steadily"
              />
            )}
            height={48}
          />
          <StatCard
            title="Net retention"
            value={RATES.retention}
            status={{ tone: "good", label: "Above target" }}
            sub="target 110%"
            chart={(box) => (
              <Sparkline
                points={months.map((_, i) => ({ value: 109 + i * 0.8 + (i % 3) }))}
                height={box.height}
                reference={110}
                sentence="Net retention above the 110% target"
              />
            )}
            height={48}
          />
          <StatCard
            title="Churn"
            value={RATES.churn}
            delta={{ value: "-0.4 pt", polarity: "up-bad" }}
            sub="of revenue, this month"
            chart={(box) => (
              <Sparkline
                points={months.map((_, i) => ({ value: 3.1 - i * 0.1 + (i % 2) * 0.2 }))}
                height={box.height}
                sentence="Churn falling month over month"
              />
            )}
            height={48}
          />
        </div>
        <div className="grid min-h-88 grid-cols-1 gap-3 @wide:grid-cols-[5fr_3fr]">
          <ChartCard
            title="Revenue by plan"
            figure={{ value: eur(last?.total ?? 0), period: `last ${SPAN[span]} months` }}
            height="fill"
            chart={() => (
              // oxlint-disable-next-line shadcn/no-unknown-classes -- design session 2026-12-15, lab route: a chart draw-in has no shipped motion utility
              <div className="hand-draw h-full">
                <Lines
                  label="Monthly revenue by plan"
                  data={months}
                  height="fill"
                  x={{ value: (m) => m.month }}
                  naming="legend"
                  series={[
                    {
                      mark: "line",
                      key: "enterprise",
                      label: "Enterprise",
                      color: SERIES.enterprise,
                      y: (m) => m.enterprise,
                      area: "fade",
                    },
                    {
                      mark: "line",
                      key: "business",
                      label: "Business",
                      color: SERIES.business,
                      y: (m) => m.business,
                    },
                    {
                      mark: "line",
                      key: "team",
                      label: "Team",
                      color: SERIES.team,
                      y: (m) => m.team,
                    },
                  ]}
                />
              </div>
            )}
          />
          <BarList
            title="Top accounts"
            subtitle="by monthly revenue"
            bodyRows={top.length}
            format={(v) => f.money(v, "EUR", { digits: 0 })}
            items={top.map((a) => ({ label: a.name, value: a.mrr }))}
          />
        </div>
      </div>
    </div>
  );
}
