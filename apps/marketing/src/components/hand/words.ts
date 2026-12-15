import type { SiteLink } from "basalt-ui/static";
import proof from "../../data/proof.json";
import { PROMPT } from "../landing-a/words";

/**
 * The words of /lab/hand, the design session's landing page (2026-12-15). A heading names the thing; a
 * section says one sentence; the product rendered live carries the rest.
 */

export const HEAD = {
  title: "The UI framework for agents | Basalt UI",
  description:
    "Dashboards, docs and landing pages in one design language. Your agent builds them; skills, rules and lint keep them rock solid.",
} as const;

export const HERO = {
  title: "The UI framework for agents",
  description:
    "Dashboards, docs and landing pages in one design language. Your agent builds them. Skills, rules and lint keep them rock solid.",
  prompt: PROMPT,
  promptLabel: "The agent prompt",
  copy: "Copy the agent prompt",
  copied: "Copied",
  demo: { href: "/demo/", label: "Open the demo" } satisfies SiteLink,
  note: "Free and open source. Made for Claude Code and OpenCode.",
  window: "ledger.app/revenue",
} as const;

export const GUIDED = {
  title: "Guided by design",
  text: "Left alone, an agent invents a new style on every page. basalt-ui gives it one way to build each thing and refuses the rest.",
  before: "Unguided",
  after: "With basalt-ui",
  findings: ["Gradient text", "Eyebrow label", "Raw color", "Hand-rolled table"],
  pillars: [
    { title: "Skills", text: "The order of work for a page, a chart, a site." },
    { title: "Rules", text: "One home for every value, read before each edit." },
    {
      title: "Lint",
      text: `${proof.lintIds.length} rules that refuse a wrong shape and name the fix.`,
    },
  ],
} as const;

export const TABLE = {
  title: "One table, every view",
  text: "Sort, filter and search. Switch the same rows to a board or a gallery.",
} as const;

export const CHARTS = {
  title: "Charts with the answer on top",
  text: `${proof.chartKinds.length} chart kinds on one engine. Each card leads with its figure.`,
} as const;

export const PARTS = {
  title: "Every part, working",
  text: "Each tile is a shipped part, live on this page. Try one.",
} as const;

export const APPS = {
  title: "One language, three products",
  items: [
    {
      id: "fpp-room",
      name: "Free Planning Poker",
      text: "Estimation rooms for agile teams",
      href: "https://free-planning-poker.com",
    },
    {
      id: "console",
      name: "Software Factory",
      text: "The console of an agent factory",
      href: null,
    },
    {
      id: "obsidian",
      name: "basalt-ui-obsidian",
      text: "A reader for an Obsidian vault",
      href: null,
    },
  ],
} as const;

export const CLOSE = {
  title: "Rock solid by design",
  text: "Paste one prompt into your agent. It installs basalt-ui and learns the rules.",
} as const;
