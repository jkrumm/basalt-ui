import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { AREAS, docHref, group } from "../src/lib/areas";
import { NAV, PRIMARY } from "../src/lib/site";
import { PACKAGE, demoRoute, repoFile, sourceParts } from "./package-parts";

const APP = join(import.meta.dir, "..");
const parts = await sourceParts();
const areas = group(parts);
const page = join(APP, "dist/components/index.html");
// As in head.test.ts: skipped with no site build, failing in CI's site job, which sets SITE_BUILT.
const unbuilt = !existsSync(page) && !process.env.SITE_BUILT;

test("every part with an import path is in exactly one area", () => {
  const listed = areas.flatMap((area) => [...area.components, ...area.others]).map((p) => p.name);
  const expected = parts.filter((p) => p.import !== null).map((p) => p.name);
  expect(listed.toSorted()).toEqual(expected.toSorted());
});

test("no area is empty", () => {
  expect(areas.filter((a) => a.components.length + a.others.length === 0)).toEqual([]);
});

test("every area, demo and doc link names something that exists", () => {
  for (const area of AREAS) {
    if (area.demo)
      expect({ route: area.demo.route, ok: demoRoute(area.demo.route) }).toEqual({
        route: area.demo.route,
        ok: true,
      });
    expect(repoFile(area.docs.href)).toBe(true);
    const stem = /^\/docs\/parts\/([^/]+)$/.exec(area.docs.href)?.[1];
    if (stem !== undefined)
      expect({ stem, ok: existsSync(join(PACKAGE, "docs", `${stem}.md`)) }).toEqual({
        stem,
        ok: true,
      });
  }
});

test.skipIf(unbuilt)("every part's doc has a built page", () => {
  const missing = parts.filter(
    (part) => !existsSync(join(APP, "dist", docHref(part.doc), "index.html")),
  );
  expect(missing.map((part) => part.name)).toEqual([]);
});

test.skipIf(unbuilt)("every chip links to its area's demo or guide, with no line of text", () => {
  const html = readFileSync(page, "utf8");
  expect(html).not.toContain("<dd");
  const shown = html
    .split("data-area=")
    .slice(1)
    .map((section) =>
      [...section.matchAll(/<a\b[^>]*\bdata-chip\b[^>]*>/g)].map(
        (tag) => /\shref="([^"]*)"/.exec(tag[0])?.[1],
      ),
    );
  const expected = areas.map((area) =>
    Array.from({ length: area.components.length + area.others.length }, () =>
      area.demo === undefined ? area.docs.href : `/demo${area.demo.route}`,
    ),
  );
  expect(shown).toEqual(expected);
});

test("the header reaches every page of the site", () => {
  const entries = NAV.flatMap((item) =>
    "menu" in item ? item.menu.flatMap((section) => section.entries) : [item],
  );
  const reached = new Set([...entries, PRIMARY].map((link) => link.href.replace(/#.*$/, "")));
  const pages = readdirSync(join(APP, "src/pages"), { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".astro") && !file.includes("[") && !file.startsWith("lab/"))
    .map((file) => `/${file.replace(/\.astro$/, "").replace(/(^|\/)index$/, "")}`);
  const guides = readdirSync(join(APP, "src/guides"))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => `/guides/${file.replace(/\.mdx$/, "")}`);
  // "/" is the brand link; a guide no menu names is on /guides, which one does; /docs only redirects and
  // /404 is nginx's error page; /lab holds landing variants kept outside the navigation on purpose (noindex)
  const unlinked = new Set(["/", "/docs", "/404"]);
  expect(pages.filter((page) => !unlinked.has(page) && !reached.has(page))).toEqual([]);
  expect(reached.has("/guides")).toBe(true);
  expect(guides.length).toBeGreaterThan(0);
  expect(reached.has("/demo/")).toBe(true);
});
