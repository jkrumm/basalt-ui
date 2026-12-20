import { StatCard } from "basalt-ui/cards";
import { Sparkline } from "basalt-ui/charts";
import { col, DataTable, useDataTable } from "basalt-ui/table";
import type { Tone } from "basalt-ui/table";
import { Badge } from "basalt-ui/ui/badge";
import { Check } from "lucide-react";
import { useFormat } from "basalt-ui";
import { cn } from "basalt-ui/core/cn";
import { useEffect, useRef, useState } from "react";
import type { ReactElement, RefObject } from "react";
import { ACCOUNTS, MRR, RATES, TODAY } from "../../components/hand/data";
import type { Account } from "../../components/hand/data";
import { GUIDED } from "../../components/hand/words";

/** The pause between two steps of the session while it plays. */
const STEP_MS = 1100;
const STEPS = GUIDED.steps.length;

const KIND_TONE: Record<string, "neutral" | "info" | "good" | "warn"> = {
  You: "neutral",
  Skill: "info",
  Part: "info",
  Lint: "warn",
  Doctor: "good",
};

const totals = MRR.map((m) => ({ value: m.total }));
const last = MRR.at(-1)?.total ?? 0;
const growth = last / (MRR.at(-2)?.total ?? last) - 1;
const risky = ACCOUNTS.filter((a) => a.stage === "risk").slice(0, 4);

const c = col<Account>();
const COLUMNS = [
  c.entity("name", { header: "Account", sub: (row) => row.domain, stacked: true }),
  c.money("mrr", { header: "Revenue", currency: "EUR", per: "mo", digits: 0 }),
  c.spark("usage", {
    header: "Weekly users",
    sentence: (row) => `${row.name}: weekly active users over 12 weeks`,
    points: (row) => row.usage.map((value) => ({ value })),
    form: "area",
    width: 14,
  }),
  c.countdown("renewal", { header: "Renews", warn: 30, bad: 7 }),
];
const STAGE: Tone = "warn";

/** Plays the session once it is on screen: one more step every beat, all of them at once for a still page. */
function useSteps(): [RefObject<HTMLDivElement | null>, number] {
  const root = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const element = root.current;
    if (element === null) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timer: number | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        if (still) {
          setShown(STEPS);
          return;
        }
        setShown(1);
        timer = window.setInterval(() => {
          setShown((n) => {
            if (n + 1 >= STEPS) window.clearInterval(timer);
            return Math.min(n + 1, STEPS);
          });
        }, STEP_MS);
      },
      { threshold: 0.35 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, []);
  return [root, shown];
}

/**
 * The guided section's picture: an agent session on the left, one step a beat, and on the right the page it
 * builds, which grows with it. Each step names what kept the agent on the rails (a skill, a part, a lint
 * finding, the doctor); the page is the shipped parts only, so there is no wrong side to show.
 */
export function GuidedSession(): ReactElement {
  const f = useFormat();
  const [root, shown] = useSteps();
  const table = useDataTable({
    id: "hand-risky",
    label: "Accounts at risk",
    columns: COLUMNS,
    data: risky,
    getRowId: (row) => row.id,
    mode: { kind: "client" },
    now: TODAY,
  });
  const done = shown >= STEPS;
  return (
    <div
      ref={root}
      aria-busy={!done}
      className="border-beam-run grid grid-cols-1 overflow-clip rounded-card border border-border bg-card @wide:grid-cols-[2fr_5fr]"
    >
      <div className="flex flex-col gap-3 border-b border-border p-5 @wide:border-e @wide:border-b-0">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-medium text-foreground">{GUIDED.session}</span>
          {done ? (
            <Badge tone="good" dot>
              Done
            </Badge>
          ) : (
            <Badge tone="info" dot>
              Working
            </Badge>
          )}
        </div>
        <ol className="flex flex-col gap-2.5">
          {GUIDED.steps.map((step, i) => {
            const fixed = step.kind === "Lint" && shown > i + 1;
            return (
              <li
                key={step.text}
                className={cn(
                  "flex items-start gap-3 text-sm",
                  i < Math.max(shown, 1) ? "animate-enter-item" : "invisible",
                )}
              >
                <span className="w-16 shrink-0">
                  <Badge tone={fixed ? "good" : (KIND_TONE[step.kind] ?? "neutral")}>
                    {step.kind}
                  </Badge>
                </span>
                <span className={i === 0 ? "text-foreground" : "text-muted-foreground"}>
                  {step.text}
                </span>
                {shown > i + 1 && i > 0 ? (
                  <Check className="ms-auto size-icon shrink-0 text-good" aria-hidden="true" />
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
      <div className="flex min-w-0 flex-col gap-3 bg-background p-5">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="size-2 rounded-full bg-border" />
          <span className="size-2 rounded-full bg-border" />
          <span className="size-2 rounded-full bg-border" />
          <span className="ms-2">{GUIDED.window}</span>
        </div>
        <div className="grid grid-cols-1">
          <div
            className={cn(
              "col-start-1 row-start-1 grid min-h-28 place-items-center rounded-card border border-dashed border-border text-sm text-faint",
              shown >= 3 && "invisible",
            )}
          >
            {GUIDED.steps[0]?.text}
          </div>
          <div
            className={cn(
              "col-start-1 row-start-1 grid grid-cols-1 gap-3 @regular:grid-cols-3",
              shown >= 3 ? "animate-enter-card" : "invisible",
            )}
          >
            <StatCard
              title="Monthly revenue"
              value={f.money(last * 1000, "EUR", { notation: "compact", digits: 1 })}
              delta={{ value: f.percent(growth, { digits: 1, signed: true }), polarity: "up-good" }}
              sub="all plans, this month"
              height={40}
              chart={(box) => (
                <Sparkline
                  points={totals}
                  height={box.height}
                  form="area"
                  tone="info"
                  sentence="Monthly revenue rising"
                />
              )}
            />
            <StatCard
              title="Net retention"
              value={RATES.retention}
              status={{ tone: "good", label: "Above target" }}
              sub="target 110%"
            />
            <StatCard
              title="Churn"
              value={RATES.churn}
              status={shown >= 5 ? { tone: STAGE, label: "Watch" } : undefined}
              delta={{ value: "-0.4 pt", polarity: "up-bad" }}
              sub="of revenue, this month"
            />
          </div>
        </div>
        <div className={shown >= 4 ? "animate-enter-card" : "invisible"}>
          <DataTable table={table} />
        </div>
      </div>
    </div>
  );
}
