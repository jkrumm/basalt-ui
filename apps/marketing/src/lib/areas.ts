import { basename } from "node:path";

/**
 * The areas of /components: the parts of `basalt-ui parts --json` by the path they are imported from. Pure, so the
 * page and its tests read one list. Counts and part names come from the package, never from here.
 */

/** One entry of `basalt-ui parts --json`. */
export type Part = { name: string; useWhen: string; import: string | null; doc: string };

export type Area = {
  id: string;
  title: string;
  /** The import path the area holds; the last area (`base`) takes every other one. */
  from?: string;
  /** A route of the playground, served under /demo/. */
  demo?: { route: string };
  /** Where to read on: a page of this site, or a part doc of the package. */
  docs: { href: string };
};

/** The address of a part reference page; astro.config.mjs spells the same prefix for its link rewrite. */
export const partHref = (stem: string): string => `/docs/parts/${stem}/`;

/** A part's page on this site (`docs/button.md` is /docs/parts/button/). */
export const docHref = (doc: string): string => partHref(basename(doc, ".md"));

export const AREAS: readonly Area[] = [
  {
    id: "shell",
    title: "App shell",
    from: "basalt-ui/shell",
    demo: { route: "/" },
    docs: { href: docHref("docs/app-shell.md") },
  },
  {
    id: "page",
    title: "Page",
    from: "basalt-ui/page",
    demo: { route: "/ref/mail" },
    docs: { href: docHref("docs/page.md") },
  },
  {
    id: "cards",
    title: "Cards",
    from: "basalt-ui/cards",
    demo: { route: "/kit/board" },
    docs: { href: docHref("docs/stat-card.md") },
  },
  {
    id: "table",
    title: "Table",
    from: "basalt-ui/table",
    demo: { route: "/ref/parts" },
    docs: { href: docHref("docs/data-table.md") },
  },
  {
    id: "charts",
    title: "Charts",
    from: "basalt-ui/charts",
    demo: { route: "/charts" },
    docs: { href: "/charts/" },
  },
  {
    id: "controls",
    title: "Controls",
    from: "basalt-ui/controls",
    demo: { route: "/ref/settings" },
    docs: { href: docHref("docs/control-home.md") },
  },
  {
    id: "form",
    title: "Forms",
    from: "basalt-ui/form",
    demo: { route: "/kit/forms/whole" },
    docs: { href: docHref("docs/create-app-form.md") },
  },
  {
    id: "ai",
    title: "AI chat",
    from: "basalt-ui/ai",
    demo: { route: "/ref/assistant" },
    docs: { href: docHref("docs/message.md") },
  },
  {
    id: "static",
    title: "Static",
    from: "basalt-ui/static",
    docs: { href: "/guides/content-sites/" },
  },
  {
    id: "base",
    title: "Base",
    demo: { route: "/kit/forms/inputs" },
    docs: { href: "/docs/introduction/" },
  },
];

/** A component is PascalCase; a hook, a helper or a constant is not. scripts/proof.ts counts by this too. */
export const isComponent = (name: string): boolean => /^[A-Z][a-z0-9][A-Za-z0-9]*$/.test(name);

export type AreaParts = Area & { components: Part[]; others: Part[] };

/** Every entry that has an import path, in exactly one area. An entry without one is a guide, not a part. */
export function group(parts: readonly Part[]): AreaParts[] {
  const named = new Set(AREAS.flatMap((area) => area.from ?? []));
  return AREAS.map((area) => {
    const own = parts.filter(
      (part) =>
        part.import !== null &&
        (area.from === undefined ? !named.has(part.import) : part.import === area.from),
    );
    return {
      ...area,
      components: own.filter((part) => isComponent(part.name)),
      others: own.filter((part) => !isComponent(part.name)),
    };
  });
}
