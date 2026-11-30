import { BarList, StatCell, StatGroup } from "basalt-ui/cards";
import { Sparkline } from "basalt-ui/charts";
import type { ReactElement } from "react";

const SERVICES = [
  { label: "api", value: 412 },
  { label: "web", value: 268 },
  { label: "worker", value: 190 },
  { label: "docs", value: 96 },
  { label: "cron", value: 41 },
];

/**
 * The charts a page draws with no directive: a strip of figures with sparklines and a ranked list.
 * Both render to HTML at build time and match the browser's picture, so the page keeps its script budget.
 */
export function ChartsStatic(): ReactElement {
  return (
    <>
      <StatGroup variant="strip" label="Fleet this week">
        <StatCell
          title="Deploys"
          value={34}
          delta={{ value: "+17%", polarity: "up-good", label: "vs last week" }}
          chart={(box) => (
            <Sparkline
              points={[14, 18, 17, 22, 19, 25, 24, 28, 26, 31, 29, 34]}
              height={box.height}
              sentence="Deploys per week"
            />
          )}
        />
        <StatCell
          title="Median build"
          value={174}
          unit="s"
          delta={{ value: "-4 s", polarity: "up-bad", label: "vs last week" }}
          chart={(box) => (
            <Sparkline
              points={[212, 205, 198, 201, 190, 186, 181, 184, 179, 176, 178, 174]}
              height={box.height}
              sentence="Median build per week"
            />
          )}
        />
        <StatCell
          title="Services healthy"
          value="6 / 6"
          status={{ tone: "good", label: "all up" }}
          chart={(box) => (
            <Sparkline
              points={[5, 6, 6, 5, 6, 6, 6]}
              height={box.height}
              reference={6}
              sentence="Healthy services per day"
            />
          )}
        />
      </StatGroup>
      <BarList title="Deploys by service" subtitle="last 30 days" items={SERVICES} />
    </>
  );
}
