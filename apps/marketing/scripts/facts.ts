#!/usr/bin/env bun
/**
 * The counts the landing page prints, read from the package and written to src/data/facts.json, which is ignored:
 * the site's dev, typecheck and build scripts run this first. A module of its own, apart from scripts/proof.ts,
 * because the image holds no file outside the workspaces it copies, and the capture code imports some.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { isComponent } from "../src/lib/areas";
import { sourceParts } from "./package-parts";

const ROOT = join(import.meta.dir, "../../..");
const PACKAGE = join(ROOT, "packages/basalt-ui");
export const FACTS = join(import.meta.dir, "../src/data/facts.json");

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

/** Writes the counts the site's pages read; renamed into place, so a build beside it never reads half a file. */
export async function writeFacts(facts?: Facts): Promise<void> {
  const next = `${FACTS}.${process.pid}`;
  mkdirSync(dirname(FACTS), { recursive: true });
  writeFileSync(next, `${JSON.stringify(facts ?? (await readFacts()), null, 2)}\n`);
  renameSync(next, FACTS);
}

if (import.meta.main) await writeFacts();
