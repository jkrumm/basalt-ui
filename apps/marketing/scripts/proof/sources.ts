/**
 * Where a picture's page comes from: the playground of this checkout or another repo.
 *
 * `fpp-room` is that repo's interface harness, built from a temporary worktree of its origin/master: only the checkout's
 * git data holds the worktree until the run removes it. `console` is built in the checkout under PROOF_SOURCE_ROOT after
 * its frozen install, which gets nothing but gitignored dependencies and build output; `obsidian`, `draw`, `mail` and `startpage`
 * serve their demo app from a temp outDir.
 */
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "playwright-core";

import { consoleFixtures, loadContract, mockConsole } from "./console-fixtures";

export type SourceName =
  | "playground"
  | "fpp-room"
  | "console"
  | "obsidian"
  | "draw"
  | "mail"
  | "startpage";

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
  const fixtures = consoleFixtures(await loadContract(sourceRoot()));
  return {
    dist: join(app, "dist"),
    commit: headOf(repo),
    remove: async () => {},
    mock: (page, errors) => mockConsole(page, fixtures, errors),
  };
}

/**
 * A demo app of another repo over its own made-up data, built into a temp outDir: its default build reads a private
 * source or writes what it serves, so the proof never takes it. `env` reaches the vite build alone. A repo whose demo
 * reads its packages as source names its vite `config` and is not built first.
 */
async function demoApp(
  repo: string,
  app: string,
  prefix: string,
  { env, config }: { env?: Record<string, string>; config?: string } = {},
): Promise<Source> {
  const root = join(sourceRoot(), repo);
  await install(root);
  if (config === undefined) await run(["bun", "run", "build"], root);
  const dist = mkdtempSync(join(tmpdir(), prefix));
  const remove = async (): Promise<void> => rmSync(dist, { recursive: true, force: true });
  try {
    await run(
      [
        "bunx",
        "--no-install",
        "vite",
        "build",
        ...(config === undefined ? [] : ["--config", config]),
        "--outDir",
        dist,
        "--emptyOutDir",
        "--logLevel",
        "error",
      ],
      join(root, app),
      env,
    );
    return { dist, commit: headOf(root), remove };
  } catch (error) {
    await remove();
    throw error;
  }
}

/** The reader over our own notes: the made-up vault in scripts/proof/vault, never the private one of its default build. */
const obsidian = (): Promise<Source> =>
  demoApp("basalt-ui-obsidian", "apps/demo", "proof-vault-", { env: { VAULT_DIR: VAULT } });

/** The drawing workspace over its own seeded sample drawings (it seeds them on a first visit). */
const drawApp = (): Promise<Source> => demoApp("basalt-ui-draw", "apps/web", "proof-draw-");

/** The mail client over the invented mail its demo starts with (no server, stores nothing). */
const mailApp = (): Promise<Source> => demoApp("basalt-ui-mail", "apps/demo", "proof-mail-");

/** The icons the demo asks its server for, written beside its build as its own `bun run demo` does into `dist-demo`. */
const ICONS = `
import { mkdir } from "node:fs/promises";
import { createIcons } from "basalt-ui-startpage/node";
import { iconNames } from "./scripts/demo-files.ts";
import { demoPage } from "./src/demo/page.ts";
const out = process.env.PROOF_OUT + "/api/icons";
await mkdir(out, { recursive: true });
const icon = createIcons();
for (const name of iconNames(demoPage(new Date()))) {
  const svg = await icon(name);
  if (svg === undefined) throw new Error("no icon " + name);
  await Bun.write(out + "/" + name, svg);
}
`;

/**
 * The start page's public demo over its invented page, never a running one. The static server knows no type for a file
 * without an extension, so the icons are answered as the SVG they are.
 */
async function startpageApp(): Promise<Source> {
  const app = "apps/web";
  const source = await demoApp("basalt-ui-startpage", app, "proof-start-", {
    config: "vite.demo.config.ts",
  });
  try {
    await run(["bun", "-e", ICONS], join(sourceRoot(), "basalt-ui-startpage", app), {
      PROOF_OUT: source.dist,
    });
  } catch (error) {
    await source.remove();
    throw error;
  }
  return {
    ...source,
    mock: async (page, errors) => {
      await page.route("**/api/icons/*", async (route) => {
        const path = join(source.dist, new URL(route.request().url()).pathname);
        if (!existsSync(path)) errors.push(`no icon file for ${route.request().url()}`);
        await route.fulfill({ path, contentType: "image/svg+xml" });
      });
    },
  };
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
  if (name === "mail") return mailApp();
  if (name === "startpage") return startpageApp();
  return { dist: PLAYGROUND, remove: async () => {} };
}
