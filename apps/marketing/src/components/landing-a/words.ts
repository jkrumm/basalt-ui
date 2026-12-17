import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { SiteFact, SiteLink, SiteQuestion } from "basalt-ui/static";
import proof from "../../data/proof.json";
import { releases } from "../../lib/changelog";
import { day } from "../../lib/site";

/**
 * Variant A of the landing page (/lab/a): everything around your data is already built. Its words and the
 * figures they carry; every count is read from proof.json, the changelog or the docs at build time.
 */

const fail = (what: string): never => {
  throw new Error(`landing-a: ${what}`);
};

/** The agent prompt as the Agents docs page states it, so the page and the docs never drift apart. */
const agentsDoc = readFileSync(
  join(process.cwd(), "src/content/docs/docs/coding-agents.mdx"),
  "utf8",
);
export const PROMPT =
  /## The prompt[\s\S]*?```text[^\n]*\n([\s\S]*?)\n```/.exec(agentsDoc)?.[1] ??
  fail("no prompt under '## The prompt' in coding-agents.mdx");

const doctor =
  proof.setup.runs.find((run) => run.command.endsWith("doctor")) ??
  fail("no doctor run in proof.json");
const placedLine =
  doctor.output.find((line) => line.includes("skills-rules")) ?? fail("no skills-rules check");
const placed = /(\d+) skills, rules and agents/.exec(placedLine)?.[1] ?? fail("no placed count");
const checks = doctor.output.filter((line) => line.startsWith("✓")).length;

const all = releases(1000);
const majorIndex = all.findIndex((release) => release.version === "3.0.0");
const major = all[majorIndex] ?? fail("3.0.0 is not in the changelog");
/** Releases newer than 3.0.0: the changelog lists the newest first. */
const since = majorIndex;

const date = (value: string | Date): string =>
  day(typeof value === "string" ? new Date(`${value}T00:00:00Z`) : value);

export const HEAD = {
  title: "Everything around your data is already built | Basalt UI",
  description:
    "Shell, tables, charts and AI chat for React apps, bound to TanStack, with lint that keeps your coding agent on them.",
} as const;

export const HERO = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/a), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "Everything around your data is already built.",
  description:
    "Shell, tables, charts and AI chat for React, bound to TanStack, with lint that keeps your coding agent on them.",
  prompt: PROMPT,
  copy: "Copy the agent prompt",
  copied: "Copied",
  promptLabel: "The agent prompt",
  where: "For Claude Code, Codex or OpenCode.",
  manual: "By hand:",
  install: "bun add basalt-ui",
  demo: { href: "/demo/", label: "Open the live demo" } satisfies SiteLink,
  window: "basalt-ui.com/demo",
} as const;

export const FACTS: readonly SiteFact[] = [
  {
    value: String(proof.parts.length),
    label: "parts, each with its import path",
    source: { href: "/components", label: "All components" },
  },
  {
    value: String(proof.chartKinds.length),
    label: "chart kinds on one engine",
    source: { href: "/charts", label: "Charts" },
  },
  {
    value: String(proof.lintIds.length),
    label: "lint rules that name the fix",
    source: { href: "/docs/agents", label: "Agents" },
  },
  {
    value: proof.release.version,
    label: `released ${date(proof.release.date)}`,
    source: { href: "/changelog", label: "Changelog" },
  },
  {
    value: proof.licence,
    label: "licence; Free Planning Poker runs on it",
    source: { href: "https://github.com/jkrumm/free-planning-poker", label: "Its source" },
  },
];

export const TOUR = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/a), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "Open the page you were about to build",
  description:
    "Each tab is a whole page of the demo company, captured from the build in light and dark. None was drawn for this site.",
  label: "Page",
  tabs: [
    { id: "dashboard", label: "Dashboard", path: "dashboard" },
    { id: "board", label: "Board", path: "ref/parts" },
    { id: "charts", label: "Charts", path: "charts" },
    { id: "chat", label: "AI chat", path: "ref/assistant" },
    { id: "forms", label: "Settings", path: "ref/settings" },
  ],
} as const;

export const TABLE = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/a), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "Your rows become a table, a board or a gallery",
  text: "One DataTable over TanStack Table: sorting, search, status filters and saved views come with it. This one is live; switch its layout or draw it at phone width.",
  points: [
    `${proof.tableLayouts.length} layouts from one column list: ${proof.tableLayouts.join(", ")}`,
    "TanStack Table and Virtual underneath, typed columns on top",
    "Row actions and filters are data, never a cell you hand-draw",
  ],
} as const;

export const LINKED = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/a), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "Point at a bar and its row lights up",
  text: "Charts and lists share one focus, so a pointer, an arrow key or a tap marks the same item everywhere. Try it on either side.",
  points: [
    `${proof.chartKinds.length} kinds: ${proof.chartKinds.join(", ")}`,
    "One cursor across every chart of a page",
    "Colors derive from your tokens in both schemes",
  ],
} as const;

export const PHONE = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/a), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "On a phone the same pages become lists",
  text: "No second app to build. The shell trades its rail for a tab bar, a table row becomes a card, and a mail list keeps its threads one tap away.",
  points: [
    "One navigation declared once, drawn per screen",
    "Targets sized for a thumb",
    "Laid out by container, not by device",
  ],
  table: "The parts table at 390 px",
  mail: "The mail list at 390 px",
} as const;

export const GUARDS = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/a), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "The next page your agent writes stays on the system",
  text: "The edit hook lints every file an agent writes and hands each finding back with its fix. Here is one agent's first try, and the same page after it read the findings.",
  points: [
    `${proof.lintIds.length} basalt rules on top of oxlint and stylelint`,
    "Types refuse a wrong composition before it renders",
    "A shipped reviewer scores the rendered page",
  ],
  before: "First try",
  after: "After the findings",
  findings: (n: number) => `exit 1, ${n} findings, shortened`,
  clean: "exit 0",
} as const;

export const START = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/a), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "One paste sets up the app and its agent",
  text: "Your agent installs basalt-ui, runs init, then fixes whatever doctor reports until every check passes. Then it builds the first page with the rules already loaded.",
  points: [
    `${placed} skills, rules and agents placed by init`,
    `${checks} doctor checks, each naming its fix`,
    "Claude Code, Codex, OpenCode and Pi",
  ],
  doctor: "./node_modules/.bin/basalt-ui doctor",
} as const;

export const QUESTIONS = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/a), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "What you will ask before you adopt it",
  description:
    "Where it is the wrong pick: free-form marketing design, a live grid of a million rows, and a team that wants to own every component's source from day one.",
  items: [
    {
      question: "Is it too young to build on?",
      answer: `3.0 shipped on ${date(major.date)}, with ${since} releases since. Every breaking change ships with a migration row, and basalt-ui migrate lists the lines of your code it touches.`,
    },
    {
      question: "One maintainer: what if it stops?",
      answer: `It is ${proof.licence} and the package ships the source of every part. basalt-ui eject copies one into your repository, and from then on it is yours.`,
    },
    {
      question: "Why not shadcn/ui?",
      answer:
        "shadcn/ui has more components, a far larger community, and you own every file from the start. basalt-ui gives you the pages around them, bound to TanStack, and lint that keeps an agent on them.",
    },
    {
      question: "Can it look like our product?",
      answer:
        "One accent seed derives both schemes with contrast held. Past that: props, slots and headless hooks, and eject as the last step.",
    },
    {
      question: "Will it hold a million rows?",
      answer:
        "No. DataTable virtualises long client lists and pages a server query; a live grid of a million rows wants a grid library.",
    },
    {
      question: "Does our docs site match the app?",
      answer:
        "Yes. The same tokens drive static Astro parts that ship no module JavaScript; everything on this page except the two live demos is one of them.",
    },
  ] satisfies SiteQuestion[],
} as const;

export const CLOSE = {
  title: "Start with one paste",
  text: `Free under ${proof.licence}. Your agent needs a Vite React app and about five minutes; doctor tells it when the setup is done.`,
} as const;
