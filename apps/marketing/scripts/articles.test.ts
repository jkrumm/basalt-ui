import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import proof from "../src/data/proof.json";
import { CHART_ROWS, PART_ROWS, RUNTIME_BYTES, kb, parts } from "../src/lib/matrix";

const root = join(import.meta.dir, "..", "..", "..");
const record = join(root, "docs/v3/verdicts/astro-matrix.json");
const article = join(import.meta.dir, "..", "src/articles/what-a-static-page-costs.mdx");
const text = existsSync(article) ? readFileSync(article, "utf8") : "";
const hasJq = Bun.which("jq") !== null;

/** Each `jq ...` line of a fenced block and the `# value` line under it. */
function commands(source: string): { command: string; expected: string }[] {
  const lines = source.split("\n").map((line) => line.trim());
  return lines.flatMap((line, i) => {
    const expected = /^# (\d+)$/.exec(lines[i + 1] ?? "")?.[1];
    return line.startsWith("jq ") && expected !== undefined ? [{ command: line, expected }] : [];
  });
}

test.skipIf(!hasJq || !existsSync(record))(
  "every jq command of the article gives the number printed under it",
  async () => {
    const found = commands(text);
    expect(found.length).toBeGreaterThan(0);
    for (const { command, expected } of found) {
      const proc = Bun.spawn(["sh", "-c", command], { cwd: root, stdout: "pipe" });
      expect((await new Response(proc.stdout).text()).trim()).toBe(expected);
    }
  },
);

const further = (id: string): number => parts.find((p) => p.id === id)?.budget.further ?? 0;
const count = (keep: (p: (typeof parts)[number]) => boolean): number => parts.filter(keep).length;
/** The number as a word, for the counts the article spells out. */
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

/** A size stands alone: `6.3` is not found inside `16.3`. */
const hasSize = (size: number): boolean =>
  new RegExp(`(?<![\\d.])${String(size).replace(".", "\\.")}(?![\\d])`).test(text);

test("every size the prose and the chart caption print is the record's", () => {
  const furthers = parts.map((p) => p.budget.further);
  const sizes = [
    ...CHART_ROWS.map((row) => row.kb),
    kb(further("chart-card")),
    kb(parts.find((p) => p.id === "data-table")?.budget.js ?? 0),
    kb(RUNTIME_BYTES),
    // the range the first paragraph names: the smallest and the largest further island
    kb(Math.min(...furthers)),
    kb(Math.max(...furthers)),
  ];
  for (const size of sizes) expect(hasSize(size), String(size)).toBe(true);
});

test("every count the article prints is the record's", () => {
  const counts = [
    `${count(() => true)} parts`,
    `${count((p) => p.interaction === "none")} of basalt-ui's ${count(() => true)}`,
    `${count((p) => p.interaction === "enhance" && p.staticClean)} more`,
    `${count((p) => p.best === "visible")} parts are best`,
    `${count((p) => !p.staticClean)} parts to differ`,
    `all ${count(() => true)} parts`,
    `${WORDS[CHART_ROWS.length]} of them`,
    `${WORDS[count((p) => p.ssr === "fail")]} shell parts`,
    `${WORDS[count((p) => p.family === "charts" && !p.staticClean)]} chart kinds`,
  ];
  for (const phrase of counts) expect(text.toLowerCase(), phrase).toContain(phrase.toLowerCase());
});

test("the table words each part as the record does", () => {
  const row = (id: string) => PART_ROWS.find((r) => r.part === id);
  expect(row("button")?.best).toBe("no directive");
  expect(row("dialog")?.best).toBe("client:visible");
  expect(row("app-shell")?.best).toBe("none works");
  expect(row("app-shell")?.html).toBe("does not render on the server");
  expect(row("lines")?.html).toBe("differs from the client render");
  expect(PART_ROWS).toHaveLength(parts.length);
});

const ARTICLES = join(import.meta.dir, "..", "src/articles");

test("every article has a proof picture as its cover and a one-line description", () => {
  const names = readdirSync(ARTICLES).filter((name) => name.endsWith(".mdx"));
  expect(names.length).toBeGreaterThan(0);
  const ids = proof.pictures.map((picture) => picture.id);
  for (const name of names) {
    const front = /^---\n([\s\S]*?)\n---\n/.exec(readFileSync(join(ARTICLES, name), "utf8"))?.[1];
    const data = Bun.YAML.parse(front ?? "") as { cover?: string; description?: string };
    expect(ids, `${name}: cover`).toContain(data.cover ?? "");
    expect(data.description?.length, `${name}: description`).toBeLessThanOrEqual(140);
    expect(data.description, `${name}: description`).toBeTruthy();
  }
});
