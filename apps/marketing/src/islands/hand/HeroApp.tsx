import { useFormat } from "basalt-ui";
import { EventList, StatCard } from "basalt-ui/cards";
import type { EventListItem } from "basalt-ui/cards";
import { ChartCard, Lines, Sparkline } from "basalt-ui/charts";
import { Segmented } from "basalt-ui/ui/segmented";
import { Status } from "basalt-ui/ui/status";
import { useEffect, useRef, useState } from "react";
import type { ReactElement, RefObject } from "react";
import { ACCOUNTS, MRR, PAYMENTS, RATES, TODAY } from "../../components/hand/data";
import type { Payment } from "../../components/hand/data";
import { APP } from "../../components/hand/app-words";

const SERIES = {
  enterprise: { light: "var(--basalt-chart-1)", dark: "var(--basalt-chart-1)" },
  business: { light: "var(--basalt-chart-2)", dark: "var(--basalt-chart-2)" },
  team: { light: "var(--basalt-chart-3)", dark: "var(--basalt-chart-3)" },
} as const;

const SPAN = { "3M": 3, "6M": 6, "12M": 12 } as const;
type Span = keyof typeof SPAN;
const SPANS = Object.keys(SPAN) as Span[];

/** How often a payment lands while the window is on screen. */
const EVERY_MS = 2800;
/** The payments the feed holds when the page loads; one more lands on each beat. */
const SEEDED = 3;
const SHOWN = 5;
/** Two passes through the payments, then the afternoon starts over, so the figures stay believable. */
const CYCLE = PAYMENTS.length * 2;
const MINUTE = 60_000;
/** The afternoon the feed runs on: the made-up company's day, 14:00 UTC. */
const OPENED = TODAY + 14 * 60 * MINUTE;

const last = MRR.at(-1) ?? MRR[0];
const before = MRR.at(-2) ?? MRR[0];
const paying = ACCOUNTS.filter((a) => a.stage === "active" || a.stage === "risk");
const atRisk = ACCOUNTS.filter((a) => a.stage === "risk");

/** The payment that lands on beat n (the list repeats), stamped a few minutes after the one before. */
function paymentAt(n: number): Payment & { id: string; at: number } {
  const p = PAYMENTS[n % PAYMENTS.length] ?? PAYMENTS[0];
  return { ...p, id: `pay-${n}`, at: OPENED + n * 4 * MINUTE + (n % 3) * MINUTE };
}

/** The attribute that stops the motion under it: SiteMotionToggle sets it on the page's main. */
const HELD = '[data-motion="reduced"]';

/**
 * Counts the beats while the root is on screen and the reader allows motion. A still page stays on the first frame,
 * and so does a hero whose motion a reader stopped: an ancestor carries `data-motion="reduced"`, the count goes back
 * to the first frame and counts nothing until the attribute is released.
 */
export function useBeat(root: RefObject<HTMLElement | null>): number {
  const [beat, setBeat] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    const element = root.current;
    if (element === null) return;
    const read = (): void => {
      const stopped = element.closest(HELD) !== null;
      setHeld(stopped);
      if (stopped) setBeat(0);
    };
    // The site script applies a stored pause before the island runs, so no mutation follows it.
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-motion"],
      subtree: true,
    });
    return () => observer.disconnect();
  }, [root]);
  useEffect(() => {
    const element = root.current;
    if (element === null || held) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: number | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer);
      if (entry?.isIntersecting) timer = window.setInterval(() => setBeat((n) => n + 1), EVERY_MS);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [root, held]);
  return beat;
}

/**
 * The hero's picture: a revenue page of a made-up app, drawn live from the shipped cards and charts, and
 * running: a payment lands every few seconds, the figures count it and the month's point on the chart rises.
 * The rail is page markup (the app's own shell would take the whole viewport); everything right of it is the
 * parts an agent composes.
 */
export function HeroApp(): ReactElement {
  const f = useFormat();
  const root = useRef<HTMLDivElement>(null);
  const beat = useBeat(root);
  const [span, setSpan] = useState<Span>("12M");
  const landed = Array.from({ length: SEEDED + (beat % CYCLE) }, (_, n) => paymentAt(n));
  const added = { Enterprise: 0, Business: 0, Team: 0 };
  for (const p of landed) added[p.plan] += p.amount / 1000;
  const newAccounts = landed.filter((p) => p.kind === "new").length;
  const now = (last?.total ?? 0) + added.Enterprise + added.Business + added.Team;
  const months = MRR.slice(-SPAN[span]).map((m, i, all) =>
    i === all.length - 1
      ? {
          ...m,
          enterprise: m.enterprise + added.Enterprise,
          business: m.business + added.Business,
          team: m.team + added.Team,
          total: now,
        }
      : m,
  );
  const eur = (k: number): string => f.money(k * 1000, "EUR", { notation: "compact", digits: 1 });
  const growth = now / (before?.total ?? 1) - 1;
  const feed: EventListItem[] = landed
    .slice(-SHOWN)
    .toReversed()
    .map((p) => ({
      id: p.id,
      at: p.at,
      actor: p.account,
      title: p.text,
      chips: [p.plan],
      status: {
        tone: p.kind === "new" ? "good" : "info",
        label: `+${f.money(p.amount, "EUR", { digits: 0 })}`,
      },
    }));
  return (
    <div
      ref={root}
      className="grid h-full grid-cols-1 bg-background text-start @wide:grid-cols-[auto_minmax(0,1fr)]"
    >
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
          <div className="flex items-center gap-3">
            <span className="font-head text-lg font-semibold text-foreground">{APP.title}</span>
            <Status tone="good">Live</Status>
          </div>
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
            value={eur(now)}
            delta={{ value: f.percent(growth, { digits: 1, signed: true }), polarity: "up-good" }}
            sub="this month so far"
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
            value={f.number(paying.length * 53 + newAccounts)}
            delta={{ value: `+${38 + newAccounts}`, polarity: "up-good" }}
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
            figure={{ value: eur(now), period: `last ${SPAN[span]} months, this one so far` }}
            height="fill"
            chart={() => (
              <div className="chart-draw h-full">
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
          <div className="flex min-h-0 flex-col [&_li:first-of-type]:animate-enter-item">
            <EventList
              title="Payments"
              subtitle="today, as they land"
              items={feed}
              now={landed.at(-1)?.at}
              bodyRows={SHOWN}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
