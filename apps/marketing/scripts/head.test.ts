import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const dist = join(import.meta.dir, "..", "dist");
// The unit lane runs without a site build; CI's site job builds first and sets SITE_BUILT, so a
// missing dist fails there instead of skipping.
const unbuilt = !existsSync(dist) && !process.env.SITE_BUILT;

const pages = (): string[] =>
  readdirSync(dist, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".html"))
    .map((name) => join(dist, name));

const iconHrefs = (html: string): string[] =>
  [...html.matchAll(/<link\b[^>]*>/g)]
    .map((match) => match[0])
    .filter((tag) => /\brel="[^"]*icon[^"]*"/.test(tag))
    .map((tag) => /\bhref="([^"]*)"/.exec(tag)?.[1] ?? "");

test.skipIf(unbuilt)("every icon a built page links exists in dist", () => {
  const missing: string[] = [];
  let linked = 0;
  for (const page of pages()) {
    for (const href of iconHrefs(readFileSync(page, "utf8"))) {
      linked += 1;
      if (!existsSync(join(dist, href))) missing.push(`${relative(dist, page)}: ${href}`);
    }
  }
  expect(linked).toBeGreaterThan(0);
  expect(missing).toEqual([]);
});
