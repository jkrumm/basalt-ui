/**
 * Which pictures show a page that has changed since they were taken. A playground picture records the hash of its route
 * files and the two token files (`watch`); another repo's picture records the commit it was built from (`source`), and
 * its app folder is compared with that commit in the local clone. Nothing here fetches or builds.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import type { Picture, Shot } from "./pictures";
import type { SourceName } from "./sources";

/** The checkout's folder name of each source that is another repo. */
export const REPOS: Partial<Record<SourceName, string>> = {
  "fpp-room": "free-planning-poker",
  console: "software-factory",
  obsidian: "basalt-ui-obsidian",
  draw: "basalt-ui-draw",
  mail: "basalt-ui-mail",
  startpage: "basalt-ui-startpage",
};

/**
 * What a picture's recorded commit is compared with, so a retake clears the warning: the room is built from a worktree of
 * origin/master; the console, the obsidian reader, the draw workspace, the mail client and the start page are built from their working tree and recorded at HEAD, so an
 * uncommitted edit under a watched path is seen by neither the comparison nor the warning.
 */
const BUILT_FROM: Partial<Record<SourceName, string>> = {
  "fpp-room": "origin/master",
  console: "HEAD",
  obsidian: "HEAD",
  draw: "HEAD",
  mail: "HEAD",
  startpage: "HEAD",
};

/** `note`: a `moving` shot whose repo moved on, which is retaken with the others and warns nobody. */
export type Stale = { id: string; why: string; note?: true };

/** The files under a watched path, a folder expanded and sorted, so the hash never depends on the disk's order. */
function filesOf(root: string, path: string): string[] {
  const full = join(root, path);
  if (!statSync(full).isDirectory()) return [path];
  return readdirSync(full)
    .toSorted()
    .flatMap((name) => filesOf(root, join(path, name)));
}

/** SHA-256 of each watched file as its path, a NUL byte and its contents, in watch order; the first 12 hex characters. */
export function watchHash(root: string, paths: readonly string[]): string {
  const hash = new Bun.CryptoHasher("sha256");
  for (const file of paths.flatMap((path) => filesOf(root, path))) {
    hash.update(file);
    hash.update("\0");
    hash.update(readFileSync(join(root, file)));
  }
  return hash.digest("hex").slice(0, 12);
}

/** Folder names of the other repos the proof needs and `sourceRoot` does not hold. */
export const missingRepos = (shots: readonly Shot[], sourceRoot: string): string[] =>
  [...new Set(shots.flatMap(({ source }) => (source && REPOS[source]) || []))].filter(
    (repo) => !existsSync(join(sourceRoot, repo)),
  );

export type StaleScope = {
  /** This checkout, where the playground pictures' files are. */
  root: string;
  /** The folder that holds the other repos' checkouts (PROOF_SOURCE_ROOT). */
  sourceRoot: string;
};

/** Whether `path` is in the commit `ref` of the checkout at `dir`, read without a fetch. */
const inRef = (dir: string, ref: string, path: string): boolean =>
  Bun.spawnSync(["git", "-C", dir, "cat-file", "-e", `${ref}:${path}`], {
    stdout: "ignore",
    stderr: "ignore",
  }).exitCode === 0;

/**
 * The watched paths another repo's pictures name that its checkout under `sourceRoot` does not have, one line each: a moved
 * path turns the picture's source build red, so `proof.ts --check` warns of it. The room is built from origin/master
 * (BUILT_FROM), so its paths are read there; the others are built from their working tree. A checkout that is absent is
 * `missingRepos`' line, not this one.
 */
export const missingWatched = (shots: readonly Shot[], sourceRoot: string): string[] =>
  shots.flatMap((shot) => {
    const repo = shot.source === undefined ? undefined : REPOS[shot.source];
    if (repo === undefined || !existsSync(join(sourceRoot, repo))) return [];
    const dir = join(sourceRoot, repo);
    const ref = shot.source === "fpp-room" ? BUILT_FROM[shot.source] : undefined;
    const has = (path: string): boolean =>
      ref === undefined ? existsSync(join(dir, path)) : inRef(dir, ref, path);
    const where = ref === undefined ? `in ${repo}` : `at ${ref} of ${repo}`;
    return shot.watch
      .filter((path) => !has(path))
      .map((path) => `${path} is watched by the ${shot.id} picture but not ${where}`);
  });

/** The pictures whose page changed since they were taken. A repo that is not under `sourceRoot` is skipped. */
export function stale(
  pictures: readonly Picture[],
  shots: readonly Shot[],
  { root, sourceRoot }: StaleScope,
): Stale[] {
  const out: Stale[] = [];
  for (const picture of pictures) {
    const shot = shots.find(({ id }) => id === picture.id);
    if (shot === undefined) continue;
    const repo = shot.source === undefined ? undefined : REPOS[shot.source];
    if (repo === undefined) {
      if (picture.watch === watchHash(root, shot.watch)) continue;
      out.push({
        id: picture.id,
        why:
          picture.watch === undefined
            ? "no recorded hash of its route files: run proof.ts --rehash or retake it"
            : `its route files changed since it was taken (${shot.watch.join(", ")})`,
      });
      continue;
    }
    const dir = join(sourceRoot, repo);
    const ref = BUILT_FROM[shot.source!] ?? "origin/master";
    if (!existsSync(dir)) continue;
    if (picture.source === undefined) {
      out.push({ id: picture.id, why: `no recorded commit of ${repo}` });
      continue;
    }
    const diff = Bun.spawnSync(
      ["git", "-C", dir, "diff", "--quiet", picture.source, ref, "--", ...shot.watch],
      { stdout: "ignore", stderr: "ignore" },
    );
    if (diff.exitCode === 0) continue;
    out.push({
      id: picture.id,
      why:
        diff.exitCode === 1
          ? `${repo} changed on ${ref} since ${picture.source} (${shot.watch.join(", ")})`
          : `cannot compare ${repo} with ${picture.source}: git diff exited ${diff.exitCode}`,
      ...(diff.exitCode === 1 && shot.moving && { note: true }),
    });
  }
  return out;
}
