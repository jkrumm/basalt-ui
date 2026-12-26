import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { AREA_FEATURED, AREA_PREVIEWS } from "../src/components/components-lab/words";
import { AREAS, docHref, group } from "../src/lib/areas";
import { FOOTER, NAV, PRIMARY } from "../src/lib/site";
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
    const stem = /^\/docs\/parts\/([^/]+)\/$/.exec(area.docs.href)?.[1];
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

test.skipIf(unbuilt)("every part link of an area points at that part's reference page", () => {
  const html = readFileSync(page, "utf8");
  const shown = html
    .split("data-area=")
    .slice(1)
    .map((section) =>
      [...section.matchAll(/<a\b[^>]*\bclass="cl-(?:part|chip)\b[^>]*>/g)]
        .map((tag) => /\shref="([^"]*)"/.exec(tag[0])?.[1])
        .toSorted()
        .filter((href, i, all) => href !== all[i - 1]),
    );
  const expected = areas.map((area) =>
    [...new Set([...area.components, ...area.others].map((part) => docHref(part.doc)))].toSorted(),
  );
  expect(shown).toEqual(expected);
});

test("every featured name is a part of its area", () => {
  for (const area of areas) {
    const names = new Set([...area.components, ...area.others].map((part) => part.name));
    const featured = AREA_FEATURED[area.id] ?? [];
    expect({ area: area.id, count: featured.length > 0 && featured.length <= 10 }).toEqual({
      area: area.id,
      count: true,
    });
    expect({ area: area.id, missing: featured.filter((name) => !names.has(name)) }).toEqual({
      area: area.id,
      missing: [],
    });
  }
});

test("every area but the shell and the primitives previews its parts", () => {
  for (const area of areas.filter((a) => a.id !== "shell" && a.id !== "base")) {
    const previews: readonly string[] = AREA_PREVIEWS[area.id as keyof typeof AREA_PREVIEWS] ?? [];
    const names = new Set([...area.components, ...area.others].map((part) => part.name));
    expect({ area: area.id, foreign: previews.filter((name) => !names.has(name)) }).toEqual({
      area: area.id,
      foreign: [],
    });
    if (area.id === "form") expect(previews.length).toBe(1);
    else expect(previews.length).toBeGreaterThanOrEqual(3);
  }
});

test.skipIf(unbuilt)("the components page draws and names every preview", () => {
  // Astro also keeps an island's unused slot in a <template>: the chart wall's fallback would count twice.
  const html = readFileSync(page, "utf8").replace(/<template\b[\s\S]*?<\/template>/g, "");
  const drawn = Object.fromEntries(
    html
      .split("data-area=")
      .slice(1)
      .map((section) => [
        /^"([a-z]+)"/.exec(section)?.[1] ?? "",
        [...section.matchAll(/data-tile="([A-Za-z]+)"/g)].map((m) => m[1] ?? ""),
      ]),
  );
  // An area with no component says only its helper count; the hidden zero is for head.test.ts.
  expect(html).not.toMatch(/>0<\/span> components/);
  for (const [area, names] of Object.entries(AREA_PREVIEWS))
    expect({ area, drawn: drawn[area] }).toEqual({ area, drawn: [...names] });
});

test("the footer links the imprint and the privacy notice", () => {
  const hrefs = FOOTER.flatMap((group) => group.links.map((link) => link.href));
  expect(hrefs).toContain("/imprint/");
  expect(hrefs).toContain("/privacy/");
});

test("the header reaches every page of the site", () => {
  const entries = NAV.flatMap((item) =>
    "menu" in item ? item.menu.flatMap((section) => section.entries) : [item],
  );
  const reached = new Set(
    [...entries, PRIMARY].map((link) => link.href.replace(/#.*$/, "").replace(/(.)\/$/, "$1")),
  );
  const pages = readdirSync(join(APP, "src/pages"), { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".astro") && !file.includes("[") && !file.startsWith("lab/"))
    .map((file) => `/${file.replace(/\.astro$/, "").replace(/(^|\/)index$/, "")}`);
  const guides = readdirSync(join(APP, "src/guides"))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => `/guides/${file.replace(/\.mdx$/, "")}`);
  // "/" is the brand link; a guide no menu names is on /guides, which one does; /docs only redirects and
  // /404 is nginx's error page; /imprint and /privacy are the footer's; /lab holds design candidates kept
  // outside the navigation on purpose (noindex)
  const unlinked = new Set(["/", "/docs", "/404", "/imprint", "/privacy"]);
  expect(pages.filter((page) => !unlinked.has(page) && !reached.has(page))).toEqual([]);
  expect(reached.has("/guides")).toBe(true);
  expect(guides.length).toBeGreaterThan(0);
  expect(reached.has("/demo")).toBe(true);
});
