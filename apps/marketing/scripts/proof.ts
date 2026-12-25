#!/usr/bin/env bun
/**
 * The landing page's proof objects (docs/archive/landing/CONCEPT.md): product pictures and real CLI transcripts, written to
 * src/data/proof.json and src/assets/proof/ and committed, because the image has no browser. The counts read from the
 * package go to src/data/facts.json, which is ignored: the site's dev, typecheck and build scripts write it first.
 *
 *   bun apps/marketing/scripts/proof.ts            build the package and the playground, then write everything
 *   bun apps/marketing/scripts/proof.ts --only <id>  retake one picture and leave the rest of the data alone
 *   bun apps/marketing/scripts/proof.ts --facts    write src/data/facts.json only (no build, no browser)
 *   bun apps/marketing/scripts/proof.ts --check    compare the committed data with the package; writes nothing; a
 *                                                  picture whose page changed since it was taken is a warning
 *   bun apps/marketing/scripts/proof.ts --check --strict  the same, and a stale picture fails the run
 *   bun apps/marketing/scripts/proof.ts --stale    retake only the stale pictures (the route's files, or the other repo's app folder)
 *   bun apps/marketing/scripts/proof.ts --rehash   record today's route files as the playground pictures' state; takes nothing
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

import { isComponent } from "../src/lib/areas";
import { sourceParts } from "./package-parts";
import { MAX_BYTES, SHOTS, capturePictures, expectedFiles } from "./proof/pictures";
import type { Picture } from "./proof/pictures";
import { run, sourceRoot } from "./proof/sources";
import { missingRepos, stale, watchHash } from "./proof/stale";
import type { Stale } from "./proof/stale";
import type { Transcripts } from "./proof/transcripts";

const ROOT = join(import.meta.dir, "../../..");
const PACKAGE = join(ROOT, "packages/basalt-ui");
export const DATA = join(import.meta.dir, "../src/data/proof.json");
export const FACTS = join(import.meta.dir, "../src/data/facts.json");
export const ASSETS = join(import.meta.dir, "../src/assets/proof");

/** What the package says about itself. Lists of names, so two branches that each add one merge; the page prints the length. */
export type Facts = {
  licence: string;
  release: { version: string; date: string };
  /** Components of `basalt-ui parts`: PascalCase names, so no hook, helper, constant or guide. */
  parts: string[];
  /** The chart components of basalt-ui/charts, without the base (CartesianChart) and the card (ChartCard). */
  chartKinds: string[];
  tableLayouts: string[];
  lintIds: string[];
  /** The TanStack libraries the package depends on or binds as an optional peer. */
  tanstack: string[];
};

export type Proof = Transcripts & { pictures: Picture[] };

const text = (path: string): string => readFileSync(join(PACKAGE, path), "utf8");

const found = <T>(value: T | null | undefined, what: string): T => {
  if (value === null || value === undefined) throw new Error(`proof: cannot read ${what}`);
  return value;
};

/** Reads the package's source, never its dist, so the check runs on a fresh checkout. */
export async function readFacts(): Promise<Facts> {
  // a computed path: the site's typecheck must not follow into the package's source
  const lint = (await import(join(PACKAGE, "src/lint/index.ts"))) as {
    default: { rules: Record<string, unknown> };
  };
  const manifest = JSON.parse(text("package.json")) as {
    license: string;
    dependencies: Record<string, string>;
    peerDependencies: Record<string, string>;
  };
  const surface = JSON.parse(text("scripts/export-surface/charts.json")) as string[];
  const layouts = found(
    /export type BuiltinLayout = (.+)/.exec(text("src/table/contract.ts"))?.[1],
    "BuiltinLayout in src/table/contract.ts",
  );
  const heading = found(
    /^## \[([\d.]+)\]\([^)]*\) \((\d{4}-\d{2}-\d{2})\)/m.exec(text("CHANGELOG.md")),
    "the newest release in CHANGELOG.md",
  );
  // the release commit refreshes this file (.releaserc.json), so the newest heading is the last release
  return {
    licence: manifest.license,
    release: { version: heading[1]!, date: heading[2]! },
    parts: (await sourceParts()).map((part) => part.name).filter(isComponent),
    chartKinds: surface.filter(
      (name) => isComponent(name) && name !== "CartesianChart" && name !== "ChartCard",
    ),
    tableLayouts: [...layouts.matchAll(/'([a-z]+)'/g)].map((match) => match[1]!),
    lintIds: Object.keys(lint.default.rules),
    tanstack: Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies })
      .filter((name) => name.startsWith("@tanstack/"))
      .toSorted(),
  };
}

const FIXTURES = join(import.meta.dir, "proof");

/** Writes the counts the site's pages read; renamed into place, so a build beside it never reads half a file. */
export async function writeFacts(facts?: Facts): Promise<void> {
  const next = `${FACTS}.${process.pid}`;
  mkdirSync(dirname(FACTS), { recursive: true });
  writeFileSync(next, `${JSON.stringify(facts ?? (await readFacts()), null, 2)}\n`);
  renameSync(next, FACTS);
}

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

async function main(args: string[]): Promise<number> {
  if (args.includes("--check")) {
    const proof = readProof();
    const broken = problems(proof);
    for (const line of broken) console.error(line);
    if (broken.length === 0) console.log("proof: the committed objects are whole");
    const old = stalePictures(proof);
    for (const { id, why } of old) {
      console.log(`warning: ${id}: ${why}`);
      if (process.env["GITHUB_ACTIONS"] === "true") {
        console.log(`::warning title=Stale proof picture::${id}: ${why}`);
      }
    }
    return broken.length > 0 || (args.includes("--strict") && old.length > 0) ? 1 : 0;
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
  if (args.includes("--facts")) {
    await writeFacts();
    return 0;
  }
  const only = args.length === 2 && args[0] === "--only" ? args[1] : undefined;
  const shots = only === undefined ? SHOTS : SHOTS.filter((shot) => shot.id === only);
  if ((args.length > 0 && only === undefined) || shots.length === 0) {
    console.error(
      "usage: bun apps/marketing/scripts/proof.ts [--check [--strict] | --facts | --stale | --rehash | --only <id>]",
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
