import { useFormat } from "basalt-ui";
import {
  BandStrip,
  Bars,
  CartesianChart,
  ChartCard,
  Gauge,
  Heatmap,
  IntervalTrack,
  Lines,
  MiniBars,
  RangeNavigator,
  Sankey,
  Scatter,
  Treemap,
  Waffle,
  Waterfall,
} from "basalt-ui/charts";
import type {
  BandStripSeries,
  ChartWindowSpans,
  IntervalSeries,
  SeriesColor,
  WindowHandle,
} from "basalt-ui/charts";
import { BASALT } from "basalt-ui/tokens";
import { useMemo, useState } from "react";
import type { ReactElement } from "react";

import { FloorSpread } from "../../../../playground/src/recipes/band";
import { candleSeries } from "../../../../playground/src/recipes/candlestick";
import type { Candle } from "../../../../playground/src/recipes/candlestick";
import { ContextCard, SEED_KINDS } from "../../../../playground/src/recipes/context-meter";
import { ChargePlan } from "../../../../playground/src/recipes/end-marker";
import { GridPrice } from "../../../../playground/src/recipes/forecast-segment";
import { LoadRow, seedLoad } from "../../../../playground/src/recipes/horizon";
import { BudgetLollipop } from "../../../../playground/src/recipes/lollipop";
import { seedPoints, StackedScales } from "../../../../playground/src/recipes/stacked-scales";
import { BelowAlert } from "../../../../playground/src/recipes/threshold-recolor";
import { LeadsTrend } from "../../../../playground/src/recipes/trend-line";
import { seedBars, TwoPane } from "../../../../playground/src/recipes/two-pane";
import { Votes } from "../../../../playground/src/recipes/unit-bars";
import {
  ACCOUNTS,
  ACTIVITY,
  BRIDGE,
  HOURS,
  LATENCY,
  SIGNUPS,
  TODAY,
  WEEKDAYS,
} from "../../components/hand/data";
import type { ChartName, RecipeName } from "../../lib/previews";

const series = (n: number): SeriesColor => ({
  light: `var(--basalt-chart-${n})`,
  dark: `var(--basalt-chart-${n})`,
});
const ink = (token: string): SeriesColor => ({ light: token, dark: token });
const RULE = ink(BASALT.inkMuted);
const BAD = ink("var(--basalt-bad)");

const DAY = 86_400_000;
const HOUR = 3_600_000;
const START = Date.UTC(2026, 9, 1);
const day = (i: number): Date => new Date(START + i * DAY);

/** A wave with a drift: made-up figures that read like a market or a load, and are the same on every build. */
const wave = (i: number, base: number, swing: number, drift = 0): number =>
  base + swing * Math.sin(i / 7) + (swing / 3) * Math.sin(i / 2.3) + drift * i;

const Box = ({ children }: { children: ReactElement }): ReactElement => (
  <div className="h-64">{children}</div>
);

const Card = ({ children }: { children: ReactElement }): ReactElement => (
  <div className="min-w-0 rounded-card border border-border bg-card p-4">{children}</div>
);

const Toggle = ({ label, onClick }: { label: string; onClick: () => void }): ReactElement => (
  <button
    type="button"
    onClick={onClick}
    className="focus-ring rounded-chip border border-border px-3 py-1 text-sm hover:bg-muted"
  >
    {label}
  </button>
);

// ── the chart kinds ──────────────────────────────────────────────────────────────────────────────

/** `morph` glides the marks between two data states; `compare` reads a marked stretch. */
function LinesPreview(): ReactElement {
  const [all, setAll] = useState(true);
  return (
    <Card>
      <div className="flex flex-col gap-3">
        <div>
          <Toggle
            label={all ? "Show the last day" : "Show all three days"}
            onClick={() => setAll(!all)}
          />
        </div>
        <Box>
          <Lines
            label="API latency per hour, median and 95th percentile"
            data={all ? LATENCY : LATENCY.slice(-24)}
            height="fill"
            morph
            compare={{}}
            x={{ value: (d) => d.at }}
            series={[
              { mark: "line", key: "p95", label: "p95", color: series(1), y: (d) => d.p95 },
              { mark: "line", key: "p50", label: "Median", color: series(2), y: (d) => d.p50 },
            ]}
          />
        </Box>
      </div>
    </Card>
  );
}

function BarsPreview(): ReactElement {
  const [recent, setRecent] = useState(false);
  return (
    <Card>
      <div className="flex flex-col gap-3">
        <div>
          <Toggle
            label={recent ? "Show twelve weeks" : "Show six weeks"}
            onClick={() => setRecent(!recent)}
          />
        </div>
        <Box>
          <Bars
            label="Weekly sign-ups by channel"
            data={recent ? SIGNUPS.slice(-6) : SIGNUPS}
            height="fill"
            morph
            compare={{}}
            x={{ value: (d) => d.week }}
            series={[
              {
                mark: "bar",
                key: "organic",
                label: "Organic",
                color: series(1),
                y: (d) => d.organic,
              },
              {
                mark: "bar",
                key: "referral",
                label: "Referral",
                color: series(2),
                y: (d) => d.referral,
              },
            ]}
          />
        </Box>
      </div>
    </Card>
  );
}

const BUILDS = Array.from({ length: 28 }, (_, i) => {
  const build = Math.round(wave(i, 190, 10, -0.9));
  return { day: day(i), build, budget: 170 };
});

const CartesianPreview = (): ReactElement => (
  <Card>
    <Box>
      <CartesianChart
        label="Median build time per day against its budget"
        data={BUILDS}
        height="fill"
        x={{ value: (d) => d.day }}
        series={[
          { mark: "bar", key: "build", label: "Median build", color: series(2), y: (d) => d.build },
          { mark: "line", key: "budget", label: "Budget", color: series(3), y: (d) => d.budget },
        ]}
      />
    </Box>
  </Card>
);

const GaugePreview = (): ReactElement => (
  <Card>
    <Box>
      <Gauge
        label="Weekly budget used"
        value={72}
        height="fill"
        format={(v) => `${v} %`}
        detail="of the weekly budget"
        thresholds={[
          { from: 0, tone: "good", label: "Healthy" },
          { from: 70, tone: "warn", label: "Watch" },
          { from: 90, tone: "bad", label: "Critical" },
        ]}
      />
    </Box>
  </Card>
);

const HeatmapPreview = (): ReactElement => (
  <Card>
    <Box>
      <Heatmap
        label="Sessions by weekday and hour"
        data={ACTIVITY}
        x={{ value: (d) => d.hour, order: HOURS, ticks: ["00", "06", "12", "18"] }}
        y={{ value: (d) => d.day, order: WEEKDAYS }}
        value={(d) => d.sessions}
        height="fill"
      />
    </Box>
  </Card>
);

type State = "up" | "degraded" | "down";
const UPTIME_DAYS = Array.from({ length: 60 }, (_, i) => {
  const state: State = i === 21 ? "down" : i === 47 || i === 48 ? "degraded" : "up";
  return { day: day(i), state };
});
const STATES: readonly (BandStripSeries<(typeof UPTIME_DAYS)[number]> & { key: State })[] = [
  { key: "up", label: "Up", color: series(1) },
  { key: "degraded", label: "Degraded", color: ink("var(--basalt-warn)"), tone: "warn" },
  { key: "down", label: "Down", color: BAD, tone: "bad" },
];

const BandStripPreview = (): ReactElement => (
  <Card>
    <BandStrip
      label="Daily state of the API over 60 days"
      data={UPTIME_DAYS}
      x={{ value: (d) => d.day }}
      height={96}
      states={STATES}
      getBand={(d) => ({ state: d.state })}
    />
  </Card>
);

type Job = { host: string; from: number; to: number; kind: "deploy" | "backup" };
const JOBS: readonly Job[] = [
  { host: "web-1", from: 1, to: 3, kind: "deploy" },
  { host: "web-1", from: 8, to: 9, kind: "backup" },
  { host: "web-2", from: 2, to: 5, kind: "deploy" },
  { host: "web-2", from: 10, to: 12, kind: "deploy" },
  { host: "db-1", from: 0, to: 2, kind: "backup" },
  { host: "db-1", from: 6, to: 11, kind: "backup" },
];
const KINDS: readonly IntervalSeries<Job["kind"]>[] = [
  { key: "deploy", label: "Deploy", color: series(1) },
  { key: "backup", label: "Backup", color: series(2) },
];
const hourAt = (h: number): Date => new Date(TODAY + h * HOUR);

const IntervalTrackPreview = (): ReactElement => (
  <Card>
    <Box>
      <IntervalTrack
        label="Jobs per host over twelve hours"
        data={JOBS}
        getRow={(j) => j.host}
        getStart={(j) => hourAt(j.from)}
        getEnd={(j) => hourAt(j.to)}
        series={KINDS}
        getSeries={(j) => j.kind}
        formatX={(x) => `${String(new Date(x).getUTCHours()).padStart(2, "0")}:00`}
        height="fill"
      />
    </Box>
  </Card>
);

const MiniBarsPreview = (): ReactElement => (
  <Card>
    <MiniBars
      points={SIGNUPS.map((s, i) => ({ value: s.organic, label: `Week ${i + 1}` }))}
      height={72}
      axisLabels={["Week 1", "Week 6", "Week 12"]}
      sentence="Organic sign-ups per week, rising over twelve weeks"
    />
  </Card>
);

const HISTORY = Array.from({ length: 720 }, (_, i) => ({
  at: new Date(TODAY - (720 - i) * DAY),
  value: Math.round(wave(i, 400, 60, 0.4)),
}));
const SPANS: ChartWindowSpans<"3m" | "1y" | "all"> = { "3m": 91, "1y": 365, all: "all" };
const SPAN_OPTIONS = [
  { value: "3m", label: "3 months" },
  { value: "1y", label: "1 year" },
  { value: "all", label: "All" },
];

/** The window is the page's own state here; in an app it is a URL field. */
function RangeNavigatorPreview(): ReactElement {
  const state = useState<ReturnType<WindowHandle<"3m" | "1y" | "all">["useValue"]>[0]>({
    preset: "1y",
  });
  const [value] = state;
  const handle = useMemo<WindowHandle<"3m" | "1y" | "all">>(
    () => ({ useValue: () => state, options: SPAN_OPTIONS }),
    [state],
  );
  const view = RangeNavigator.window(HISTORY, (d) => d.at, value, SPANS);
  return (
    <Card>
      <div className="flex flex-col gap-3">
        <Box>
          <Lines
            label="Requests a day over the chosen window"
            data={view.data}
            height="fill"
            x={{ value: (d) => d.at, domain: view.domain }}
            series={[
              { mark: "line", key: "v", label: "Requests", color: series(1), y: (d) => d.value },
            ]}
          />
        </Box>
        <RangeNavigator
          label="History window"
          data={HISTORY}
          x={(d) => d.at}
          y={(d) => d.value}
          color={series(1)}
          window={handle}
          spans={SPANS}
        />
      </div>
    </Card>
  );
}

const PLANS = ["Team", "Business", "Enterprise"] as const;

function SankeyPreview(): ReactElement {
  return (
    <Card>
      <Box>
        <Sankey
          label="Trials by the plan they moved to"
          nodes={[{ id: "Trials" }, ...PLANS.map((id) => ({ id }))]}
          links={PLANS.map((plan) => ({
            to: plan,
            size: ACCOUNTS.filter((a) => a.plan === plan).length,
          }))}
          nodeId={(n) => n.id}
          nodeName={(n) => n.id}
          source={() => "Trials"}
          target={(l) => l.to}
          value={(l) => l.size}
          height="fill"
        />
      </Box>
    </Card>
  );
}

const ScatterPreview = (): ReactElement => (
  <Card>
    <Box>
      <Scatter
        label="Seats against monthly revenue per account"
        data={ACCOUNTS}
        x={{ value: (a) => a.seats, title: "Seats" }}
        y={{ value: (a) => a.mrr, title: "Revenue a month" }}
        name={(a) => a.name}
        height="fill"
      />
    </Box>
  </Card>
);

const TreemapPreview = (): ReactElement => (
  <Card>
    <Box>
      <Treemap
        label="Revenue by account"
        data={ACCOUNTS.toSorted((a, b) => b.mrr - a.mrr).slice(0, 8)}
        id={(a) => a.id}
        name={(a) => a.name}
        value={(a) => a.mrr}
        height="fill"
      />
    </Box>
  </Card>
);

const WafflePreview = (): ReactElement => (
  <Card>
    <Waffle
      label="Accounts by plan, one cell per account"
      data={PLANS.map((plan) => ({ plan, n: ACCOUNTS.filter((a) => a.plan === plan).length }))}
      id={(d) => d.plan}
      name={(d) => d.plan}
      value={(d) => d.n}
      accent="Enterprise"
      unit={1}
      columns={12}
    />
  </Card>
);

function WaterfallPreview(): ReactElement {
  const f = useFormat();
  return (
    <Card>
      <Box>
        <Waterfall
          label="Net new monthly revenue by source, in thousands of euros"
          data={BRIDGE}
          step={(d) => d.name}
          value={(d) => d.value}
          total="Net"
          ticks="all"
          format={(v) => `€${f.number(v, { digits: 1 })}k`}
          height="fill"
        />
      </Box>
    </Card>
  );
}

const KIND_PREVIEWS: Record<ChartName, () => ReactElement> = {
  BandStrip: BandStripPreview,
  Bars: BarsPreview,
  CartesianChart: CartesianPreview,
  Gauge: GaugePreview,
  Heatmap: HeatmapPreview,
  IntervalTrack: IntervalTrackPreview,
  Lines: LinesPreview,
  MiniBars: MiniBarsPreview,
  RangeNavigator: RangeNavigatorPreview,
  Sankey: SankeyPreview,
  Scatter: ScatterPreview,
  Treemap: TreemapPreview,
  Waffle: WafflePreview,
  Waterfall: WaterfallPreview,
};

// ── the recipes, each on the data it needs ───────────────────────────────────────────────────────

const PRICES = Array.from({ length: 90 }, (_, i) => {
  const floor = Math.round(wave(i, 2.4, 0.35, 0.004) * 1000) / 1000;
  return {
    at: day(i),
    floor,
    bid: Math.round((floor - 0.12 - 0.05 * Math.sin(i / 4)) * 1000) / 1000,
  };
});

const CANDLES: Candle[] = Array.from({ length: 40 }, (_, i) => {
  const open = Math.round(wave(i, 120, 14, 0.3));
  const close = Math.round(wave(i + 1, 120, 14, 0.3) + (i % 3) - 1);
  return {
    at: day(i),
    open,
    close,
    high: Math.max(open, close) + 3 + (i % 4),
    low: Math.min(open, close) - 3 - (i % 5),
  };
});

function CandlestickPreview(): ReactElement {
  return (
    <ChartCard
      title="Daily price"
      chart={(box) => (
        <CartesianChart
          label="Open, high, low and close per day over 40 days"
          data={CANDLES}
          x={{ value: (c) => c.at }}
          y={{ side: "right", domain: ([lo, hi]) => [lo - 8, hi + 8] }}
          series={[candleSeries("up", series(1)), candleSeries("down", BAD)]}
          height={box.height}
        />
      )}
    />
  );
}

const CHARGE = Array.from({ length: 9 }, (_, h) => ({
  at: new Date(TODAY - (2 - h) * HOUR),
  level: [34, 34, 48, 62, 76, 90, 100, 100, 100][h] ?? 100,
}));

const GRID = Array.from({ length: 25 }, (_, hour) => {
  const price = Math.round((0.28 + 0.1 * Math.sin((hour - 9) / 3.8)) * 100) / 100;
  return { hour, price: hour <= 14 ? price : null, forecast: hour >= 14 ? price : null };
});

const OBJECTIVES = [
  { name: "Login", left: 0.82 },
  { name: "Search", left: 0.54 },
  { name: "Checkout", left: 0.18 },
  { name: "Uploads", left: -0.34 },
  { name: "API", left: 0.66 },
  { name: "Sync", left: -0.08 },
  { name: "Mail", left: 0.41 },
];

const LEADS = Array.from({ length: 12 }, (_, m) => ({
  at: new Date(Date.UTC(2026, m, 1)),
  leads: Math.round(120 + m * 9 + 14 * Math.sin(m)),
  prior: Math.round(105 + m * 5 + 11 * Math.cos(m)),
}));

const VOTES = [
  { card: "1", voters: ["ana"] },
  { card: "2", voters: ["ben", "cleo"] },
  { card: "3", voters: ["dee", "eli", "fay", "gus"] },
  { card: "5", voters: ["hal", "ivy", "jo", "kit", "lou", "mo"] },
  { card: "8", voters: ["nia", "oz", "pam"] },
  { card: "13", voters: [] },
];

const RECIPE_PREVIEWS: Record<RecipeName, () => ReactElement> = {
  band: () => (
    <FloorSpread
      days={PRICES}
      alert={2.2}
      colors={{ measure: series(1), compare: series(2), rule: RULE }}
    />
  ),
  candlestick: CandlestickPreview,
  "end-marker": () => <ChargePlan steps={CHARGE} color={series(1)} />,
  "forecast-segment": () => (
    <GridPrice hours={GRID} now={14} cheap={[1, 6]} colors={{ measure: series(1), rule: RULE }} />
  ),
  horizon: () => <LoadRow samples={seedLoad()} color={series(1)} />,
  lollipop: () => (
    <BudgetLollipop objectives={OBJECTIVES} colors={{ measure: series(1), rule: RULE }} />
  ),
  "threshold-recolor": () => (
    <BelowAlert
      prices={PRICES}
      alert={2.3}
      colors={{ measure: series(1), breach: BAD, rule: RULE }}
    />
  ),
  "trend-line": () => (
    <LeadsTrend months={LEADS} colors={{ measure: series(1), compare: series(2) }} />
  ),
  "stacked-scales": () => <StackedScales rows={seedPoints()} />,
  "two-pane": () => <TwoPane bars={seedBars()} />,
  "unit-bars": () => (
    <Card>
      <Box>
        <Votes cards={VOTES} color={series(1)} delayOfVoter={() => undefined} />
      </Box>
    </Card>
  ),
  "context-meter": () => <ContextCard kinds={SEED_KINDS} ask="files" />,
};

/** One chart kind or recipe by name, for a part page. */
export function ChartPreview({ name }: { name: string }): ReactElement {
  const Part = { ...KIND_PREVIEWS, ...RECIPE_PREVIEWS }[name as ChartName | RecipeName];
  return <Part />;
}
