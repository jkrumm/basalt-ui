/**
 * The areas of /components: the parts of `basalt-ui parts --json` by the path they are imported from. Pure, so the
 * page and its tests read one list. Counts and part lines come from the package, never from here.
 */

/** One entry of `basalt-ui parts --json`. */
export type Part = { name: string; useWhen: string; import: string | null; doc: string };

export type Area = {
  id: string;
  title: string;
  /** The line under the title. */
  lead: string;
  /** The import path the area holds; the last area (`base`) takes every other one. */
  from?: string;
  /** A route of the playground, served under /demo/. */
  demo?: { route: string; label: string };
  /** Where to read on: a page of this site, or a part doc of the package. */
  docs: { href: string; label: string };
};

const REPO = "https://github.com/jkrumm/basalt-ui/blob/master/packages/basalt-ui";

/** A part's reference doc in the repository (`docs/button.md`). */
export const docHref = (doc: string): string => `${REPO}/${doc}`;

export const AREAS: readonly Area[] = [
  {
    id: "shell",
    title: "App shell",
    lead: "Rail, header, phone section bar and command palette from one navigation",
    from: "basalt-ui/shell",
    demo: { route: "/", label: "Open the demo company" },
    docs: { href: docHref("docs/app-shell.md"), label: "AppShell reference" },
  },
  {
    id: "page",
    title: "Page",
    lead: "Page layouts, asides, overlays, run lists and settings",
    from: "basalt-ui/page",
    demo: { route: "/ref/mail", label: "Open the mail page" },
    docs: { href: docHref("docs/page.md"), label: "Page reference" },
  },
  {
    id: "cards",
    title: "Cards",
    lead: "Figures, lists, boards, timelines and flows",
    from: "basalt-ui/cards",
    demo: { route: "/kit/board", label: "Open the board" },
    docs: { href: docHref("docs/stat-card.md"), label: "StatCard reference" },
  },
  {
    id: "table",
    title: "Table",
    lead: "One table as rows, list, board or gallery, with a phone mode",
    from: "basalt-ui/table",
    demo: { route: "/ref/parts", label: "Open the parts table" },
    docs: { href: docHref("docs/data-table.md"), label: "DataTable reference" },
  },
  {
    id: "charts",
    title: "Charts",
    lead: "Chart kinds that share one focus with the lists beside them",
    from: "basalt-ui/charts",
    demo: { route: "/charts", label: "Open every chart kind" },
    docs: { href: "/charts", label: "Charts on a content page" },
  },
  {
    id: "controls",
    title: "Controls",
    lead: "View tabs, filters, form rows and appearance settings",
    from: "basalt-ui/controls",
    demo: { route: "/ref/settings", label: "Open the settings page" },
    docs: { href: docHref("docs/control-home.md"), label: "ControlHome reference" },
  },
  {
    id: "form",
    title: "Forms",
    lead: "TanStack Form bound to the fields",
    from: "basalt-ui/form",
    demo: { route: "/kit/forms/whole", label: "Open the whole forms" },
    docs: { href: docHref("docs/create-app-form.md"), label: "createAppForm reference" },
  },
  {
    id: "ai",
    title: "AI chat",
    lead: "Composer, messages, reasoning and tool results as your own parts",
    from: "basalt-ui/ai",
    demo: { route: "/ref/assistant", label: "Open the assistant" },
    docs: { href: docHref("docs/message.md"), label: "Message reference" },
  },
  {
    id: "static",
    title: "Static",
    lead: "Header, hero, article and footer for Astro pages with no client JavaScript",
    from: "basalt-ui/static",
    docs: { href: "/guides/content-sites", label: "Guide: content sites" },
  },
  {
    id: "base",
    title: "Base",
    lead: "Buttons, fields and overlays, the provider, data, testing and tokens",
    demo: { route: "/kit/forms/inputs", label: "Open the inputs" },
    docs: { href: "/docs/introduction", label: "Introduction" },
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
