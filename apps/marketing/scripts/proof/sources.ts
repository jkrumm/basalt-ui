/**
 * Where a picture's page comes from: the playground of this checkout, or another repo's harness, built from a
 * temporary worktree of its origin/master. The owner's checkout of that repo is never built or changed; only its git
 * data holds the worktree until the run removes it.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

export type SourceName = "playground" | "fpp-room";

export type Source = {
  /** The built directory to serve. */
  dist: string;
  /** The short commit another repo was built from; the playground is this checkout's. */
  commit?: string;
  /** Removes what resolving created. Call it in a `finally`. */
  remove: () => Promise<void>;
};

const PLAYGROUND = join(import.meta.dir, "../../../playground/dist");

export async function run(command: string[], cwd: string): Promise<void> {
  const exit = await Bun.spawn(command, { cwd, stdout: "inherit", stderr: "inherit" }).exited;
  if (exit !== 0) throw new Error(`proof: ${command.join(" ")} exited ${exit}`);
}

async function fppRoom(): Promise<Source> {
  const root = process.env["PROOF_SOURCE_ROOT"] ?? join(homedir(), "SourceRoot");
  const repo = join(root, "free-planning-poker");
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
    const head = Bun.spawnSync(["git", "rev-parse", "--short", "HEAD"], { cwd: tree });
    if (!head.success)
      throw new Error("proof: cannot read the commit of the free-planning-poker build");
    return { dist: join(room, "test/ui/dist"), commit: head.stdout.toString().trim(), remove };
  } catch (error) {
    // a failed cleanup must not replace the reason the build failed
    await remove().catch((cleanup: unknown) => console.error(cleanup));
    throw error;
  }
}

/** The playground must be built already; another repo is built here. */
export async function resolveSource(name: SourceName): Promise<Source> {
  if (name === "fpp-room") return fppRoom();
  return { dist: PLAYGROUND, remove: async () => {} };
}
