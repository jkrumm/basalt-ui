/**
 * Where a picture's page comes from: the playground of this checkout or another repo.
 *
 * `fpp-room` is that repo's interface harness, built from a temporary worktree of its origin/master: only the checkout's
 * git data holds the worktree until the run removes it. `console`, `obsidian` and `draw` are built in the checkout under
 * PROOF_SOURCE_ROOT after its frozen install, which gets nothing but gitignored dependencies and build output; `draw`
 * serves its web app into a temp outDir.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "playwright-core";

import { consoleFixtures, mockConsole } from "./console-fixtures";

export type SourceName = "playground" | "fpp-room" | "console" | "obsidian" | "draw";

export type Source = {
  /** The built directory to serve. */
  dist: string;
  /** The short commit another repo was built from; the playground is this checkout's. */
  commit?: string;
  /** Removes what resolving created. Call it in a `finally`. */
  remove: () => Promise<void>;
  /** Stands in for the source's server on a page, before it loads; what it pushes to `errors` fails the capture. */
  mock?: (page: Page, errors: string[]) => Promise<void>;
};

const PLAYGROUND = join(import.meta.dir, "../../../playground/dist");
/** The made-up notes the obsidian picture shows. */
const VAULT = join(import.meta.dir, "vault");

export const sourceRoot = (): string =>
  process.env["PROOF_SOURCE_ROOT"] ?? join(homedir(), "SourceRoot");

/** A failed command's stderr goes into the error, so it is printed only by a caller that does not expect the failure. */
export async function run(
  command: string[],
  cwd: string,
  env: Record<string, string> = {},
): Promise<void> {
  const child = Bun.spawn(command, {
    cwd,
    env: { ...process.env, ...env },
    stdout: "inherit",
    stderr: "pipe",
  });
  const [stderr, exit] = await Promise.all([new Response(child.stderr).text(), child.exited]);
  if (exit !== 0) {
    throw new Error(`proof: ${command.join(" ")} exited ${exit}\n${stderr.trimEnd()}`);
  }
  process.stderr.write(stderr);
}

/** A checkout nothing has installed since its lockfile moved builds against old dependencies, or not at all. */
const install = (repo: string): Promise<void> => run(["bun", "install", "--frozen-lockfile"], repo);

function headOf(dir: string): string {
  const head = Bun.spawnSync(["git", "rev-parse", "--short", "HEAD"], { cwd: dir });
  if (!head.success) throw new Error(`proof: cannot read the commit of ${dir}`);
  return head.stdout.toString().trim();
}

async function softwareConsole(): Promise<Source> {
  const repo = join(sourceRoot(), "software-factory");
  const app = join(repo, "apps/console");
  await install(repo);
  await run(["bunx", "--no-install", "vite", "build"], app);
  const fixtures = await consoleFixtures(sourceRoot());
  return {
    dist: join(app, "dist"),
    commit: headOf(repo),
    remove: async () => {},
    mock: (page, errors) => mockConsole(page, fixtures, errors),
  };
}

/** The reader over our own notes, into a temp outDir: its default build reads a private vault and writes what it serves. */
async function obsidian(): Promise<Source> {
  const repo = join(sourceRoot(), "basalt-ui-obsidian");
  await install(repo);
  await run(["bun", "run", "build"], repo);
  const dist = mkdtempSync(join(tmpdir(), "proof-vault-"));
  const remove = async (): Promise<void> => rmSync(dist, { recursive: true, force: true });
  try {
    await run(
      [
        "bunx",
        "--no-install",
        "vite",
        "build",
        "--outDir",
        dist,
        "--emptyOutDir",
        "--logLevel",
        "error",
      ],
      join(repo, "apps/demo"),
      { VAULT_DIR: VAULT },
    );
    return { dist, commit: headOf(repo), remove };
  } catch (error) {
    await remove();
    throw error;
  }
}

/** The drawing workspace over its own made-up sample drawings (it seeds them on a first visit), into a temp outDir. */
async function drawApp(): Promise<Source> {
  const repo = join(sourceRoot(), "basalt-ui-draw");
  await install(repo);
  await run(["bun", "run", "build"], repo);
  const dist = mkdtempSync(join(tmpdir(), "proof-draw-"));
  const remove = async (): Promise<void> => rmSync(dist, { recursive: true, force: true });
  try {
    await run(
      [
        "bunx",
        "--no-install",
        "vite",
        "build",
        "--outDir",
        dist,
        "--emptyOutDir",
        "--logLevel",
        "error",
      ],
      join(repo, "apps/web"),
    );
    return { dist, commit: headOf(repo), remove };
  } catch (error) {
    await remove();
    throw error;
  }
}

async function fppRoom(): Promise<Source> {
  const repo = join(sourceRoot(), "free-planning-poker");
  await run(["git", "fetch", "origin", "master"], repo);
  const tree = mkdtempSync(join(tmpdir(), "proof-fpp-"));
  const remove = async (): Promise<void> => {
    try {
      await run(["git", "worktree", "remove", "--force", tree], repo);
    } finally {
      rmSync(tree, { recursive: true, force: true });
      await run(["git", "worktree", "prune"], repo);
    }
  };
  try {
    await run(["git", "worktree", "add", "--detach", tree, "origin/master"], repo);
    // no lifecycle scripts: its `prepare` installs git hooks into the directory the owner's checkout shares
    await run(["bun", "install", "--frozen-lockfile", "--ignore-scripts"], tree);
    const room = join(tree, "apps/room");
    await run(["bunx", "--no-install", "vite", "build", "-c", "test/ui/vite.config.ts"], room);
    return { dist: join(room, "test/ui/dist"), commit: headOf(tree), remove };
  } catch (error) {
    // a failed cleanup must not replace the reason the build failed
    await remove().catch((cleanup: unknown) => console.error(cleanup));
    throw error;
  }
}

/** The playground must be built already; another repo is built here. */
export async function resolveSource(name: SourceName): Promise<Source> {
  if (name === "fpp-room") return fppRoom();
  if (name === "console") return softwareConsole();
  if (name === "obsidian") return obsidian();
  if (name === "draw") return drawApp();
  return { dist: PLAYGROUND, remove: async () => {} };
}
