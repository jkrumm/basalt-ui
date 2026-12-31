import { afterAll, beforeAll, expect, test } from "bun:test";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { type Facts, readFacts, writeFacts } from "./facts";
import { ASSETS, mergePictures, problems, readProof } from "./proof";
import { MAX_BYTES, SHOTS, expectedFiles } from "./proof/pictures";
import { ANSWERS, type Contract, consoleFixtures, drift } from "./proof/console-fixtures";
import { resolveSource } from "./proof/sources";
import { missingWatched, stale, watchHash } from "./proof/stale";

const ROOT = join(import.meta.dir, "../../..");
const playground = (shot: (typeof SHOTS)[number]): boolean =>
  shot.source === undefined || shot.source === "playground";

const proof = readProof();
let facts: Facts;
const dir = mkdtempSync(join(tmpdir(), "proof-assets-"));

beforeAll(async () => {
  facts = await readFacts();
  await writeFacts(facts);
  for (const file of expectedFiles()) copyFileSync(join(ASSETS, file), join(dir, file));
});
afterAll(() => rmSync(dir, { recursive: true }));

test("the committed proof objects are whole", () => {
  expect(problems(proof)).toEqual([]);
});

// the module throws on a rule no family names; imported here, after the facts are written, so that is red before CI's site job
test("every lint rule has a family", async () => {
  await import("../src/lib/lint-families");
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
// the contract is another repo's and drifts with it: `proof.ts --check` warns of that, so the unit suite reads this repo only
const requiresHeadline: Contract = {
  PulseModel: {
    parse: (data) => {
      if (typeof data !== "object" || data === null || !("headline" in data))
        throw new Error("no headline");
      return data;
    },
  },
};
const everything: Contract = new Proxy({}, { get: () => ({ parse: (data: unknown) => data }) });
const pulse = { "/v1/pulse": ["PulseModel", { at: "2026-12-01T09:00:00.000Z" }] } as const;

test("a fixture the contract does not parse is drift, named by its path and schema", () => {
  expect(drift(requiresHeadline, pulse).map(({ path, name }) => [path, name])).toEqual([
    ["/v1/pulse", "PulseModel"],
  ]);
  expect(drift({}, pulse).map(({ name }) => name)).toEqual(["PulseModel"]);
});

test("the Console fixtures are served by name, and a refused one throws with its path and schema", () => {
  expect([...consoleFixtures(everything).keys()]).toEqual(Object.keys(ANSWERS));
  expect(() => consoleFixtures(requiresHeadline, pulse)).toThrow(
    "the fixture for /v1/pulse is no PulseModel",
  );
});

test("a picture that is gone, too big or unlisted is reported", () => {
  const [gone, big] = expectedFiles();
  rmSync(join(dir, gone!));
  writeFileSync(join(dir, big!), new Uint8Array(MAX_BYTES + 1));
  writeFileSync(join(dir, "stray.webp"), "");
  expect(problems(proof, dir)).toEqual([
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

// another repo's watched paths are `proof.ts --check`'s warning (missingWatched), so a sibling checkout's state does not decide the unit suite
test("every watched path exists", () => {
  for (const shot of SHOTS.filter(playground)) {
    for (const path of shot.watch) expect(existsSync(join(ROOT, path))).toBe(true);
  }
});

// a room is built from origin/master, so its watched paths are read there, not from a checkout's working tree
test("a room's watched paths are read at origin/master, the commit its picture is built from", () => {
  const root = mkdtempSync(join(tmpdir(), "proof-room-watch-"));
  const git = (cwd: string, ...args: string[]): void => {
    const done = Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", ...args], {
      cwd,
    });
    if (!done.success) throw new Error(done.stderr.toString());
  };
  try {
    git(root, "init", "-q", "-b", "master", "origin");
    mkdirSync(join(root, "origin", "apps/room/src"), { recursive: true });
    mkdirSync(join(root, "origin", "apps/room/test/ui"), { recursive: true });
    writeFileSync(join(root, "origin", "apps/room/src/room.ts"), "");
    writeFileSync(join(root, "origin", "apps/room/test/ui/index.html"), "");
    git(join(root, "origin"), "add", "-A");
    git(join(root, "origin"), "commit", "-q", "-m", "room");
    git(root, "clone", "-q", "origin", "free-planning-poker");
    // the working tree lost the harness, origin/master still has it: the picture is built from origin/master
    rmSync(join(root, "free-planning-poker", "apps/room/test/ui"), { recursive: true });
    expect(missingWatched(SHOTS, root)).toEqual([]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a moving shot's repo moving on is a note, another's is a warning", () => {
  const root = mkdtempSync(join(tmpdir(), "proof-moving-"));
  const repo = join(root, "software-factory");
  const git = (...args: string[]): string => {
    const done = Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", ...args], {
      cwd: repo,
    });
    if (!done.success) throw new Error(done.stderr.toString());
    return done.stdout.toString().trim();
  };
  const commit = (text: string): void => {
    writeFileSync(join(repo, "apps/console/src/app.ts"), text);
    git("add", "-A");
    git("commit", "-q", "-m", "console");
  };
  try {
    mkdirSync(join(repo, "apps/console/src"), { recursive: true });
    git("init", "-q");
    commit("one");
    const source = git("rev-parse", "--short", "HEAD");
    commit("two");
    const taken = proof.pictures
      .filter(({ id }) => id === "console")
      .map((picture) => ({ ...picture, source }));
    const scope = { root: ROOT, sourceRoot: root };
    expect(stale(taken, SHOTS, scope).map(({ note }) => note)).toEqual([true]);
    const still = SHOTS.map((shot) => ({ ...shot, moving: undefined }));
    expect(stale(taken, still, scope).map(({ note }) => note)).toEqual([undefined]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a sibling checkout that lacks a watched path is named, and an absent checkout is not", () => {
  const root = mkdtempSync(join(tmpdir(), "proof-siblings-"));
  const app = join(root, "software-factory", "apps", "console", "src");
  try {
    // no checkout at all: missingRepos names it, this names no path
    expect(missingWatched(SHOTS, root)).toEqual([]);
    mkdirSync(app, { recursive: true });
    expect(missingWatched(SHOTS, root)).toEqual([]);
    rmSync(app, { recursive: true });
    expect(missingWatched(SHOTS, root)).toEqual([
      "apps/console/src is watched by the console picture but not in software-factory",
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
