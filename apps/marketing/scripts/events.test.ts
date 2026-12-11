import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const home = join(import.meta.dir, "..", "dist", "index.html");
// The unit lane runs without a site build; CI's site job builds first and sets SITE_BUILT, so a
// missing dist fails there instead of skipping.
const unbuilt = !existsSync(home) && !process.env.SITE_BUILT;

/** The Umami events the home page carries. Each name must appear on the built page at least once. */
const EVENTS = [
  "copy_agent_prompt",
  "open_demo",
  "github_click",
  "copy_install",
  "docs_open",
] as const;

test.skipIf(unbuilt)("the home page carries each of its Umami events", () => {
  const html = readFileSync(home, "utf8");
  expect(EVENTS.filter((name) => !html.includes(`data-umami-event="${name}"`))).toEqual([]);
});

test.skipIf(unbuilt)("every Umami event on the home page names its section", () => {
  const html = readFileSync(home, "utf8");
  const tags = [...html.matchAll(/<[^>]*\sdata-umami-event="[^"]*"[^>]*>/g)].map((m) => m[0]);
  expect(tags.length).toBeGreaterThan(0);
  expect(tags.filter((tag) => !/\sdata-umami-event-section="[^"]+"/.test(tag))).toEqual([]);
});
