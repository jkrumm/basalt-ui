---
title: First page
description: From an empty folder to a dashboard page with a stat card, a line chart and a data table.
---

You need [Bun](https://bun.sh) and Node. The result is a Vite app in the basalt shell, whose start
page shows one figure, one chart and one table.

## 1. Create the app

```bash
bun create vite my-app --template react-ts --no-interactive
cd my-app
bun install
bun add basalt-ui
./node_modules/.bin/basalt-ui init --profile app --root src
```

`init` ends by running `doctor`, which should report that all checks passed.

## 2. Name the chart color

A series gets its color once, as a light and dark pair. Replace the contents of the series file:

```ts title="src/basalt.tokens.ts"
export default {
  series: {
    site: {
      visits: { light: "#2871c7", dark: "#5190f7" },
    },
  },
} as const;
```

Write its variables:

```bash
./node_modules/.bin/basalt-ui tokens:css --extra src/basalt.tokens.ts --out src/basalt.tokens.css
```

Then record why the series has a hue. In `DESIGN.md`, replace the `_none yet_` row of the Series table:

```md title="DESIGN.md"
| Visits | `visits` | The one metric on the start page |
```

## 3. Write the page

```tsx title="src/routes/_app/index.tsx"
import { createFileRoute } from "@tanstack/react-router";
import { StatCard } from "basalt-ui/cards";
import { ChartCard, Lines } from "basalt-ui/charts";
import { Page, PageBar } from "basalt-ui/page";
import { DataTable, col, useDataTable } from "basalt-ui/table";
import tokens from "../../basalt.tokens";

const DAYS = [
  { day: "Mon", visits: 312 },
  { day: "Tue", visits: 358 },
  { day: "Wed", visits: 341 },
  { day: "Thu", visits: 402 },
  { day: "Fri", visits: 437 },
];

type Source = { id: string; name: string; visits: number };

const SOURCES: Source[] = [
  { id: "search", name: "Search", visits: 981 },
  { id: "direct", name: "Direct", visits: 562 },
  { id: "links", name: "Links", visits: 307 },
];

const c = col<Source>();
const COLUMNS = [c.entity("name"), c.number("visits")];

export const Route = createFileRoute("/_app/")({
  component: DashboardPage,
});

function DashboardPage() {
  const table = useDataTable({
    id: "sources",
    label: "Sources",
    columns: COLUMNS,
    data: SOURCES,
    getRowId: (source) => source.id,
    mode: { kind: "client" },
  });

  return (
    <Page>
      <PageBar title="Home" />
      <StatCard title="Visits" value={1850} delta={{ value: "+12%", polarity: "up-good" }} />
      <ChartCard
        title="Visits per day"
        chart={(box) => (
          <Lines
            height={box.height}
            label="Visits per day"
            data={DAYS}
            x={{ value: (d) => d.day }}
            series={[
              {
                mark: "line",
                key: "visits",
                label: "Visits",
                color: tokens.series.site.visits,
                y: (d) => d.visits,
              },
            ]}
          />
        )}
      />
      <DataTable table={table} />
    </Page>
  );
}
```

`Page` and `PageBar` frame the screen. `StatCard` shows the figure with its change, `ChartCard` holds
`Lines`, and `DataTable` draws the rows that `useDataTable` describes. On a phone the table turns into a
list by itself.

## 4. Check and run

```bash
bun run check
./node_modules/.bin/basalt-ui doctor
bun run dev
```

`check` lints and builds, and ends like this:

```text
✓ basalt-ui lint: no findings in 11 files.
```

Open the URL that `bun run dev` prints.

## Next

Pass a query as `phase` to a card or a table and it draws its own loading, empty and error states.
Each part has a page with its signature and an example, for instance
[StatCard](https://github.com/jkrumm/basalt-ui/blob/master/packages/basalt-ui/docs/stat-card.md), [Lines](https://github.com/jkrumm/basalt-ui/blob/master/packages/basalt-ui/docs/lines.md) and
[useDataTable](https://github.com/jkrumm/basalt-ui/blob/master/packages/basalt-ui/docs/use-data-table.md).
