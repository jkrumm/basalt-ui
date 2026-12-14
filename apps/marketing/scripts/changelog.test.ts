import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { releases } from "../src/lib/changelog";

const REAL = join(import.meta.dir, "../../../packages/basalt-ui/CHANGELOG.md");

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
