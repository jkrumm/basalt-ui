import { afterAll, beforeAll, expect, test } from "bun:test";
import { copyFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ASSETS, type Facts, mergePictures, problems, readFacts, readProof } from "./proof";
import { MAX_BYTES, SHOTS, expectedFiles } from "./proof/pictures";
import { ANSWERS, consoleFixtures } from "./proof/console-fixtures";
import { resolveSource, sourceRoot } from "./proof/sources";
import { REPOS, stale, watchHash } from "./proof/stale";

const ROOT = join(import.meta.dir, "../../..");
const playground = (shot: (typeof SHOTS)[number]): boolean =>
  shot.source === undefined || shot.source === "playground";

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

test("one retaken picture replaces itself and keeps the others in order", () => {
  const room = proof.pictures.find((picture) => picture.id === "fpp-room")!;
  const retaken = { ...room, source: "0000000" };
  const merged = mergePictures(proof.pictures.toReversed(), [retaken]);
  expect(merged.map((picture) => picture.id)).toEqual(proof.pictures.map((picture) => picture.id));
  expect(merged).toEqual(proof.pictures.map((picture) => (picture === room ? retaken : picture)));
});

test("a source build that fails leaves no worktree behind", async () => {
  const root = mkdtempSync(join(tmpdir(), "proof-source-"));
  const repo = join(root, "free-planning-poker");
  const git = (cwd: string, ...args: string[]): string => {
    const done = Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", ...args], {
      cwd,
    });
    if (!done.success) throw new Error(done.stderr.toString());
    return done.stdout.toString();
  };
  const previous = process.env["PROOF_SOURCE_ROOT"];
  try {
    // an origin with no package.json, so the install fails after the worktree is there
    git(root, "init", "-q", "-b", "master", "origin");
    git(join(root, "origin"), "commit", "-q", "--allow-empty", "-m", "empty");
    git(root, "clone", "-q", "origin", "free-planning-poker");
    process.env["PROOF_SOURCE_ROOT"] = root;
    await expect(resolveSource("fpp-room")).rejects.toThrow("bun install");
    expect(git(repo, "worktree", "list").trim().split("\n")).toHaveLength(1);
  } finally {
    if (previous === undefined) delete process.env["PROOF_SOURCE_ROOT"];
    else process.env["PROOF_SOURCE_ROOT"] = previous;
    rmSync(root, { recursive: true, force: true });
  }
});

const contract = join(sourceRoot(), "software-factory/packages/contract/src/index.ts");

// the contract is another repo's: without its checkout there is nothing to parse with
test.skipIf(!existsSync(contract))("the Console fixtures parse with the contract", async () => {
  expect([...(await consoleFixtures(sourceRoot())).keys()]).toEqual(Object.keys(ANSWERS));
  const broken = { "/v1/pulse": ["PulseModel", { at: "2026-12-01T09:00:00.000Z" }] } as const;
  await expect(consoleFixtures(sourceRoot(), broken)).rejects.toThrow("no PulseModel");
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

test("a picture whose watched file changed is stale", () => {
  // every playground picture starts fresh, so a route file that moved since the committed hashes was taken is no part of this test
  const pictures = proof.pictures.map((picture) => {
    const shot = SHOTS.find(({ id }) => id === picture.id)!;
    if (!playground(shot)) return picture;
    return {
      ...picture,
      watch: picture.id === "charts" ? "000000000000" : watchHash(ROOT, shot.watch),
    };
  });
  // another repo's pictures are out of this test: no source root holds them
  const found = stale(pictures, SHOTS, { root: ROOT, sourceRoot: join(dir, "none") });
  expect(found.map((picture) => picture.id)).toEqual(["charts"]);
});

// staleness is a warning on every pull request and a refusal at the release: it never fails the unit suite
test("stale() accepts hashes of today's files, and every playground picture records one", () => {
  const taken = proof.pictures.map((picture) => {
    const shot = SHOTS.find(({ id }) => id === picture.id)!;
    return playground(shot) ? { ...picture, watch: watchHash(ROOT, shot.watch) } : picture;
  });
  expect(stale(taken, SHOTS, { root: ROOT, sourceRoot: join(dir, "none") })).toEqual([]);
  for (const picture of proof.pictures) {
    if (playground(SHOTS.find(({ id }) => id === picture.id)!)) {
      expect(picture.watch).toMatch(/^[0-9a-f]{12}$/);
    }
  }
});

test("every watched path exists", () => {
  for (const shot of SHOTS.filter(playground)) {
    for (const path of shot.watch) expect(existsSync(join(ROOT, path))).toBe(true);
  }
  for (const shot of SHOTS.filter((one) => !playground(one))) {
    const repo = join(sourceRoot(), REPOS[shot.source!]!);
    // another repo's checkout may be absent: then there is nothing to look in
    if (!existsSync(repo)) continue;
    for (const path of shot.watch) expect(existsSync(join(repo, path))).toBe(true);
  }
});
