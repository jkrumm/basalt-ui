import { BarList, StatCard } from "basalt-ui/cards";
import { Sparkline } from "basalt-ui/charts";
import type { ReactElement } from "react";
import { ACCOUNTS, MRR, RATES } from "../../components/hand/data";

const top = ACCOUNTS.toSorted((a, b) => b.mrr - a.mrr).slice(0, 4);
const totals = MRR.map((m) => ({ value: m.total }));
const last = MRR.at(-1)?.total ?? 0;
const growth = last / (MRR.at(-2)?.total ?? last) - 1;

/** The guided side of the wipe: the revenue card as basalt-ui's parts draw it. Rendered on the server, no directive. */
export function GuidedClean(): ReactElement {
  return (
    <div className="flex flex-col gap-4 p-6">
      <div className="grid grid-cols-1 gap-3 @regular:grid-cols-3">
        <StatCard
          title="Monthly revenue"
          value={`€${Math.round(last * 10) / 10}K`}
          delta={{ value: `+${Math.round(growth * 1000) / 10}%`, polarity: "up-good" }}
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
          delta={{ value: "-0.4 pt", polarity: "up-bad" }}
          sub="of revenue, this month"
        />
      </div>
      <BarList
        title="Top accounts"
        subtitle="by monthly revenue"
        bodyRows={4}
        format={(v) => `€${Math.round(v / 100) / 10}K`}
        items={top.map((a) => ({ label: a.name, value: a.mrr }))}
      />
    </div>
  );
}
