#!/usr/bin/env bun
/**
 * The landing page's proof objects (docs/archive/landing/CONCEPT.md): product pictures and real CLI transcripts, written to
 * src/data/proof.json and src/assets/proof/ and committed, because the image has no browser. The counts read from the
 * package are not here: scripts/facts.ts writes them into an ignored file.
 *
 *   bun apps/marketing/scripts/proof.ts            build the package and the playground, then write everything
 *   bun apps/marketing/scripts/proof.ts --only <id>  retake one picture and leave the rest of the data alone
 *   bun apps/marketing/scripts/proof.ts --check    whether the committed pictures and transcripts are whole; writes nothing; a
 *                                                  picture whose page changed since it was taken (a note, not a warning, for a `moving` shot), a watched path a sibling checkout lacks, and a console fixture the software-factory contract no longer parses, are warnings
 *   bun apps/marketing/scripts/proof.ts --check --strict  the same, and a stale picture or a drifted fixture fails the run
 *   bun apps/marketing/scripts/proof.ts --stale    retake only the stale pictures (the route's files, or the other repo's app folder)
 *   bun apps/marketing/scripts/proof.ts --rehash   record today's route files as the playground pictures' state; takes nothing
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { writeFacts } from "./facts";
import { MAX_BYTES, SHOTS, capturePictures, expectedFiles } from "./proof/pictures";
import type { Picture } from "./proof/pictures";
import { contractFile, drift, loadContract } from "./proof/console-fixtures";
import { run, sourceRoot } from "./proof/sources";
import { missingRepos, missingWatched, stale, watchHash } from "./proof/stale";
import type { Stale } from "./proof/stale";
import type { Transcripts } from "./proof/transcripts";

const ROOT = join(import.meta.dir, "../../..");
const PACKAGE = join(ROOT, "packages/basalt-ui");
export const DATA = join(import.meta.dir, "../src/data/proof.json");
export const ASSETS = join(import.meta.dir, "../src/assets/proof");

export type Proof = Transcripts & { pictures: Picture[] };

const FIXTURES = join(import.meta.dir, "proof");

/** Every way the committed proof has drifted from this script and its assets, as one line each. */
export function problems(proof: Proof, assets = ASSETS): string[] {
  const out: string[] = [];

  const listed = new Set(
    proof.pictures.flatMap((picture) => picture.files.map((file) => file.file)),
  );
  for (const file of expectedFiles()) {
    if (!listed.has(file)) out.push(`${file} is missing from proof.json: take the pictures again`);
  }
  for (const file of listed) {
    const path = join(assets, file);
    if (!existsSync(path)) out.push(`${file} does not exist`);
    else if (statSync(path).size > MAX_BYTES) out.push(`${file} is over ${MAX_BYTES} bytes`);
  }
  for (const file of existsSync(assets) ? readdirSync(assets) : []) {
    // Finder's .DS_Store is gitignored and no picture
    if (!file.startsWith(".") && !listed.has(file))
      out.push(`${file} is in src/assets/proof but not in proof.json`);
  }

  for (const [form, run] of Object.entries({ bad: proof.lint.bad, fixed: proof.lint.fixed })) {
    const fixture = join(FIXTURES, `revenue.${form}.tsx.txt`);
    if (run.source !== readFileSync(fixture, "utf8")) {
      out.push(`the ${form} lint snippet changed: take the transcripts again`);
    }
  }
  return out;
}

export const readProof = (): Proof => JSON.parse(readFileSync(DATA, "utf8")) as Proof;

/** Writes the data in the formatter's form, the one it is committed in, so a save changes only the lines it took. */
const save = (proof: Proof): void => {
  mkdirSync(dirname(DATA), { recursive: true });
  writeFileSync(DATA, `${JSON.stringify(proof, null, 2)}\n`);
  const fmt = Bun.spawnSync([join(ROOT, "node_modules/.bin/oxfmt"), DATA], {
    cwd: ROOT,
    stdout: "ignore",
    stderr: "inherit",
  });
  if (fmt.exitCode !== 0) throw new Error(`proof: oxfmt exited ${fmt.exitCode} on ${DATA}`);
};

/** The pictures with the retaken ones in place of their old selves, in the order of SHOTS. */
export const mergePictures = (committed: Picture[], taken: Picture[]): Picture[] =>
  SHOTS.flatMap(
    ({ id }) =>
      taken.find((picture) => picture.id === id) ??
      committed.find((picture) => picture.id === id) ??
      [],
  );

/** The playground shows the built package; another source builds itself (sources.ts). */
async function buildFor(shots: typeof SHOTS): Promise<void> {
  if (shots.every((shot) => shot.source !== undefined && shot.source !== "playground")) return;
  await run(["bun", "run", "build"], PACKAGE);
  await run(["bun", "--filter", "@basalt-ui/playground", "build"], ROOT);
}

/** The pictures whose page changed since they were taken; a repo that is not checked out is named once and skipped. */
function stalePictures(proof: Proof): Stale[] {
  const root = sourceRoot();
  for (const repo of missingRepos(SHOTS, root)) {
    console.log(`skipped: ${repo} is not under ${root}`);
  }
  return stale(proof.pictures, SHOTS, { root: ROOT, sourceRoot: root });
}

/** The console fixtures the software-factory checkout's contract no longer parses, as warning lines: a warning here, a refusal at the capture. A contract that cannot be read is a warning too. */
async function fixtureDrift(): Promise<string[]> {
  const root = sourceRoot();
  if (!existsSync(contractFile(root))) return [];
  try {
    return drift(await loadContract(root)).map(
      ({ path, name }) => `${path} is no ${name} in the software-factory contract`,
    );
  } catch (error) {
    return [
      `the software-factory contract could not be read: ${error instanceof Error ? error.message : String(error)}`,
    ];
  }
}

async function main(args: string[]): Promise<number> {
  if (args.includes("--check")) {
    const proof = readProof();
    const broken = problems(proof);
    for (const line of broken) console.error(line);
    if (broken.length === 0) console.log("proof: the committed objects are whole");
    const old = stalePictures(proof);
    for (const { id, why } of old.filter(({ note }) => note)) {
      console.log(`note: ${id}: ${why}`);
    }
    const outdated = old.filter(({ note }) => !note);
    for (const { id, why } of outdated) {
      console.log(`warning: ${id}: ${why}`);
      if (process.env["GITHUB_ACTIONS"] === "true") {
        console.log(`::warning title=Stale proof picture::${id}: ${why}`);
      }
    }
    const unwatched = missingWatched(SHOTS, sourceRoot());
    for (const line of unwatched) {
      console.log(`warning: ${line}`);
      if (process.env["GITHUB_ACTIONS"] === "true") {
        console.log(`::warning title=Watched path missing::${line}`);
      }
    }
    const unparsed = await fixtureDrift();
    for (const line of unparsed) {
      console.log(`console fixtures: ${line}`);
      if (process.env["GITHUB_ACTIONS"] === "true") {
        console.log(`::warning title=Console fixture drift::${line}`);
      }
    }
    const warned = outdated.length + unwatched.length + unparsed.length > 0;
    return broken.length > 0 || (args.includes("--strict") && warned) ? 1 : 0;
  }
  if (args.includes("--rehash")) {
    const proof = readProof();
    const pictures = proof.pictures.map((picture) => {
      const shot = SHOTS.find(({ id }) => id === picture.id);
      return shot?.source === undefined || shot.source === "playground"
        ? { ...picture, watch: watchHash(ROOT, shot?.watch ?? []) }
        : picture;
    });
    save({ ...proof, pictures });
    console.log("proof: recorded today's route files as the state of the playground pictures");
    return 0;
  }
  if (args.includes("--stale")) {
    const proof = readProof();
    const ids = new Set(stalePictures(proof).map(({ id }) => id));
    const shots = SHOTS.filter(({ id }) => ids.has(id));
    if (shots.length === 0) {
      console.log("proof: no picture is stale");
      return 0;
    }
    console.log(`proof: retaking ${shots.map(({ id }) => id).join(", ")}`);
    await buildFor(shots);
    const taken = await capturePictures(ASSETS, shots);
    save({ ...proof, pictures: mergePictures(proof.pictures, taken) });
    return 0;
  }
  const only = args.length === 2 && args[0] === "--only" ? args[1] : undefined;
  const shots = only === undefined ? SHOTS : SHOTS.filter((shot) => shot.id === only);
  if ((args.length > 0 && only === undefined) || shots.length === 0) {
    console.error(
      "usage: bun apps/marketing/scripts/proof.ts [--check [--strict] | --stale | --rehash | --only <id>]",
    );
    console.error(`ids: ${SHOTS.map((shot) => shot.id).join(", ")}`);
    return 2;
  }
  await buildFor(shots);
  if (only !== undefined) {
    const taken = await capturePictures(ASSETS, shots);
    const proof = readProof();
    save({ ...proof, pictures: mergePictures(proof.pictures, taken) });
    return 0;
  }
  const { captureTranscripts } = await import("./proof/transcripts");
  await writeFacts();
  save({
    ...(await captureTranscripts()),
    pictures: await capturePictures(ASSETS),
  });
  return 0;
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
