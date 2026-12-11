import matrix from "../../../../docs/v3/verdicts/astro-matrix.json";

/** One row of the Astro matrix's record (`docs/v3/verdicts/astro-matrix.json`), the fields an article reads. */
type MatrixPart = {
  id: string;
  ssr: string;
  family: string;
  interaction: string;
  best: string;
  staticClean: boolean;
  budget: { js: number; further: number; css: number };
};

export const parts: readonly MatrixPart[] = matrix.parts;

/** The record's first-island cost: React, react-dom and Astro's island runtime, in bytes of gzip. */
export const RUNTIME_BYTES: number = matrix.runtime.js;

export const kb = (bytes: number): number => Math.round((bytes / 1024) * 10) / 10;

const HTML = (part: MatrixPart): string => {
  if (part.ssr === "fail") return "does not render on the server";
  return part.staticClean ? "same as the client render" : "differs from the client render";
};

/** The record's own words for the directive that suits a part: `static` needs none, `none` means no mode works. */
const BEST: Readonly<Record<string, string>> = {
  static: "no directive",
  none: "none works",
};

/** Every part of the record as a table row: the sortable table of the article on what a static page costs. */
export const PART_ROWS = parts.map((part) => ({
  part: part.id,
  family: part.family,
  interaction: part.interaction,
  best: BEST[part.best] ?? `client:${part.best}`,
  html: HTML(part),
  further: part.budget.further,
}));

/** The parts the article's chart draws, cheapest first: the further island each costs, in kB of gzip. */
const CHART_PARTS = [
  "scroll-area",
  "sparkline",
  "accordion",
  "tabs",
  "dialog",
  "menu",
  "lines",
  "data-table",
] as const;

export const CHART_ROWS = CHART_PARTS.map((id) => {
  const part = parts.find((p) => p.id === id);
  if (part === undefined) throw new Error(`astro-matrix.json has no part "${id}"`);
  return { part: id, kb: kb(part.budget.further) };
});
