/** The package's parts and the repo files a page links, read from source so a test needs no build. */
import { existsSync } from "node:fs";
import { join } from "node:path";

import type { Part } from "../src/lib/areas";

const ROOT = join(import.meta.dir, "../../..");
export const PACKAGE = join(ROOT, "packages/basalt-ui");
const ROUTES = join(ROOT, "apps/playground/src/routes");

export async function sourceParts(): Promise<Part[]> {
  // a computed path: the site's typecheck must not follow into the package's source
  const catalog = (await import(join(PACKAGE, "src/cli/docs/catalog.ts"))) as {
    readDocs: (root: string) => unknown[];
    partDocs: (docs: unknown[]) => Part[];
  };
  return catalog.partDocs(catalog.readDocs(PACKAGE));
}

/** Whether the playground has a page at `route`: /demo/ answers every path with the app, so a 404 never shows. */
export const demoRoute = (route: string): boolean =>
  route === "/" ||
  [`${route}.tsx`, `${route}/index.tsx`].some((file) => existsSync(join(ROUTES, file)));

/** Whether a link into this repository names a file that is here. */
export function repoFile(href: string): boolean {
  const path = /^https:\/\/github\.com\/jkrumm\/basalt-ui\/blob\/master\/(.+)$/.exec(href)?.[1];
  return path === undefined || existsSync(join(ROOT, path));
}
