/** A recipe doc of the package (docs/recipes/<name>.md), read at build time: Node, never a page script. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type Recipe = { name: string; useWhen: string; code: string };

/** The front matter's `use-when` and the first `tsx` fence. A recipe without either fails the build. */
export function readRecipe(name: string): Recipe {
  // astro runs from the app's directory, in the image and on a dev host
  const doc = readFileSync(
    join(process.cwd(), "node_modules/basalt-ui/docs/recipes", `${name}.md`),
    "utf8",
  );
  const useWhen = /^use-when:\s*(.+)$/m.exec(doc)?.[1];
  const code = /^```tsx\n([\s\S]*?)^```$/m.exec(doc)?.[1];
  if (useWhen === undefined || code === undefined)
    throw new Error(`/docs/parts: recipe ${name} has no use-when or no tsx fence`);
  return { name, useWhen, code };
}
