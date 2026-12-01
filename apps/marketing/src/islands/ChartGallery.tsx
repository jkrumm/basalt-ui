import { CartesianChart, ChartCard, Heatmap, Lines, Waterfall } from "basalt-ui/charts";
import type { Series } from "basalt-ui/charts";
import type { ReactElement } from "react";
import { useFormat } from "basalt-ui";

type Week = { week: Date; deploys: number; rollbacks: number };
type Day = { day: Date; build: number; mean: number };
type Cell = { day: string; hour: string; rate: number | null };
type Step = { name: string; seconds: number };

const DAY_MS = 24 * 3_600_000;
const START = Date.UTC(2026, 6, 6);

const DEPLOYS = [14, 18, 17, 22, 19, 25, 24, 28, 26, 31, 29, 34];
const ROLLBACKS = [2, 1, 3, 1, 2, 1, 0, 2, 1, 1, 0, 1];
const WEEKS: Week[] = DEPLOYS.map((deploys, i) => ({
  week: new Date(START + i * 7 * DAY_MS),
  deploys,
  rollbacks: ROLLBACKS[i] ?? 0,
}));

/** Median build seconds per day for four weeks, with the mean of the seven days up to each. */
const BUILDS: Day[] = (() => {
  const raw = Array.from({ length: 28 }, (_, i) =>
    Math.round(196 - i * 0.9 + 9 * Math.sin(i * 1.3) + ((i * 37) % 7)),
  );
  return raw.map((build, i) => {
    const span = raw.slice(Math.max(0, i - 6), i + 1);
    return {
      day: new Date(START + i * DAY_MS),
      build,
      mean: Math.round(span.reduce((sum, v) => sum + v, 0) / span.length),
    };
  });
})();

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0"));

/** Failure rate by weekday and hour: none overnight or on a weekend morning, highest on a Friday afternoon. */
const FAILURES: Cell[] = WEEKDAYS.flatMap((day, d) =>
  HOURS.map((hour, h): Cell => {
    if (h < 8 || h > 19 || (d >= 5 && h < 11)) return { day, hour, rate: null };
    const afternoon = Math.max(0, 1 - Math.abs(h - 15) / 4);
    const friday = d === 4 ? 1.8 : 1;
    return {
      day,
      hour,
      rate: Math.round((1.5 + 5 * afternoon * friday + ((d * 13 + h * 7) % 5) * 0.4) * 10) / 10,
    };
  }),
);

const BRIDGE_START = 212;
const BRIDGE: Step[] = [
  { name: "Cache", seconds: -18 },
  { name: "Tests", seconds: -9 },
  { name: "Bundle", seconds: 6 },
  { name: "Install", seconds: -4 },
];

const token = (n: number): { light: string; dark: string } => ({
  light: `var(--basalt-chart-${n})`,
  dark: `var(--basalt-chart-${n})`,
});

const buildSeries: Series<Day>[] = [
  { mark: "bar", key: "build", label: "Median build", color: token(2), y: (d) => d.build },
  {
    mark: "line",
    key: "mean",
    label: "7-day mean",
    color: token(3),
    y: (d) => d.mean,
    weight: "strong",
  },
];

/** What the island waits behind: the same four cards loading, each as tall as the ready one at any width. */
export function ChartGalleryFallback(): ReactElement {
  return (
    <>
      {[
        { title: "Deploys per week", period: "week of 21 Sep" },
        { title: "Build time per day", period: "median, last 28 days" },
        { title: "When do deploys fail?", period: "highest failure rate" },
        { title: "Where did the build time go?", period: "vs last week" },
      ].map(({ title, period }) => (
        <ChartCard
          key={title}
          title={title}
          figure={{ value: null, period }}
          height="tall"
          flat
          phase="loading"
        />
      ))}
    </>
  );
}

/**
 * The site's one hand-written island: four chart kinds in one React tree, so the runtime ships once.
 * A chart measures its box, so the island renders on the client only, behind {@link ChartGalleryFallback}.
 */
export function ChartGallery(): ReactElement {
  const f = useFormat();
  const last = WEEKS.at(-1);
  const lastBuild = BUILDS.at(-1);
  const total = BRIDGE.reduce((sum, d) => sum + d.seconds, BRIDGE_START);
  return (
    <>
      <ChartCard
        title="Deploys per week"
        figure={{ value: `${last?.deploys ?? 0}`, period: "week of 21 Sep" }}
        height="tall"
        flat
        chart={() => (
          <Lines
            label="Deploys and rollbacks per week"
            data={WEEKS}
            height="fill"
            x={{ value: (d) => d.week }}
            series={[
              {
                mark: "line",
                key: "deploys",
                label: "Deploys",
                color: token(1),
                y: (d) => d.deploys,
                area: "fade",
              },
              {
                mark: "line",
                key: "rollbacks",
                label: "Rollbacks",
                color: token(3),
                y: (d) => d.rollbacks,
              },
            ]}
          />
        )}
      />
      <ChartCard
        title="Build time per day"
        figure={{ value: `${lastBuild?.build ?? 0} s`, period: "median, last 28 days" }}
        height="tall"
        flat
        chart={() => (
          <CartesianChart
            label="Median build time per day with its 7-day mean"
            data={BUILDS}
            height="fill"
            x={{ value: (d) => d.day }}
            series={buildSeries}
          />
        )}
      />
      <ChartCard
        title="When do deploys fail?"
        figure={{ value: "Fri 15:00", period: "highest failure rate" }}
        height="tall"
        flat
        chart={(box) => (
          <Heatmap<Cell>
            label="Deploy failure rate by weekday and hour"
            data={FAILURES}
            y={{ value: (d) => d.day, order: WEEKDAYS }}
            x={{ value: (d) => d.hour, order: HOURS, ticks: ["00", "06", "12", "18"] }}
            value={(d) => d.rate}
            color={{ light: "var(--basalt-bad)", dark: "var(--basalt-bad)" }}
            format={(v) => f.percent(v / 100, { digits: 1 })}
            legend={{ label: "Failure rate", format: (v) => f.percent(v / 100, { digits: 0 }) }}
            height={box.height}
          />
        )}
      />
      <ChartCard
        title="Where did the build time go?"
        figure={{
          value: `${total} s`,
          delta: { value: `${total - BRIDGE_START} s`, polarity: "up-bad", label: "vs last week" },
        }}
        height="tall"
        flat
        chart={(box) => (
          <Waterfall
            label="Median build time from last week to this week"
            data={BRIDGE}
            step={(d) => d.name}
            value={(d) => d.seconds}
            ticks="all"
            start={{ label: "Last week", value: BRIDGE_START }}
            total="This week"
            format={(v) => `${Math.round(v)} s`}
            height={box.height}
          />
        )}
      />
    </>
  );
}
