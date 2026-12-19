import proof from "../data/proof.json";

// The lint transcript the article on AI-built dashboards quotes: the real `basalt-ui lint` run of scripts/proof.ts,
// read from src/data/proof.json at build time. Nothing here is typed.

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
    if (parsed === undefined) throw new Error(`lint-runs: cannot read the lint finding "${raw}"`);
    return parsed;
  });
const pick = (rule: string): Finding => {
  const found = findings.find((f) => f.rule === rule);
  if (found === undefined)
    throw new Error(`lint-runs: proof.json's lint run has no ${rule} finding`);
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
