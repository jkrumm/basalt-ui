// Writes lastmod.json (gitignored): the day of the last commit of every file a page is made from, keyed by
// its path from the repository root. astro.config.mjs reads it for the sitemap. It runs before the build,
// outside the image: the Docker context has no .git. A shallow clone would date every file with its one
// commit, so there it writes nothing and the sitemap goes without lastmod.
import { $ } from "bun";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const root = join(import.meta.dir, "../../..");
const out = join(import.meta.dir, "../lastmod.json");
const SOURCES = [
  "apps/marketing/src",
  "packages/basalt-ui/docs",
  "packages/basalt-ui/CHANGELOG.md",
];

const shallow = (await $`git -C ${root} rev-parse --is-shallow-repository`.text()).trim();
if (shallow === "true") {
  await rm(out, { force: true });
  console.log("lastmod: shallow clone, no dates written");
} else {
  // Newest commit first, so the first mention of a file is its last change.
  const log = await $`git -C ${root} log --format=%x00%cs --name-only -- ${SOURCES}`.text();
  const days: Record<string, string> = {};
  for (const commit of log.split("\0")) {
    const [day = "", ...files] = commit.split("\n");
    for (const file of files) if (file !== "") days[file] ??= day;
  }
  await writeFile(out, `${JSON.stringify(days)}\n`);
  console.log(`lastmod: ${Object.keys(days).length} files dated`);
}
