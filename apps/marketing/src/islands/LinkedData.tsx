import { BarList } from "basalt-ui/cards";
import { Bars, ChartCard, useChartFocus } from "basalt-ui/charts";
import type { ReactElement } from "react";
import { BUILDS, LINKED_DATA } from "../lib/landing";
import type { Service } from "../lib/landing";

const COLOR = { light: "var(--basalt-chart-1)", dark: "var(--basalt-chart-1)" };

const reading = (row: Service): string => `${row.name}: ${row.buildMinutes} ${LINKED_DATA.unit}`;

/** A bar chart and a ranked list on one focus: pointing at either marks the same service in both. */
export function LinkedData(): ReactElement {
  const focus = useChartFocus(BUILDS, { announce: reading });
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 @regular:grid-cols-2">
      <ChartCard
        title={LINKED_DATA.chartTitle}
        height="tall"
        figure={{
          value: LINKED_DATA.figure,
          unit: LINKED_DATA.unit,
          period: focus.readout(LINKED_DATA.period, reading),
        }}
        chart={(box) => (
          <Bars
            label={LINKED_DATA.chartLabel}
            data={BUILDS}
            height={box.height}
            initialSize={{ width: 560 }}
            focus={focus}
            tooltip={false}
            x={{ value: (row) => row.name }}
            series={[
              {
                mark: "bar",
                key: "minutes",
                label: LINKED_DATA.series,
                color: COLOR,
                y: (row) => row.buildMinutes,
              },
            ]}
          />
        )}
      />
      <BarList
        title={LINKED_DATA.listTitle}
        subtitle={LINKED_DATA.period}
        bodyRows={BUILDS.length}
        focus={{ focus, id: (row) => row.name }}
        items={BUILDS.map((row) => ({ label: row.name, value: row.buildMinutes }))}
      />
    </div>
  );
}
