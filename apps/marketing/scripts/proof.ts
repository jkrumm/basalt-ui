#!/usr/bin/env bun
/**
 * The landing page's proof objects (docs/landing/CONCEPT.md): product pictures, real CLI transcripts and the counts read
 * from the package, written to src/data/proof.json and src/assets/proof/. Everything is committed, because the image has
 * no browser.
 *
 *   bun apps/marketing/scripts/proof.ts            build the package and the playground, then write everything
 *   bun apps/marketing/scripts/proof.ts --counts   counts, licence and release only (no build, no browser)
 *   bun apps/marketing/scripts/proof.ts --check    compare the committed data with the package; writes nothing
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { MAX_BYTES, expectedFiles } from "./proof/pictures";
import type { Picture } from "./proof/pictures";
import type { Transcripts } from "./proof/transcripts";

const ROOT = join(import.meta.dir, "../../..");
const PACKAGE = join(ROOT, "packages/basalt-ui");
export const DATA = join(import.meta.dir, "../src/data/proof.json");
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

export type Proof = Facts & Transcripts & { pictures: Picture[] };

const COMPONENT = /^[A-Z][a-z0-9][A-Za-z0-9]*$/;

const text = (path: string): string => readFileSync(join(PACKAGE, path), "utf8");

const found = <T>(value: T | null | undefined, what: string): T => {
  if (value === null || value === undefined) throw new Error(`proof: cannot read ${what}`);
  return value;
};

/** Reads the package's source, never its dist, so the check runs on a fresh checkout. */
export async function readFacts(): Promise<Facts> {
  // computed paths: the site's typecheck must not follow into the package's source
  const catalog = (await import(join(PACKAGE, "src/cli/docs/catalog.ts"))) as {
    readDocs: (root: string) => unknown[];
    partDocs: (docs: unknown[]) => { name: string }[];
  };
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
    parts: catalog
      .partDocs(catalog.readDocs(PACKAGE))
      .map((part) => part.name)
      .filter((name) => COMPONENT.test(name)),
    chartKinds: surface.filter(
      (name) => COMPONENT.test(name) && name !== "CartesianChart" && name !== "ChartCard",
    ),
    tableLayouts: [...layouts.matchAll(/'([a-z]+)'/g)].map((match) => match[1]!),
    lintIds: Object.keys(lint.default.rules),
    tanstack: Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies })
      .filter((name) => name.startsWith("@tanstack/"))
      .toSorted(),
  };
}

const FIXTURES = join(import.meta.dir, "proof");

/** Every way the committed proof has drifted from the package or from this script, as one line each. */
export function problems(proof: Proof, facts: Facts, assets = ASSETS): string[] {
  const out: string[] = [];
  for (const key of Object.keys(facts) as (keyof Facts)[]) {
    if (!Bun.deepEquals(proof[key], facts[key])) {
      out.push(
        `${key} no longer matches the package: run bun apps/marketing/scripts/proof.ts --counts`,
      );
    }
  }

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

const save = (proof: Proof): void => {
  mkdirSync(dirname(DATA), { recursive: true });
  writeFileSync(DATA, `${JSON.stringify(proof, null, 2)}\n`);
};

async function run(command: string[], cwd: string): Promise<void> {
  const exit = await Bun.spawn(command, { cwd, stdout: "inherit", stderr: "inherit" }).exited;
  if (exit !== 0) throw new Error(`proof: ${command.join(" ")} exited ${exit}`);
}

async function main(args: string[]): Promise<number> {
  if (args.includes("--check")) {
    const broken = problems(readProof(), await readFacts());
    for (const line of broken) console.error(line);
    if (broken.length === 0) console.log("proof: the committed objects match the package");
    return broken.length === 0 ? 0 : 1;
  }
  if (args.includes("--counts")) {
    save({ ...readProof(), ...(await readFacts()) });
    return 0;
  }
  if (args.length > 0) {
    console.error("usage: bun apps/marketing/scripts/proof.ts [--check | --counts]");
    return 2;
  }
  await run(["bun", "run", "build"], PACKAGE);
  await run(["bun", "--filter", "@basalt-ui/playground", "build"], ROOT);
  const { captureTranscripts } = await import("./proof/transcripts");
  const { capturePictures } = await import("./proof/pictures");
  save({
    ...(await readFacts()),
    ...(await captureTranscripts()),
    pictures: await capturePictures(ASSETS),
  });
  return 0;
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
