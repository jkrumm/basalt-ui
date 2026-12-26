/**
 * Which part pages (/docs/parts/<stem>/) open on a live preview, and which show recipes. Pure names, so the page,
 * the island and the tests read one list without loading the parts.
 */
import { AREA_PREVIEWS } from "../components/components-lab/words";

/** Drawn by islands/wall/charts.tsx; `Lines` and `Bars` here win over the wall's plain ones. */
export const CHART_PREVIEWS = [
  "BandStrip",
  "Bars",
  "CartesianChart",
  "Gauge",
  "Heatmap",
  "IntervalTrack",
  "Lines",
  "MiniBars",
  "RangeNavigator",
  "Sankey",
  "Scatter",
  "Treemap",
  "Waffle",
  "Waterfall",
] as const;

export type ChartName = (typeof CHART_PREVIEWS)[number];

/** The chart recipes (docs/recipes/<name>.md), on the page of the kind each one composes. */
export const RECIPES = {
  "cartesian-chart": [
    "band",
    "candlestick",
    "end-marker",
    "forecast-segment",
    "horizon",
    "lollipop",
    "threshold-recolor",
    "trend-line",
  ],
  lines: ["stacked-scales", "two-pane"],
  bars: ["unit-bars"],
  waffle: ["context-meter"],
} as const satisfies Record<string, readonly string[]>;

export type RecipeName = (typeof RECIPES)[keyof typeof RECIPES][number];

/** The recipes of a part page's file stem. */
export const recipesOf = (stem: string): readonly RecipeName[] =>
  (RECIPES as Record<string, readonly RecipeName[] | undefined>)[stem] ?? [];

const listed = (names: readonly string[], name: string): boolean => names.includes(name);

export const isChart = (name: string): boolean => listed(CHART_PREVIEWS, name);

export const isRecipe = (name: string): boolean =>
  Object.values(RECIPES).some((names) => listed(names, name));

export const isData = (name: string): boolean =>
  [...AREA_PREVIEWS.cards, ...AREA_PREVIEWS.table, ...AREA_PREVIEWS.charts].some((n) => n === name);

/** `Toc`'s wall preview links to anchors of /components, so its own page has none. */
export const isApp = (name: string): boolean =>
  name !== "Toc" &&
  [
    ...AREA_PREVIEWS.page,
    ...AREA_PREVIEWS.controls,
    ...AREA_PREVIEWS.form,
    ...AREA_PREVIEWS.ai,
  ].some((n) => n === name);

export const isStatic = (name: string): name is (typeof AREA_PREVIEWS)["static"][number] =>
  listed(AREA_PREVIEWS.static, name);

/** A part a `PartPreview` island can draw. A static part renders with `StaticPreview.astro` instead. */
export const hasPreview = (name: string): boolean =>
  isChart(name) || isData(name) || isApp(name) || isRecipe(name);

/** A chart measures its box, so its island renders on the client only, behind a box of its height. */
export const measuresBox = (name: string): boolean =>
  isChart(name) || isRecipe(name) || listed(AREA_PREVIEWS.charts, name);
