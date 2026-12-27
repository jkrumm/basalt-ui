import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { featuredPart, releases } from "../src/lib/changelog";
import { readParts } from "../src/lib/parts";
import { hasPreview } from "../src/lib/previews";

const REAL = join(import.meta.dir, "../../../packages/basalt-ui/CHANGELOG.md");
const BUILT = join(import.meta.dir, "../dist/changelog/index.html");

const FIXTURE = `# Changelog

## [3.2.0](https://example.com/c/v3.1.0...v3.2.0) (2026-12-03)

### Fixed

* A fix in \`Tree\`. <!-- upstream: 1 -->
### Added

* The first addition.
* The second addition.

## [3.0.0](https://example.com/c/v2.0.0...v3.0.0) (2026-12-02) — Rebuilt from scratch

A new framework
under the old name.

### What you build with it

* **Tables:** sorting.

### Coming from 2.x

Nothing listed here.

## [2.1.0](https://example.com/c/v2.0.0...v2.1.0) (2026-12-01)

### Changed

* The only change.

# [2.0.0](https://example.com/c/v1.0.0...v2.0.0) (2026-11-01)

- an entry above the first group

### Bug Fixes

* **shell:** a fix ([abc1234](https://example.com/commit/abc1234))


### Features

- a feature that
  wraps ([def5678](https://example.com/commit/def5678))
- another feature

All notable changes are listed here.
`;

const dir = mkdtempSync(join(tmpdir(), "changelog-"));
const path = join(dir, "CHANGELOG.md");
writeFileSync(path, FIXTURE);
afterAll(() => rmSync(dir, { recursive: true }));

describe("releases", () => {
  const [fragments, titled, single, old] = releases(undefined, path);

  test("reads the title and the lead paragraph of a release", () => {
    expect(titled?.title).toBe("Rebuilt from scratch");
    expect(titled?.summary).toBe("A new framework under the old name.");
    expect(titled?.groups).toEqual([
      { label: "What you build with it", items: ["Tables: sorting."] },
    ]);
  });

  test("leads a release of fragments with its first change and lists it once", () => {
    expect(fragments?.title).toBeUndefined();
    expect(fragments?.summary).toBe("The first addition.");
    expect(fragments?.groups).toEqual([
      { label: "Fixed", items: ["A fix in Tree."] },
      { label: "Added", items: ["The second addition."] },
    ]);
  });

  test("keeps no group when the lead was the only change", () => {
    expect(single?.summary).toBe("The only change.");
    expect(single?.groups).toEqual([]);
  });

  test("reads an old release: its group names, dash bullets and wrapped lines", () => {
    expect(old?.version).toBe("2.0.0");
    expect(old?.summary).toBe("a feature that wraps");
    expect(old?.groups).toEqual([
      { label: "Changes", items: ["an entry above the first group"] },
      { label: "Bug Fixes", items: ["shell: a fix"] },
      { label: "Features", items: ["another feature"] },
    ]);
  });

  test("takes the newest releases with a count", () => {
    expect(releases(2, path).map((r) => r.version)).toEqual(["3.2.0", "3.0.0"]);
  });

  test("returns every version heading of the package's changelog", () => {
    const headings = readFileSync(REAL, "utf8").match(/^#{1,2} \[?\d+\.\d+\.\d+/gm) ?? [];
    expect(releases(undefined, REAL)).toHaveLength(headings.length);
  });
});

describe("featuredPart", () => {
  const names = ["Scatter", "Lines"];
  const featured = (groups: Record<string, string[]>, from = names): string | undefined =>
    featuredPart(
      [
        {
          version: "9.0.0",
          date: "2026-12-01",
          groups: Object.entries(groups).map(([label, items]) => ({ label, items })),
        },
      ],
      from,
    );

  test("takes the name that opens an Added entry, before a Changed one", () => {
    expect(featured({ Changed: ["Lines draws."], Added: ["Scatter: a new mark."] })).toBe(
      "Scatter",
    );
  });

  test("falls back to the Changed entries", () => {
    expect(featured({ Added: ["A Scatter prop."], Changed: ["Lines draws."] })).toBe("Lines");
  });

  test("matches a whole word only", () => {
    expect(featured({ Added: ["Scatterplot support."] })).toBeUndefined();
  });

  test("reads no other group", () => {
    expect(featured({ Fixed: ["Scatter no longer overlaps."] })).toBeUndefined();
  });

  test("returns nothing without names", () => {
    expect(featured({ Added: ["Scatter: a new mark."] }, [])).toBeUndefined();
  });

  test("still reads the entry a release without a lead paragraph leads with", () => {
    const own = join(dir, "lifted.md");
    writeFileSync(own, "## [9.0.0](u) (2026-12-01)\n\n### Added\n\n* Lines draws.\n");
    expect(featuredPart(releases(undefined, own), names)).toBe("Lines");
  });
});

// As head.test.ts: CI's site job builds first and sets SITE_BUILT.
test.skipIf(!existsSync(BUILT) && !process.env.SITE_BUILT)(
  "the built changelog holds an island exactly when the newest release names a part",
  () => {
    const parts = readParts().filter((part) => hasPreview(part.name));
    const name = featuredPart(
      releases(),
      parts.map((part) => part.name),
    );
    expect(readFileSync(BUILT, "utf8").includes("<astro-island")).toBe(name !== undefined);
  },
);
