import type { SiteAction, SiteFact, SiteQuestion } from "basalt-ui/static";
import { ACCENT_FILLS } from "basalt-ui/core/appearance";
import { createFormat } from "basalt-ui/core/format";
import proof from "../../data/proof.json";

/**
 * Variant C of the landing page (/lab/c): one accent seed, and the whole product follows. Every word the page shows
 * lives here; every count and transcript comes from proof.json, written by scripts/proof.ts.
 */

const format = createFormat({ locale: "en", timeZone: "UTC" });
const released = format.date(new Date(`${proof.release.date}T00:00:00Z`));
const REPO = "https://github.com/jkrumm/basalt-ui";

/** The seeds the hero shows and the switch offers: the accents scripts/proof.ts captured the overview in. */
export const SEEDS = [
  { name: "blue", label: "Blue", picture: "overview" },
  { name: "violet", label: "Violet", picture: "overview-violet" },
  { name: "orange", label: "Orange", picture: "overview-orange" },
] as const;

export type Seed = (typeof SEEDS)[number];

export const PAGE = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/c), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "Basalt UI: one accent color, the whole product follows",
  description:
    "Pick a seed and basalt-ui derives the brand and chart colors for light and dark, contrast checked. Shell, tables, charts and chat follow.",
} as const;

export const ACTIONS = [
  { href: "#start", label: "Get the agent prompt", primary: true },
  { href: "/demo/", label: "Open the live demo" },
] satisfies SiteAction[];

export const HERO = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/c), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "One accent color. The whole product follows.",
  description:
    "A React UI kit for dashboards and internal tools. Pick one seed: brand and chart colors derive for light and dark, contrast checked.",
  install: "bun add basalt-ui",
  switchLabel: "Accent seed",
  switchHint: "Pick a seed: this page follows",
  phoneAlt: (seed: Seed) => `The demo's start page on a phone, accent ${seed.label.toLowerCase()}`,
} as const;

export const FACTS: SiteFact[] = [
  {
    value: proof.release.version,
    label: `released ${released}`,
    source: { href: "/changelog", label: "Changelog" },
  },
  {
    value: proof.licence,
    label: "licence, source in the package",
    source: { href: `${REPO}/blob/master/LICENSE`, label: "LICENSE" },
  },
  {
    value: String(proof.parts.length),
    label: "parts that read the seed",
    source: { href: "/components", label: "Components" },
  },
  {
    value: String(proof.chartKinds.length),
    label: "chart kinds that draw in the seed",
    source: { href: "/charts", label: "Charts" },
  },
];

export const SCHEMES = {
  id: "schemes",
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/c), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "Light and dark come from the same seed",
  text: "One hex goes in, both schemes come out. The derive runs at build time, so the browser computes nothing, and every seed passes the contrast gates of the default.",
  points: [
    "Text on the brand fill and the fill on the canvas are measured in both schemes",
    "A seed that fails a gate stops the build and names the fix",
    "Neutrals and the good, warn and bad statuses stay put, so red still means late",
  ],
  light: "Light",
  dark: "Dark",
  tokensTitle: "The tokens this page wears now",
  tokensNote:
    "Live swatches of this page's own variables. Pick another seed at the top and they move.",
  tokens: ["brand", "brand-fill", "chart-1", "seq-1", "seq-2", "seq-3", "seq-4", "seq-5"],
  alt: (seed: Seed, scheme: string) =>
    `The demo's start page in the ${scheme.toLowerCase()} scheme, accent ${seed.label.toLowerCase()}`,
} as const;

export const LIVE = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/c), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "Charts take the seed as their first series",
  text: "The bars here are a live chart, not a picture. Switch the seed at the top and they redraw in it, with the ranked list on the same focus.",
  points: [
    "Pointer, touch and arrow keys move one focus",
    "Series one, the sequence ramp and the focus ring all read the seed",
  ],
} as const;

export const LADDER = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/c), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "Change the rest at the depth you need",
  description:
    "Most changes stop at the first step. Each step further gives you more of the code and keeps the guards.",
  steps: [
    {
      title: "Your exact hex, both schemes derived",
      text: "Any hex, not only the named ones. Both schemes derive from it, and a seed that fails contrast is refused with the fix.",
      caption: "Terminal",
      lang: "bash",
      code: `./node_modules/.bin/basalt-ui tokens:css \\\n  --accent '${ACCENT_FILLS.teal}' --out src/tokens.css`,
    },
    {
      title: "Typed props refuse a wrong shape",
      text: "A part takes its verdict, delta and footer as typed data. A wrong shape does not compile.",
      caption: "src/routes/_app/index.tsx",
      lang: "tsx",
      code: `<StatCard
  title="Open order value"
  value="€110.7k"
  status={{ tone: 'bad', label: '10 late' }}
  sub="in 17 orders"
/>`,
    },
    {
      title: "Your content inside a shipped frame",
      text: "Your own content goes into a typed slot of a shipped frame. The card keeps its title, states and footer.",
      caption: "src/routes/_app/index.tsx",
      lang: "tsx",
      code: `<StatCard
  title="Deploys"
  value={34}
  chart={(box) => (
    <Sparkline points={deploys} height={box.height}
      sentence="Deploys per week" />
  )}
/>`,
    },
    {
      // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/c), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
      title: "One hook drives your own chart and list",
      text: "One hook holds the focus; your chart and your list both draw from it, by pointer, touch or keys.",
      caption: "src/routes/_app/builds.tsx",
      lang: "tsx",
      code: `const focus = useChartFocus(builds, {
  announce: (b) => \`\${b.name}: \${b.minutes} min\`,
})

<Bars data={builds} focus={focus} … />
<BarList focus={{ focus, id: (b) => b.name }} … />`,
    },
    {
      title: "Own one primitive, keep its import",
      text: "Take one primitive into your repository. The import path stays the same, and sync merges later releases into your copy.",
      caption: "Terminal",
      lang: "bash",
      code: './node_modules/.bin/basalt-ui eject button \\\n  --reason "our own pressed state"',
    },
  ],
} as const;

const colorLine = (line: string): boolean =>
  /basalt\/(color-literal|dark-fork|fixed-color)|shadcn\/no-raw-colors/.test(line);

/** A finding as two short lines: where, the rule and the offender; then the first clause of its fix. */
const short = (line: string): string => {
  const match = /^src\/routes\/_app\/(\S+) (\S+): (\S+?):? (.*)$/.exec(line);
  if (match === null) return line;
  const [, where, rule, offender, fix = ""] = match;
  const [clause = fix] = fix.split(/[;.]\s/);
  const reason = clause.startsWith("is ") ? `${offender} ${clause}` : clause;
  return `${where} ${rule} ${offender}\n  → ${reason}`;
};

export const GUARD = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/c), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "Your agent cannot paint outside the seed",
  text: "A hex, a dark: fork or a raw gray in an edit fails basalt-ui lint with the token to use instead. The edit hook hands the finding back before the page ships.",
  points: [
    `${proof.lintIds.length} basalt rules, among them color-literal, dark-fork and fixed-color`,
    "Runs on every edit in Claude Code, Codex, OpenCode and Pi",
  ],
  caption: "Terminal, shortened",
  transcript: [
    `$ ${proof.lint.bad.command}`,
    ...proof.lint.bad.output.filter(colorLine).map(short),
    `exit ${proof.lint.bad.exit}`,
    "",
    "# after the fix",
    `$ ${proof.lint.fixed.command}`,
    ...proof.lint.fixed.output,
    `exit ${proof.lint.fixed.exit}`,
  ].join("\n"),
} as const;

const doctor = proof.setup.runs.find((run) => run.command.endsWith("doctor"));

export const START = {
  id: "start",
  title: "Start with one paste",
  text: "Paste the prompt into your coding agent in a fresh Vite React app. It installs basalt-ui, places the rules and skills, and runs doctor until every check passes.",
  promptCaption: "Prompt for Claude Code, Codex, OpenCode or Pi",
  prompt: `Set up basalt-ui in this project, a React app on Vite.

1. Run \`bun add basalt-ui\`, then \`./node_modules/.bin/basalt-ui init --profile app --root src\`. Never run the CLI through bunx.
2. Read what init prints and do what it says, until \`./node_modules/.bin/basalt-ui doctor\` passes every check.
3. Then build the start page: one stat card, one chart and one table with sample data.
4. Finish with \`bun run check\` and fix every finding at its source.`,
  notFor:
    "Not for free-form marketing design, grids of millions of rows, or a team that wants to own every component's source from the first day.",
  installCaption: "Or install it yourself",
  install: "bun add basalt-ui",
  doctorCaption: "What doctor printed on an empty Vite app",
  doctor: [
    `$ ${doctor?.command ?? ""}`,
    ...(doctor?.output ?? []).filter((line) => /^[✓✖]|checks passed/.test(line)),
  ].join("\n"),
} as const;

export const QUESTIONS = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/c), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "What people ask before they pick a seed",
  items: [
    {
      id: "own-hex",
      question: "Can I use my brand's exact color?",
      answer:
        "Yes. basalt-ui tokens:css --accent with your hex derives both schemes from it. The named seeds are the ones a reader can switch between at runtime, as on this page.",
    },
    {
      id: "unchanged",
      question: "What does the seed leave alone?",
      answer:
        "The neutrals, the good, warn and bad statuses, the type scale, radius and spacing. A late order is red in every seed, and the layout never moves.",
    },
    {
      id: "young",
      question: "Version 3 is new. Is it safe to start on?",
      answer: `3.0 shipped on 2 December 2026, and ${proof.release.version} on ${released}. Every release has notes in the changelog, and MIGRATING.md in the package covers the move from 2.x.`,
    },
    {
      id: "own-code",
      question: "What if I need to own a component?",
      answer:
        "Eject it: the primitive's source lands in your repository and the import path stays. The source of every part also ships in the package, under the Apache-2.0 licence.",
    },
    {
      id: "shadcn",
      question: "Why not shadcn/ui?",
      answer:
        "shadcn/ui has the larger community and more components, and you own every file from the first day. basalt-ui ships the shell, tables, charts and the lint that keeps an agent on your tokens.",
    },
    {
      id: "scale",
      question: "Will its tables hold a million rows?",
      answer:
        "No. DataTable virtualizes thousands of rows on the client and pages a server table by cursor. A grid for millions of cells is a different tool.",
    },
  ] satisfies SiteQuestion[],
} as const;

export const CLOSE = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/c), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "Your seed, on every page your agent writes",
  description:
    "Paste the prompt, pick the seed in one command, and let the lint keep every later page on it.",
} as const;
