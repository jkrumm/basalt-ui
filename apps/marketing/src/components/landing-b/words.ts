import type { SiteFact, SiteQuestion } from "basalt-ui/static";
import { FACTS, LINT, RUBRIC, RULES, SETUP } from "./data";

/** Every visible word of the home page (variant B: the guards). The page and its components only arrange them. */

const GITHUB = "https://github.com/jkrumm/basalt-ui";
const GITHUB_FPP = "https://github.com/jkrumm/free-planning-poker";
const GITHUB_FACTORY = "https://github.com/jkrumm/software-factory";
const GITHUB_OBSIDIAN = "https://github.com/jkrumm/basalt-ui-obsidian";

export const HEAD = {
  title: "Basalt UI: your agent writes the page, basalt keeps it professional",
  description:
    "React parts for dashboards and internal tools, held by lint that names the fix, types that refuse a wrong layout and a reviewer that scores the render.",
} as const;

/** The prompt a visitor pastes into their coding agent; every command in it is the one scripts/proof.ts ran. */
export const PROMPT = [
  `Add basalt-ui to this React app: run \`${SETUP.install}\`, then \`${SETUP.init}\`.`,
  `Fix each line \`${SETUP.doctor.replace("./node_modules/.bin/", "")}\` prints until every check passes.`,
  "Build each page with the basalt-design skill and finish with `bun run check`.",
].join(" ");

export const ACTION = {
  copy: "Copy the prompt",
  copied: "Copied",
  copyCode: "Copy code",
  promptCaption: "For Claude Code, Codex or OpenCode",
  cost: `Free, ${FACTS.licence}, no account.`,
  demo: { href: "/demo/", label: "Open the live demo" },
} as const;

export const HERO = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/r2), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: ["Your agent writes the page.", "Basalt keeps it professional."],
  description:
    "A React toolkit for the dashboards and internal tools your coding agent builds: lint fails a wrong edit and names the fix.",
  steps: {
    lint: "Your agent's first edit",
    page: "After the named fixes",
  },
  firstRun: `exit ${LINT.badExit}`,
  findingsLeft: `and ${LINT.findings.length - LINT.shown.length} more findings, each with its fix`,
  secondRun: `exit ${LINT.fixedExit}`,
  pageLink: "The live demo, built from the same parts",
} as const;

export const PROOF_FACTS: readonly SiteFact[] = [
  {
    value: String(FACTS.lintRules),
    label: "lint rules, each naming its fix",
    source: {
      href: `${GITHUB}/tree/master/packages/basalt-ui/src/lint/rules`,
      label: "rule source",
    },
  },
  {
    value: String(FACTS.parts),
    label: "parts in the package",
    source: { href: "/components", label: "every part" },
  },
  {
    value: FACTS.version,
    label: `released ${FACTS.released}`,
    source: { href: "/changelog", label: "changelog" },
  },
  {
    value: FACTS.licence,
    label: "licence, the source ships in the package",
    source: { href: `${GITHUB}/blob/master/LICENSE`, label: "licence text" },
  },
];

export const LINT_SECTION = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/r2), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "The lint error is your agent's next instruction",
  text: `Each finding names the line, the rule and what to write instead, so the second edit passes. Below, a ${LINT.badLines}-line page written the way agents write by default: ${LINT.findings.length} findings and exit ${LINT.badExit}, then exit ${LINT.fixedExit} once the named fixes are in. The same check runs in the editor hook and in bun run check.`,
  before: `${LINT.file}, before`,
  after: `${LINT.file}, after`,
} as const;

const RULES_TREE = `${GITHUB}/tree/master/packages/basalt-ui/agent/rules`;

export const TYPES_SECTION = {
  title: "A wrong layout does not compile",
  text: `Your agent reads ${RULES.total} rules in ${RULES.files} files. ${RULES.held} of them are held by a type, a lint rule or the build; the other ${RULES.total - RULES.held} are left to the reviewer.`,
  points: [
    "a second primary action on a page bar is a type error",
    "a client table given a server row count does not compile",
    "every rule names the guard that holds it",
  ],
  windowTitle: ".claude/rules/basalt-page.md",
  action: { href: RULES_TREE, label: "Read the rule files" },
} as const;

export const REVIEW_SECTION = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/r2), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "A reviewer scores the page it sees, not the code",
  text: `The shot command photographs each route on a desktop and a phone, in both schemes. A fresh reviewer agent scores the pictures out of ${RUBRIC.total}; the agent that built the page never grades it.`,
  points: [
    "gates cap a page with no product in its first screen",
    "an invented number or quote scores 0",
    "the next round fixes the lowest axis first",
  ],
  command: "./node_modules/.bin/basalt-ui shot / --dist dist --out .basalt/shots-1 --landing /",
  caption: "The landing rubric, as the package ships it",
  columns: { axis: "Axis", points: "Points", first: "First item it checks" },
} as const;

export const KIT_SECTION = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/r2), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "One command puts the rules in your repository",
  text: `init places ${SETUP.placed} skills, rules and agents, wires the lint into your check script and writes DESIGN.md; doctor then proves each step. Skills for Claude Code and OpenCode, rules in AGENTS.md for any agent, the reviewer agent beside them, and sync refreshes them with each release.`,
  windows: { init: "An empty Vite app, then init", doctor: "Then doctor" },
  action: { href: "/docs/installation", label: "Read the install guide" },
} as const;

export const PARTS_SECTION = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/r2), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "The parts are built; your agent only arranges them",
  description:
    "Every picture is a page of the live demo, captured by scripts/proof.ts in both schemes.",
  table: {
    // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/r2), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
    title: `Tables in ${FACTS.tableLayouts} layouts, with a phone mode`,
    description: "Saved views, filters and summary figures over one column definition.",
  },
  charts: {
    // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/r2), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
    title: `${FACTS.chartKinds} chart kinds that share one focus`,
    description: "Lines, bars, heat grids and waterfalls on one cursor.",
  },
  chat: {
    // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/r2), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
    title: "AI chat that answers with a table",
    description: "Tool calls, approvals and streamed Markdown as parts.",
  },
  forms: {
    title: "Settings forms with typed actions",
    description: "Choice cards, steppers and selects bound to TanStack Form.",
  },
} as const;

/** Apps of the maintainer's own whose public source depends on basalt-ui; each source link is the file that declares it. */
export const APPS_SECTION = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/r2), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "Three apps of ours run on it, with public source",
  description:
    "All three are the maintainer's own: the proof that it holds in production, not a customer list.",
  facts: [
    {
      value: "Free Planning Poker",
      label: "Sprint estimation rooms and the site around them, in production",
      source: {
        href: `${GITHUB_FPP}/blob/master/apps/room/package.json`,
        label: "room dependencies",
      },
    },
    {
      value: "Software Factory",
      label: "The queue and capacity console of an agent software factory",
      source: {
        href: `${GITHUB_FACTORY}/blob/master/apps/console/package.json`,
        label: "console dependencies",
      },
    },
    {
      value: "basalt-ui-obsidian",
      label: "An Obsidian vault read on the web, as React components",
      source: {
        href: `${GITHUB_OBSIDIAN}/blob/master/packages/basalt-ui-obsidian/package.json`,
        label: "package dependencies",
      },
    },
  ] satisfies SiteFact[],
} as const;

export const QUESTIONS = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/r2), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "What a team asks before it lets an agent use basalt",
  items: [
    {
      id: "agents",
      question: "Which agents does it work with?",
      answer:
        "Any agent that reads files and runs commands. init places skills for Claude Code and OpenCode and rules every agent reads from AGENTS.md; the lint and the types hold for all of them.",
    },
    {
      id: "young",
      question: "Is it too young to build on?",
      answer: `${FACTS.major} shipped on ${FACTS.majorReleased}; ${FACTS.version} is the latest. Every breaking change ships with a migration row, and the changelog lists each release.`,
    },
    {
      id: "maintainer",
      question: "What if the one maintainer stops?",
      answer: `The licence is ${FACTS.licence} and the source ships in the package. basalt-ui eject copies one part into your repository for you to own.`,
    },
    {
      id: "shadcn",
      question: "Why not shadcn/ui and an agent skill?",
      answer: `shadcn/ui hands you each component's source and has the larger community and catalogue. basalt runs shadcn's lint too, then adds ${FACTS.lintRules} rules of its own that name the fix, types and a reviewer.`,
    },
    {
      id: "look",
      question: "Will every app look the same?",
      answer:
        "One accent seed derives both schemes with contrast held. Past that: props, slots, headless hooks, then eject for a part's source.",
    },
    {
      id: "not-for",
      question: "Who should not use it?",
      answer:
        "Teams doing free-form marketing design, grids of a million rows, or who want to own every component's source from day one.",
    },
  ] satisfies SiteQuestion[],
} as const;

export const CLOSE = {
  // oxlint-disable-next-line basalt/site-copy -- archived lab variant (/lab/r2), noindex and not live; its words stay as the owner judged them; no basalt-ui gap
  title: "Paste one prompt. The guards hold every page after it.",
  description: `Free and ${FACTS.licence}, no account. Not the pick for free-form marketing design or grids of a million rows.`,
} as const;
