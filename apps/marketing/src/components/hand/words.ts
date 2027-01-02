import type { SiteLink } from "basalt-ui/static";
import facts from "../../data/facts.json";

/**
 * The words of /, the design session's landing page (built 2026-12-15 as /lab/hand). A heading names the thing; a
 * section says one sentence; the product rendered live carries the rest.
 */

export const HEAD = {
  title: "The UI framework for agents | Basalt UI",
  description:
    "UI framework for agents. Dashboards, docs and landing pages in one design language. Your agent builds them; skills, rules and lint keep them rock solid.",
} as const;

export const HERO = {
  title: "The UI framework for agents",
  description:
    "Dashboards, docs and landing pages in one design language. Your agent builds them. Skills, rules and lint keep them rock solid.",
  prompt:
    "Let's build something together with basalt-ui (basalt-ui.com). Before you write code, ask me what I want to make: an app, a docs site or a landing page, who it is for and what it should show. Then run `bun add basalt-ui` and `./node_modules/.bin/basalt-ui init --profile app --root src` (`--profile site` for a docs or landing site; never through bunx), do what init prints until `./node_modules/.bin/basalt-ui doctor` passes, and build it with me one page at a time.",
  promptLabel: "The agent prompt",
  copy: "Copy the agent prompt",
  copied: "Copied",
  demo: { href: "/demo/", label: "Open the demo" } satisfies SiteLink,
  note: "Free and open source. Made for Claude Code and OpenCode.",
  window: "ledger.app/revenue",
} as const;

/** The control that stops the hero's motion: its label while the motion plays, then while it is stopped. */
export const MOTION = {
  pause: "Pause motion",
  play: "Play motion",
} as const;

export const GUIDED = {
  title: "Guided by design",
  text: "Left alone, an agent invents a new style on every page. Basalt UI gives it one way to build each thing and refuses the rest.",
  session: "Agent session",
  window: "ledger.app/revenue",
  steps: [
    { kind: "You", text: "A revenue page for the sales team, with the accounts at risk." },
    { kind: "Skill", text: "basalt-design: the figure first, then the rows behind it" },
    { kind: "Part", text: "StatCard for each figure, with its delta and target" },
    { kind: "Part", text: "DataTable for the accounts: no table by hand" },
    { kind: "Lint", text: "Refused a raw blue on the churn figure, took the status tone" },
    { kind: "Doctor", text: "No findings. The page is done." },
  ],
  pillars: [
    { title: "Skills", text: "The order of work for a page, a chart, a site." },
    { title: "Rules", text: "One home for every value, read before each edit." },
    {
      title: "Lint",
      text: `${facts.lintIds.length} rules that refuse a wrong shape and name the fix.`,
    },
  ],
} as const;

export const TABLE = {
  title: "One table, every view",
  text: "Filter, select and act on rows, page through them, group by any column, or switch the same rows to a board or a gallery.",
} as const;

export const CHARTS = {
  title: "Expressive charts",
  text: `${facts.chartKinds.length} chart kinds on one engine, with zones, labels on the marks and a hover that reads every point.`,
} as const;

export const PARTS = {
  title: "One look across every part",
  text: "Every control is drawn from the same tokens, so a form, a picker and a menu line up without a single override. Each tile is live.",
  all: { href: "/components/", label: "See every component" } satisfies SiteLink,
} as const;

export const APPS = {
  title: "One language, six products",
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
      name: "Basalt Obsidian",
      text: "A reader for an Obsidian vault",
      href: "https://vault.basalt-ui.com",
    },
    {
      id: "draw",
      name: "Basalt Draw",
      text: "A drawing workspace over plain files",
      href: "https://draw.basalt-ui.com",
    },
    {
      id: "mail",
      name: "Basalt Mail",
      text: "A mail client over a source you plug in",
      href: "https://mail.basalt-ui.com",
    },
    {
      id: "startpage",
      name: "Basalt Startpage",
      text: "A start page for your apps and machines",
      href: "https://start.basalt-ui.com",
    },
  ],
} as const;

export const CLOSE = {
  title: "Rock solid by design",
  text: "Paste one prompt into your agent. It installs Basalt UI and learns the rules.",
} as const;
