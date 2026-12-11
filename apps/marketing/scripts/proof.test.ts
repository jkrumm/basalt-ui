import { afterAll, beforeAll, expect, test } from "bun:test";
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ASSETS, type Facts, problems, readFacts, readProof } from "./proof";
import { MAX_BYTES, expectedFiles } from "./proof/pictures";

const proof = readProof();
let facts: Facts;
const dir = mkdtempSync(join(tmpdir(), "proof-assets-"));

beforeAll(async () => {
  facts = await readFacts();
  for (const file of expectedFiles()) copyFileSync(join(ASSETS, file), join(dir, file));
});
afterAll(() => rmSync(dir, { recursive: true }));

test("the committed proof objects match the package", () => {
  expect(problems(proof, facts)).toEqual([]);
});

test("every list the page counts is filled", () => {
  for (const key of ["parts", "chartKinds", "tableLayouts", "lintIds", "tanstack"] as const) {
    expect(facts[key].length).toBeGreaterThan(0);
  }
  expect(facts.release.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

test("a count, the licence or a release that moved is reported", () => {
  const moved = {
    ...facts,
    licence: "MIT",
    release: { version: "9.9.9", date: "2099-01-01" },
    lintIds: [...facts.lintIds, "new-rule"],
  };
  expect(problems(proof, moved).map((line) => line.split(" ")[0])).toEqual([
    "licence",
    "release",
    "lintIds",
  ]);
});

test("a picture that is gone, too big or unlisted is reported", () => {
  const [gone, big] = expectedFiles();
  rmSync(join(dir, gone!));
  writeFileSync(join(dir, big!), new Uint8Array(MAX_BYTES + 1));
  writeFileSync(join(dir, "stray.webp"), "");
  expect(problems(proof, facts, dir)).toEqual([
    `${gone} does not exist`,
    `${big} is over ${MAX_BYTES} bytes`,
    "stray.webp is in src/assets/proof but not in proof.json",
  ]);
});
