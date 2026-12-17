import { useFormat } from "basalt-ui";
import { StatCard } from "basalt-ui/cards";
import { Bars, ChartCard, Heatmap, Lines, MiniBars, Sparkline, Waterfall } from "basalt-ui/charts";
import type { ReactElement } from "react";
import {
  ACTIVITY,
  BRIDGE,
  BRIDGE_START,
  HOURS,
  LATENCY,
  SIGNUPS,
  UPTIME,
  WEEKDAYS,
} from "../../components/hand/data";
import type { Cell } from "../../components/hand/data";

const token = (n: number) => ({
  light: `var(--basalt-chart-${n})`,
  dark: `var(--basalt-chart-${n})`,
});
/** One series hue in three strengths, the blue family of the brand series over the card: the channels of one
 * quantity, stacked, read as parts of one bar rather than three unrelated colours. */
const shade = (pct: number) => ({
  light: `color-mix(in oklab, var(--basalt-chart-1) ${pct}%, var(--basalt-surface))`,
  dark: `color-mix(in oklab, var(--basalt-chart-1) ${pct}%, var(--basalt-surface))`,
});
const BAD = { light: "var(--basalt-bad)", dark: "var(--basalt-bad)" };
const SLO = 250;

const TITLES = [
  { title: "API latency", period: "p95, last 72 hours", tile: "@wide:col-span-8" },
  { title: "When people work", period: "busiest hour", tile: "@wide:col-span-4" },
  { title: "Sign-ups by channel", period: "per week", tile: "@wide:col-span-4" },
  { title: "Net new revenue", period: "this month", tile: "@wide:col-span-4" },
] as const;

/** What the island waits behind: the same cards, each as tall as the ready one (the stat cards keep their chart box, which a loading card does not draw). */
export function ChartWallFallback(): ReactElement {
  const [latency, ...rest] = TITLES;
  const card = ({ title, period, tile }: (typeof TITLES)[number]) => (
    <div key={title} className={tile}>
      <ChartCard title={title} figure={{ value: null, period }} height="tall" phase="loading" />
    </div>
  );
  return (
    <div className="grid grid-cols-1 gap-4 @wide:grid-cols-12">
      {card(latency)}
      <div className="flex flex-col justify-between gap-4 @wide:col-span-4">
        <StatCard
          title="Uptime"
          value={null}
          status={{ tone: "good", label: "Met" }}
          sub="objective 99.9%"
          height={32}
          chart={() => null}
        />
        <StatCard
          title="New sign-ups"
          value={null}
          delta={{ value: "+12%", polarity: "up-good" }}
          sub="this week"
          height={40}
          chart={() => null}
        />
        <StatCard
          title="Error rate"
          value={null}
          status={{ tone: "good", label: "Under 0.5%" }}
          sub="of requests, last 24 hours"
          height={40}
          chart={() => null}
        />
      </div>
      {rest.map(card)}
    </div>
  );
}

/** Five chart cards in one React tree, so the runtime ships once; a chart measures its box, so it renders on the client. */
export function ChartWall(): ReactElement {
  const f = useFormat();
  const worst = LATENCY.reduce((a, b) => (b.p95 > a.p95 ? b : a));
  const busiest = ACTIVITY.reduce((a, b) => ((b.sessions ?? 0) > (a.sessions ?? 0) ? b : a));
  const end = BRIDGE.reduce((sum, step) => sum + step.value, BRIDGE_START);
  const met = UPTIME.filter((v) => v >= 99.9).length;
  const weekSignups = SIGNUPS.at(-1);
  return (
    <div className="grid grid-cols-1 gap-4 @wide:grid-cols-12">
      <div className="@wide:col-span-8">
        <ChartCard
          title="API latency"
          figure={{ value: `${worst.p95} ms`, period: "worst p95, during the incident" }}
          height="tall"
          chart={() => (
            <Lines
              label="API latency per hour, median and 95th percentile"
              data={LATENCY}
              height="fill"
              x={{ value: (d) => d.at }}
              refLines={[{ value: SLO, color: BAD, dashed: true, label: "Objective 250 ms" }]}
              series={[
                {
                  mark: "line",
                  key: "p95",
                  label: "p95",
                  color: token(1),
                  y: (d) => d.p95,
                  area: "fade",
                },
                { mark: "line", key: "p50", label: "Median", color: token(3), y: (d) => d.p50 },
              ]}
            />
          )}
        />
      </div>
      <div className="flex flex-col justify-between gap-4 @wide:col-span-4">
        <StatCard
          title="Uptime"
          value="99.96%"
          status={{ tone: "good", label: `${met} of 60 days met` }}
          sub="objective 99.9%"
          height={32}
          chart={(box) => (
            <MiniBars
              form="ticks"
              height={box.height}
              common="good"
              points={UPTIME.map((v) => ({
                value: 1,
                tone: v >= 99.9 ? "good" : v >= 99.5 ? "warn" : "bad",
              }))}
              sentence={`Uptime met the objective on ${met} of 60 days`}
            />
          )}
        />
        <StatCard
          title="New sign-ups"
          value={f.number(
            (weekSignups?.organic ?? 0) + (weekSignups?.referral ?? 0) + (weekSignups?.paid ?? 0),
          )}
          delta={{ value: "+12%", polarity: "up-good" }}
          sub="this week"
          height={40}
          chart={(box) => (
            <MiniBars
              height={box.height}
              points={SIGNUPS.map((s) => ({ value: s.organic + s.referral + s.paid }))}
              highlight="last"
              sentence="Weekly sign-ups rising over twelve weeks"
            />
          )}
        />
        <StatCard
          title="Error rate"
          value="0.21%"
          status={{ tone: "good", label: "Under 0.5%" }}
          sub="of requests, last 24 hours"
          height={40}
          chart={(box) => (
            <Sparkline
              points={LATENCY.slice(-24).map((d) => ({
                value: d.p95 > 300 ? 0.9 : 0.15 + (d.p50 % 7) / 50,
              }))}
              height={box.height}
              threshold={{ value: 0.5, label: "0.5%", breach: "above" }}
              sentence="Error rate under the 0.5% limit in the last 24 hours"
            />
          )}
        />
      </div>
      <div className="@wide:col-span-4">
        <ChartCard
          title="When people work"
          figure={{ value: `${busiest.day} ${busiest.hour}:00`, period: "busiest hour" }}
          height="tall"
          chart={(box) => (
            <Heatmap<Cell>
              label="Active sessions by weekday and hour"
              data={ACTIVITY}
              y={{ value: (d) => d.day, order: WEEKDAYS }}
              x={{ value: (d) => d.hour, order: HOURS, ticks: ["00", "06", "12", "18"] }}
              value={(d) => d.sessions}
              color={token(1)}
              format={(v) => f.number(v)}
              legend={{ label: "Sessions", format: (v) => f.number(v, { notation: "compact" }) }}
              height={box.height}
            />
          )}
        />
      </div>
      <div className="@wide:col-span-4">
        <ChartCard
          title="Sign-ups by channel"
          figure={{ value: f.number(weekSignups?.organic ?? 0), period: "organic, this week" }}
          height="tall"
          chart={() => (
            <Bars
              label="Weekly sign-ups by channel"
              data={SIGNUPS}
              height="fill"
              x={{ value: (d) => d.week }}
              series={[
                {
                  mark: "bar",
                  key: "organic",
                  label: "Organic",
                  color: token(1),
                  y: (d) => d.organic,
                },
                {
                  mark: "bar",
                  key: "referral",
                  label: "Referral",
                  color: shade(58),
                  y: (d) => d.referral,
                },
                { mark: "bar", key: "paid", label: "Paid", color: shade(30), y: (d) => d.paid },
              ]}
            />
          )}
        />
      </div>
      <div className="@wide:col-span-4">
        <ChartCard
          title="Net new revenue"
          figure={{
            value: f.money(end * 1000, "EUR", { notation: "compact", digits: 1, signed: true }),
            period: "this month",
          }}
          height="tall"
          chart={(box) => (
            <Waterfall
              label="Net new monthly revenue by source"
              data={BRIDGE}
              step={(d) => d.name}
              value={(d) => d.value}
              ticks="all"
              total="Net"
              format={(v) => f.money(v * 1000, "EUR", { notation: "compact", digits: 1 })}
              height={box.height}
            />
          )}
        />
      </div>
    </div>
  );
}
