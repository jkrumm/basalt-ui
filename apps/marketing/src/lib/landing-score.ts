/**
 * The scored rounds of this site's landing page, read at build time from docs/archive/landing/round-2.md, so the article
 * quotes the record and types no score. A row the record no longer holds fails the build.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The build runs from apps/marketing (the Dockerfile and `bun run build`), as src/lib/changelog.ts does.
const RECORD = readFileSync(join(process.cwd(), "../../docs/archive/landing/round-2.md"), "utf8");

const cells = (line: string): string[] =>
  line
    .split("|")
    .slice(1, -1)
    .map((cell) => cell.replaceAll("*", "").trim());

const rows = RECORD.split("\n")
  .filter((line) => line.startsWith("|"))
  .map(cells);

const find = (start: string): string[] => {
  const row = rows.find((candidate) => candidate[0]?.startsWith(start));
  if (row === undefined) throw new Error(`landing-score: round-2.md has no row "${start}"`);
  return row;
};

/** The header's axes ("Visual 20"): the name and the points it is out of. */
const axes = find("Page")
  .slice(2)
  .map((cell) => {
    const match = /^(.+) (\d+)$/.exec(cell);
    if (match === null) throw new Error(`landing-score: cannot read the axis "${cell}"`);
    return { axis: match[1] ?? "", of: Number(match[2]) };
  });

const round = (start: string) => {
  const [, total = "", ...points] = find(start);
  const match = /^(\d+) \((.+)\)$/.exec(total);
  if (match === null) throw new Error(`landing-score: cannot read the total "${total}"`);
  return {
    median: Number(match[1]),
    scores: (match[2] ?? "").split(", ").map(Number),
    points: points.map(Number),
  };
};

export const BEFORE = round("Before:");
export const AFTER = round("Round 4");

/** One row per axis of the rubric, for the article's table. */
export const AXIS_ROWS = [
  ...axes.map(({ axis, of }, i) => ({
    axis,
    of,
    before: BEFORE.points[i] ?? 0,
    after: AFTER.points[i] ?? 0,
  })),
  { axis: "Total", of: 100, before: BEFORE.median, after: AFTER.median },
];
