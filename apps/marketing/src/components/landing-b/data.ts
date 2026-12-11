import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createFormat } from "basalt-ui/core/format";
import proof from "../../data/proof.json";

/**
 * What /lab/b shows, read at build time: the real lint and setup transcripts of scripts/proof.ts, the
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
const findings = lint.bad.output.map(finding).filter((f): f is Finding => f !== undefined);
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
/** The doctor checks about the agent's kit: the AGENTS.md block, the placed skills and rules, the edit hook. */
const checks = doctorRun.output.filter((line) =>
  /^✓ \d+ (agents-block|skills-rules|hook):/.test(line),
);

export const SETUP = {
  create,
  install,
  init: initRun.command,
  doctor: doctorRun.command,
  placed: Number(placed?.[1] ?? 0),
  checks,
  passed: doctorRun.output.find((line) => /checks passed/.test(line)) ?? "",
  /** The lines of init that place the agent's kit and wire the gate. */
  initLines: initRun.output.filter((line) =>
    /^(basalt-ui sync|wrote DESIGN\.md|package\.json: the (lint|check) script|\.oxlintrc\.json: extends|wrote src\/routes\/_app\/index)/.test(
      line,
    ),
  ),
};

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
  byLint: guarded.filter((r) => r.guards.some((g) => g.startsWith("lint:"))).length,
  byType: guarded.filter((r) => r.guards.some((g) => g.startsWith("type:"))).length,
  guidance: all.reduce((n, r) => n + r.guidance, 0),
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

const changelog = read("CHANGELOG.md");
const major = /^#{1,2} \[?3\.0\.0\]?(?:\([^)]*\))? \((\d{4}-\d{2}-\d{2})\)/m.exec(changelog);
if (major === null) throw new Error("landing-b: CHANGELOG.md has no 3.0.0 heading");

export const FACTS = {
  lintRules: proof.lintIds.length,
  parts: proof.parts.length,
  chartKinds: proof.chartKinds.length,
  tableLayouts: proof.tableLayouts.length,
  licence: proof.licence,
  version: proof.release.version,
  released: format.date(new Date(proof.release.date)),
  majorReleased: format.date(new Date(major[1] ?? "")),
};
