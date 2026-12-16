import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createFormat } from "basalt-ui/core/format";
import proof from "../../data/proof.json";

/**
 * What the home page shows, read at build time: the real lint and setup transcripts of scripts/proof.ts, the
 * shipped agent rules and the landing rubric from the package, and the release history. Nothing here is typed.
 */

// The build runs from apps/marketing (the Dockerfile and `bun run build`), as src/lib/changelog.ts does.
const PACKAGE = join(process.cwd(), "../../packages/basalt-ui");
const read = (path: string): string => readFileSync(join(PACKAGE, path), "utf8");
const format = createFormat({ locale: "en", timeZone: "UTC" });

/** One finding of a `basalt-ui lint` run: where, which rule, what it caught and the first clause of the fix it names. */
export type Finding = { line: string; rule: string; caught: string; fix: string };

function finding(raw: string): Finding | undefined {
  const match = /^\S+:(\d+) (\S+): (.*)$/.exec(raw);
  if (match === null) return undefined;
  const [, line = "", rule = "", rest = ""] = match;
  const quoted = /^[`"]([^`"]+)[`"]:? ?(.*)$/.exec(rest);
  const caught = quoted?.[1] ?? "";
  const after = (quoted?.[2] ?? rest).replace(/^hardcodes an off-token value\. By kind: /, "");
  const fix = after.split(/; |: |\. /)[0] ?? after;
  return { line, rule, caught, fix };
}

const lint = proof.lint;
// The first line is the scan summary; every other line is a finding, and one this parser misses fails the build.
const findings = lint.bad.output
  .filter((raw) => !raw.startsWith("scanned "))
  .map((raw) => {
    const parsed = finding(raw);
    if (parsed === undefined) throw new Error(`landing-b: cannot read the lint finding "${raw}"`);
    return parsed;
  });
const pick = (rule: string): Finding => {
  const found = findings.find((f) => f.rule === rule);
  if (found === undefined)
    throw new Error(`landing-b: proof.json's lint run has no ${rule} finding`);
  return found;
};

export const LINT = {
  file: lint.file,
  command: lint.bad.command,
  badExit: lint.bad.exit,
  fixedExit: lint.fixed.exit,
  fixedOutput: lint.fixed.output,
  badSource: lint.bad.source,
  fixedSource: lint.fixed.source,
  findings,
  /** The four the hero shows: the page frame, a color, a number format and a raw button. */
  shown: [
    "basalt/page-root",
    "basalt/color-literal",
    "basalt/format-home",
    "basalt/primitive-bypass",
  ].map(pick),
  badLines: lint.bad.source.trimEnd().split("\n").length,
} as const;

const [create, , install] = proof.setup.before;
const [initRun, doctorRun] = proof.setup.runs;
if (
  install === undefined ||
  create === undefined ||
  initRun === undefined ||
  doctorRun === undefined
) {
  throw new Error("landing-b: proof.json's setup transcript lacks a step");
}
const placed = /(\d+) skills, rules and agents placed/.exec(doctorRun.output.join("\n"));
if (placed === null)
  throw new Error("landing-b: proof.json's doctor output no longer names the placed skills");

/** The kept lines in order, each run of dropped lines in between as one "…". */
function excerpt(lines: readonly string[], keep: (line: string) => boolean): string[] {
  const out: string[] = [];
  for (const line of lines) {
    if (keep(line)) out.push(line);
    else if (out.at(-1) !== "…") out.push("…");
  }
  return out;
}

/** The doctor checks about the agent's kit (the AGENTS.md block, the placed skills and rules, the edit hook) and the verdict. */
const doctorLines = excerpt(doctorRun.output, (line) =>
  /^✓ \d+ (agents-block|skills-rules|hook):|checks passed/.test(line),
);
/** The lines of init that place the agent's kit and wire the gate. */
const initLines = excerpt(initRun.output, (line) =>
  /^(basalt-ui sync|wrote DESIGN\.md|package\.json: the (lint|check) script|\.oxlintrc\.json: extends|wrote src\/routes\/_app\/index)/.test(
    line,
  ),
);

export const SETUP = {
  create,
  install,
  init: initRun.command,
  doctor: doctorRun.command,
  placed: Number(placed[1]),
  doctorLines,
  initLines,
};

/** The lint transcript as `SiteTranscript` runs: the first draft with its four shown findings, then the rewrite. */
export function lintRuns(words: {
  labels: readonly [string, string];
  exits: readonly [string, string];
  note: string;
}) {
  const command = LINT.command.replace("./node_modules/.bin/", "");
  return [
    {
      label: words.labels[0],
      command,
      lines: LINT.shown.map(({ line, ...found }) => ({ location: `:${line}`, ...found })),
      exit: { code: LINT.badExit, label: words.exits[0], note: words.note },
    },
    {
      label: words.labels[1],
      command,
      lines: LINT.fixedOutput,
      exit: { code: LINT.fixedExit, label: words.exits[1] },
    },
  ];
}

/** A bullet of a shipped rule file and the guards it names. */
export type Rule = { text: string; guards: string[] };

const RULE_FILES = [
  "basalt-page",
  "basalt-ui",
  "basalt-tokens",
  "basalt-charts",
  "basalt-state",
  "basalt-site",
];
function rules(name: string): { guarded: Rule[]; guidance: number } {
  const guarded: Rule[] = [];
  let guidance = 0;
  let open = true;
  for (const line of read(`agent/rules/${name}.md`).split("\n")) {
    if (line.startsWith("not guarded:")) open = false;
    if (!line.startsWith("- ")) continue;
    if (!open) {
      guidance += 1;
      continue;
    }
    const guards = [...line.matchAll(/\[((?:lint|type|build):[^\]]+)\]/g)].map((m) => m[1] ?? "");
    guarded.push({
      text: line.slice(2).replace(/(\s*\[(?:lint|type|build):[^\]]+\])+\s*$/, ""),
      guards,
    });
  }
  return { guarded, guidance };
}
const all = RULE_FILES.map(rules);
const guarded = all.flatMap((r) => r.guarded);
const page = rules("basalt-page").guarded;
const rule = (start: string): Rule => {
  const found = page.find((r) => r.text.startsWith(start));
  if (found === undefined)
    throw new Error(`landing-b: basalt-page.md has no rule starting "${start}"`);
  return found;
};

export const RULES = {
  files: RULE_FILES.length,
  total: guarded.length + all.reduce((n, r) => n + r.guidance, 0),
  /** Rules that name a guard: a type, a lint rule or the build. */
  held: guarded.filter((r) => r.guards.length > 0).length,
  shown: [
    rule("A route's page returns `Page`"),
    rule("`PageBar` `actions` holds at most five"),
    rule("A client table has no `rowCount`"),
    rule("A card is a link, a button or inert"),
  ],
};

/** The landing rubric's axes and their points, as the package ships them. */
export type Axis = { name: string; points: number; first: string };
const axes: Axis[] = [];
for (const line of read("agent/reviewer/rubric-landing.md").split("\n")) {
  const head = /^\| \*\*(\w+) (\d+)\*\*\s*\| (.*?)\s*\|/.exec(line);
  if (head !== null)
    axes.push({ name: head[1] ?? "", points: Number(head[2]), first: head[3] ?? "" });
}
if (axes.length === 0) throw new Error("landing-b: rubric-landing.md has no axes");
export const RUBRIC = { axes, total: axes.reduce((n, a) => n + a.points, 0) };

/** The current major's first release, read from the installed version. */
const MAJOR = `${proof.release.version.split(".")[0]}.0.0`;
const changelog = read("CHANGELOG.md");
const major = new RegExp(
  `^#{1,2} \\[?${MAJOR.replaceAll(".", "\\.")}\\]?(?:\\([^)]*\\))? \\((\\d{4}-\\d{2}-\\d{2})\\)`,
  "m",
).exec(changelog);
if (major === null) throw new Error(`landing-b: CHANGELOG.md has no ${MAJOR} heading`);

export const FACTS = {
  lintRules: proof.lintIds.length,
  parts: proof.parts.length,
  chartKinds: proof.chartKinds.length,
  tableLayouts: proof.tableLayouts.length,
  licence: proof.licence,
  version: proof.release.version,
  released: format.date(new Date(proof.release.date)),
  major: MAJOR.replace(/\.0$/, ""),
  majorReleased: format.date(new Date(major[1] ?? "")),
};
