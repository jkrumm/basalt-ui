/**
 * The package's own part list, read at build time through its CLI. Build-time only: Node, never a page script.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

import type { Part } from "./areas";

/** `basalt-ui parts --json`, run inside the package so no site manifest rewrites an import path. */
export function readParts(): Part[] {
  cached ??= readOnce();
  return cached;
}

let cached: Part[] | undefined;

function readOnce(): Part[] {
  // astro runs from the app's directory, in the image and on a dev host; the unit suite runs from the repo root
  const app = existsSync("apps/marketing/package.json")
    ? join(process.cwd(), "apps/marketing")
    : process.cwd();
  const pkg = join(app, "node_modules/basalt-ui");
  const out = execFileSync(process.execPath, [join(pkg, "bin/basalt-ui.mjs"), "parts", "--json"], {
    cwd: pkg,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  return JSON.parse(out) as Part[];
}
