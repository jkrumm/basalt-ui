import type {
  SiteAction,
  SiteComparisonColumn,
  SiteComparisonRow,
  SiteQuestion,
} from "basalt-ui/static";
import { createFormat } from "basalt-ui/core/format";

/** The landing page's words and data; the page only arranges them. */
export const HERO = {
  eyebrow: "basalt-ui 3",
  title: "Dashboards, docs and content sites in one look.",
  description:
    "A React framework on Base UI and Tailwind 4. Apps get the shell, charts and tables; content sites get static parts with no client JavaScript.",
  codeCaption: "Terminal",
  actions: [
    { href: "/docs/introduction", label: "Get started", primary: true },
    { href: "https://github.com/jkrumm/basalt-ui", label: "GitHub" },
  ] satisfies SiteAction[],
} as const;

export const BENTO = {
  title: "One kit, two kinds of page",
  description:
    "Every tile below holds the real part, rendered to HTML on this page. None of them loads a script of its own.",
  dashboards: {
    title: "The cards of a dashboard",
    description:
      "The stat cards of an app's overview render here as static HTML, sparklines included.",
  },
  setup: {
    title: "Setup command per profile",
    description: "One command declares the profile and places what it needs.",
    tabs: "Profile",
    commands: [
      { profile: "tokens", command: "./node_modules/.bin/basalt-ui \\\n  init --profile tokens" },
      { profile: "site", command: "./node_modules/.bin/basalt-ui \\\n  init --profile site" },
      { profile: "app", command: "./node_modules/.bin/basalt-ui \\\n  init --profile app" },
    ],
  },
  code: {
    title: "Landing page blocks",
    description: "Hero, bento, comparison, questions and a closing band, each a static part.",
    caption: "src/pages/index.astro",
  },
  callout: {
    title: "Notes beside the text",
    description:
      "Callouts, code with a copy button and prose styled by element, for Markdown you did not write.",
  },
  calloutNote: {
    title: "No baked words",
    text: "Every label and accessible name is a prop, so your message catalogue decides the language.",
  },
} as const;

export const BLOCKS_SNIPPET = `---
import { SiteHero, SiteBento, SiteFeature } from 'basalt-ui/static'
---
<SiteHero title="Plan a sprint in one call" actions={actions} />
<SiteBento title="What you get">
  <SiteFeature title="Static" span="wide">…</SiteFeature>
</SiteBento>`;

export const COMPARISON = {
  title: "Profiles by page type",
  description:
    "A profile is declared once in the manifest. The lowest one that covers what a page imports is the right one.",
  caption: "basalt-ui profiles compared",
  rowHeader: "Profile",
  columns: [
    { key: "tokens", label: "tokens" },
    { key: "site", label: "site", ours: true },
    { key: "app", label: "app" },
  ] satisfies SiteComparisonColumn[],
  rows: [
    {
      label: "Made for",
      values: { tokens: "Email, plain HTML", site: "Astro content sites", app: "Multi-page apps" },
    },
    { label: "Tokens and fonts", values: { tokens: true, site: true, app: true } },
    { label: "Tailwind 4 and the lint preset", values: { tokens: false, site: true, app: true } },
    { label: "Static parts", values: { tokens: false, site: true, app: true } },
    { label: "App shell and router", values: { tokens: false, site: false, app: true } },
    {
      label: "Client JavaScript",
      values: { tokens: "None", site: "None outside islands", app: "A React app" },
    },
  ] satisfies SiteComparisonRow[],
} as const;

export const QUESTIONS = {
  title: "Questions about content sites",
  items: [
    {
      id: "javascript",
      question: "Does a static page ship JavaScript?",
      answer:
        "No module script. Every part in basalt-ui/static renders to HTML; two inline scripts, under 2 kB gzip together, run the theme switch and the copy button. An island is something you opt into, page by page.",
    },
    {
      id: "astro",
      question: "Do the parts need Astro?",
      answer:
        "No. They are React components with no provider, no hook and no router, so they render the same in Astro, TanStack Start or any server render.",
    },
    {
      id: "labels",
      question: "How do I translate the labels?",
      answer:
        "Pass them in. Every visible word and accessible name is a prop, so the strings come from your own message catalogue; basalt bakes none in.",
    },
    {
      id: "structured-data",
      question: "Does basalt write structured data for this list?",
      answer:
        "No. The question list takes its questions as an array, so your page can emit FAQPage JSON-LD from the same array; basalt emits none itself.",
    },
    {
      id: "rtl",
      question: "Will a right-to-left language work?",
      answer:
        "The parts use logical CSS properties only, and a lint rule holds them to it, so start and end follow the writing direction.",
    },
  ] satisfies SiteQuestion[],
} as const;

export const CALL_TO_ACTION = {
  title: "Your first basalt page",
  description:
    "Install the package, run init with the profile that fits, and build the first page.",
  actions: [
    { href: "/docs/introduction", label: "Read the docs", primary: true },
    { href: "/guides/content-sites", label: "Build a content site" },
  ] satisfies SiteAction[],
} as const;

export type ServiceStatus = "healthy" | "degraded" | "down";
export type Service = {
  name: string;
  team: string;
  status: ServiceStatus;
  deploys: number;
  p95: number;
  buildMinutes: number;
  lastDeploy: string;
};

/** The sample fleet both live islands draw; the section copy under it is computed from these rows. */
export const SERVICES: readonly Service[] = [
  {
    name: "api",
    team: "Platform",
    status: "healthy",
    deploys: 41,
    p95: 182,
    buildMinutes: 412,
    lastDeploy: "2026-12-10",
  },
  {
    name: "web",
    team: "Product",
    status: "healthy",
    deploys: 36,
    p95: 240,
    buildMinutes: 355,
    lastDeploy: "2026-12-11",
  },
  {
    name: "search",
    team: "Product",
    status: "degraded",
    deploys: 18,
    p95: 640,
    buildMinutes: 268,
    lastDeploy: "2026-12-08",
  },
  {
    name: "auth",
    team: "Platform",
    status: "healthy",
    deploys: 12,
    p95: 96,
    buildMinutes: 143,
    lastDeploy: "2026-12-03",
  },
  {
    name: "billing",
    team: "Finance",
    status: "healthy",
    deploys: 9,
    p95: 310,
    buildMinutes: 118,
    lastDeploy: "2026-12-01",
  },
  {
    name: "mail",
    team: "Growth",
    status: "degraded",
    deploys: 14,
    p95: 520,
    buildMinutes: 96,
    lastDeploy: "2026-12-09",
  },
  {
    name: "exports",
    team: "Finance",
    status: "down",
    deploys: 4,
    p95: 1280,
    buildMinutes: 64,
    lastDeploy: "2026-11-27",
  },
  {
    name: "worker",
    team: "Platform",
    status: "healthy",
    deploys: 27,
    p95: 410,
    buildMinutes: 190,
    lastDeploy: "2026-12-10",
  },
  {
    name: "images",
    team: "Product",
    status: "healthy",
    deploys: 7,
    p95: 205,
    buildMinutes: 88,
    lastDeploy: "2026-11-30",
  },
  {
    name: "notify",
    team: "Growth",
    status: "healthy",
    deploys: 15,
    p95: 134,
    buildMinutes: 72,
    lastDeploy: "2026-12-07",
  },
  {
    name: "reports",
    team: "Finance",
    status: "healthy",
    deploys: 6,
    p95: 870,
    buildMinutes: 156,
    lastDeploy: "2026-12-02",
  },
  {
    name: "cron",
    team: "Platform",
    status: "healthy",
    deploys: 3,
    p95: 58,
    buildMinutes: 41,
    lastDeploy: "2026-11-24",
  },
];

/** The six longest builds, in the order both the chart and the list draw them. */
export const BUILDS: readonly Service[] = SERVICES.toSorted(
  (a, b) => b.buildMinutes - a.buildMinutes,
).slice(0, 6);

const number = createFormat({ locale: "en", timeZone: "UTC" });
const sum = (rows: readonly Service[], key: "deploys" | "buildMinutes"): number =>
  rows.reduce((total, row) => total + row[key], 0);
const named = (status: ServiceStatus): string =>
  SERVICES.filter((s) => s.status === status)
    .map((s) => s.name)
    .join(" and ");
const slowest = SERVICES.toSorted((a, b) => b.p95 - a.p95)[0]!;
const longest = BUILDS[0]!;

export const LIVE_TABLE = {
  title: "A table that turns into cards on a phone",
  description:
    "Sort a column, filter the rows or switch to a board. At phone width the same table reads as a list of cards, with no second layout to write.",
  figure: number.number(sum(SERVICES, "deploys")),
  caption: `deploys across ${SERVICES.length} services in the last 30 days (sample data)`,
  summary: `Down: ${named("down")}. Degraded: ${named("degraded")}. The slowest p95 is ${slowest.name} at ${number.number(slowest.p95)} ms.`,
  label: "Services",
  phone: "Show at phone width",
  columns: {
    name: "Service",
    status: "Status",
    deploys: "Deploys",
    p95: "p95",
    lastDeploy: "Last deploy",
  },
  status: { healthy: "Healthy", degraded: "Degraded", down: "Down" },
} as const;

export const LINKED_DATA = {
  title: "Point at a bar and its row lights up",
  description:
    "The chart and the list share one focus, by pointer, touch or arrow keys. One handle joins them, with no event wiring.",
  figure: number.number(sum(BUILDS, "buildMinutes")),
  caption: "build minutes in the six longest builds (sample data)",
  summary: `The longest is ${longest.name} at ${number.number(longest.buildMinutes)} minutes, ${number.percent(longest.buildMinutes / sum(BUILDS, "buildMinutes"), { digits: 0 })} of the six.`,
  chartTitle: "Build minutes per service",
  chartLabel: "Build minutes of the six longest builds",
  series: "Build minutes",
  period: "last 30 days",
  unit: "min",
  listTitle: "Longest builds",
} as const;
