/**
 * The transcripts: a fresh folder gets create-vite and the packed package of this tree, then the real `init --profile app`,
 * `doctor`, and `lint` on the committed bad snippet and on its fixed form, which must also build.
 */
import { copyFileSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";

export type Run = { command: string; exit: number; output: string[] };

export type Transcripts = {
  /** `before` is what the folder got first; its output is not kept. */
  setup: { before: string[]; runs: Run[] };
  lint: { file: string; bad: Run & { source: string }; fixed: Run & { source: string } };
};

const PACKAGE = join(import.meta.dir, "../../../../packages/basalt-ui");
const CREATE_VITE = "create-vite@9.4.0";
const BIN = "./node_modules/.bin/basalt-ui";
const PAGE = "src/routes/_app/revenue.tsx";

async function shell(command: string, cwd: string): Promise<Run> {
  const child = Bun.spawn(["sh", "-c", `${command} 2>&1`], {
    cwd,
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0", BASALT_CWD: undefined },
    stdout: "pipe",
  });
  const [out, exit] = await Promise.all([new Response(child.stdout).text(), child.exited]);
  return { command, exit, output: stripVTControlCharacters(out).trimEnd().split("\n") };
}

async function succeed(command: string, cwd: string): Promise<Run> {
  const run = await shell(command, cwd);
  if (run.exit !== 0) {
    throw new Error(`proof: ${command} exited ${run.exit}\n${run.output.join("\n")}`);
  }
  return run;
}

export async function captureTranscripts(): Promise<Transcripts> {
  const packed = mkdtempSync(join(tmpdir(), "basalt-proof-pack-"));
  const app = mkdtempSync(join(tmpdir(), "basalt-proof-app-"));
  // the folders are this machine's: no committed line names them
  const paths = [realpathSync(app), app, realpathSync(packed), packed];
  const clean = (run: Run): Run => ({
    ...run,
    output: run.output.map((line) => paths.reduce((at, path) => at.replaceAll(path, "."), line)),
  });
  try {
    await succeed(`bun pm pack --destination '${packed}'`, PACKAGE);
    const { version } = JSON.parse(readFileSync(join(PACKAGE, "package.json"), "utf8")) as {
      version: string;
    };
    await succeed(`bunx ${CREATE_VITE} . --template react-ts --no-interactive`, app);
    await succeed("bun install", app);
    await succeed(`bun add '${join(packed, `basalt-ui-${version}.tgz`)}'`, app);
    const init = await succeed(`${BIN} init --profile app`, app);
    const doctor = await succeed(`${BIN} doctor`, app);

    const lintOf = async (form: "bad" | "fixed"): Promise<Run & { source: string }> => {
      const fixture = join(import.meta.dir, `revenue.${form}.tsx.txt`);
      copyFileSync(fixture, join(app, PAGE));
      const run = clean(await shell(`${BIN} lint --file ${PAGE}`, app));
      return { ...run, source: readFileSync(fixture, "utf8") };
    };
    const bad = await lintOf("bad");
    if (bad.exit !== 1) throw new Error(`proof: lint passed the bad snippet (exit ${bad.exit})`);
    const fixed = await lintOf("fixed");
    if (fixed.exit !== 0) {
      throw new Error(`proof: lint refused the fixed snippet\n${fixed.output.join("\n")}`);
    }
    await succeed("bun run check", app);

    return {
      setup: {
        before: ["bun create vite . --template react-ts", "bun install", "bun add basalt-ui"],
        runs: [clean(init), clean(doctor)],
      },
      lint: { file: PAGE, bad, fixed },
    };
  } finally {
    rmSync(app, { recursive: true, force: true });
    rmSync(packed, { recursive: true, force: true });
  }
}
