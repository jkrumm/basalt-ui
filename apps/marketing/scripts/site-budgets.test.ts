import { afterEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { readSiteBudgets } from "./site-budgets";

const roots: string[] = [];

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "site-budget-raises-"));
  roots.push(dir);
  return {
    dir,
    raise(row: string, issue: number, by: number, reason = "measured growth") {
      const group = join(dir, row);
      mkdirSync(group, { recursive: true });
      writeFileSync(join(group, `issue-${issue}.json`), JSON.stringify({ by, reason }));
    },
  };
}

afterEach(() => {
  for (const dir of roots.splice(0)) rmSync(dir, { recursive: true });
});

test("independent raises add to the same row and leave other ceilings unchanged", () => {
  const { dir, raise } = fixture();
  const base = readSiteBudgets(dir);
  raise("mdxIslandsGzip", 101, 100);
  raise("mdxIslandsGzip", 102, 200);
  raise("cls", 103, 0.01);
  expect(readSiteBudgets(dir)).toEqual({
    ...base,
    mdxIslandsGzip: base.mdxIslandsGzip + 300,
    cls: base.cls + 0.01,
  });
});

test.each(["staticModuleJsGzip", "guideCls"])("%s cannot be raised", (row) => {
  const { dir, raise } = fixture();
  raise(row, 101, 1);
  expect(() => readSiteBudgets(dir)).toThrow("must stay at zero");
});

test("rejects a misspelled row or a raise without a reason", () => {
  const unknown = fixture();
  unknown.raise("css", 101, 100);
  expect(() => readSiteBudgets(unknown.dir)).toThrow("Unknown site budget row: css");

  const unexplained = fixture();
  unexplained.raise("cssGzipPerPage", 102, 100, "");
  expect(() => readSiteBudgets(unexplained.dir)).toThrow("positive delta and a reason");
});
