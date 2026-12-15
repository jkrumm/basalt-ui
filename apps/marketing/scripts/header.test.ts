import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dist = join(import.meta.dir, "..", "dist");
// The unit lane runs without a site build; CI's site job builds first and sets SITE_BUILT, so a
// missing dist fails there instead of skipping.
const unbuilt = !existsSync(dist) && !process.env.SITE_BUILT;

const PAGES = ["docs/introduction", "guides/content-sites", "articles/what-a-static-page-costs"];

const headerOf = (page: string): string => {
  const html = readFileSync(join(dist, page, "index.html"), "utf8");
  const header = /<header\b[^>]*data-slot="site-header"[\s\S]*?<\/header>/.exec(html)?.[0];
  if (header === undefined) throw new Error(`${page}: no site header`);
  return header;
};

test.skipIf(unbuilt)(
  "the header of a docs, a guide and an article page links the live demo",
  () => {
    for (const page of PAGES) {
      expect(headerOf(page), page).toMatch(/<a\b[^>]*\bhref="\/demo\/"[^>]*>\s*Demo\s*<\/a>/);
    }
  },
);
