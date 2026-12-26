import type { SiteLink, SiteLinkGroup, SiteMenuEntry, SiteNavItem } from "basalt-ui/static";
import { createFormat } from "basalt-ui/core/format";

/** The header's items: three links and two menus. Every page of the site is reached from here, the brand or `PRIMARY`. */
export const NAV: readonly SiteNavItem[] = [
  {
    label: "Components",
    menu: [
      {
        entries: [
          { href: "/components/", label: "All components", description: "Every part by area" },
          {
            href: "/docs/parts/",
            label: "Part reference",
            description: "One page for every part",
          },
          { href: "/charts/", label: "Charts", description: "The chart kinds on a content page" },
          { href: "/colors/", label: "Colors", description: "The derived palette, light and dark" },
          {
            href: "/typography/",
            label: "Typography",
            description: "Three faces and a seven-step scale",
          },
          {
            href: "/spacing/",
            label: "Spacing",
            description: "The ladder behind every gap and gutter",
          },
        ],
      },
    ],
    featured: {
      href: "/demo/",
      label: "Live demo",
      description: "A demo company built from these parts, in your browser",
      image: { src: "/menu/demo.webp", width: 640, height: 400 },
    },
  },
  {
    href: "/docs/introduction/",
    label: "Docs",
    "data-umami-event": "docs_open",
    "data-umami-event-section": "header",
  },
  {
    label: "Guides",
    menu: [
      {
        entries: [
          {
            href: "/guides/content-sites/",
            label: "Content sites",
            description: "Static parts for an Astro page, no client JavaScript",
            image: { src: "/menu/content-sites.svg", width: 320, height: 180 },
          },
          {
            href: "/guides/interactive-content/",
            label: "Interactive content",
            description: "Tabs, a table and a form that need no script",
            image: { src: "/menu/interactive-content.svg", width: 320, height: 180 },
          },
          {
            href: "/guides/islands-in-mdx/",
            label: "Islands in MDX",
            description: "A sortable table and a chart, each with its cost",
            image: { src: "/menu/islands-in-mdx.svg", width: 320, height: 180 },
          },
          { href: "/guides/", label: "All guides", description: "Every guide, newest first" },
        ],
      },
    ],
  },
  { href: "/articles/", label: "Articles" },
  { href: "/demo/", label: "Demo" },
  { href: "/changelog/", label: "Changelog" },
];

/** The header's one filled action, in the bar at every width and at the end of the phone menu. */
export const PRIMARY: SiteLink = { href: "/docs/introduction/", label: "Get started" };

export const FOOTER: readonly SiteLinkGroup[] = [
  {
    title: "Docs",
    links: [
      { href: "/docs/introduction/", label: "Introduction" },
      { href: "/docs/installation/", label: "Installation" },
      { href: "/docs/first-page/", label: "First page" },
      { href: "/docs/agents/", label: "Agents" },
      { href: "/docs/astro-fonts/", label: "Fonts on Astro" },
    ],
  },
  {
    title: "Product",
    links: [
      { href: "/components/", label: "Components" },
      { href: "/charts/", label: "Charts" },
      { href: "/demo/", label: "Live demo" },
    ],
  },
  {
    title: "Tokens",
    links: [
      { href: "/colors/", label: "Colors" },
      { href: "/typography/", label: "Typography" },
      { href: "/spacing/", label: "Spacing" },
    ],
  },
  {
    title: "Project",
    links: [
      { href: "/guides/", label: "Guides" },
      { href: "/articles/", label: "Articles" },
      { href: "/articles/rss.xml", label: "Feed" },
      { href: "/changelog/", label: "Changelog" },
      { href: "/imprint/", label: "Imprint" },
      { href: "/privacy/", label: "Privacy" },
      { href: "https://github.com/jkrumm/basalt-ui", label: "GitHub" },
      { href: "https://www.npmjs.com/package/basalt-ui", label: "npm" },
    ],
  },
  {
    title: "Built with",
    links: [{ href: "https://rollhook.com", label: "RollHook" }],
  },
];

/** The icon files in `public/`, which `SiteHead` links through `Layout.astro`'s `icons` prop. */
export const ICONS = {
  ico: "/favicon.ico",
  appleTouch: "/apple-touch-icon.png",
  manifest: "/manifest.json",
} as const;

/** What the home page's structured data says this site is. */
export const SITE = {
  name: "Basalt UI",
  type: "SoftwareApplication",
  applicationCategory: "DeveloperApplication",
  sameAs: ["https://github.com/jkrumm/basalt-ui", "https://www.npmjs.com/package/basalt-ui"],
} as const;

/** The words of the part reference pages (/docs/parts). */
export const PART_LABELS = {
  title: "Part reference",
  indexDescription:
    "One page for every part of basalt-ui, grouped by area: what it is for, when not to use it and where to import it.",
  import: "Import",
  useWhen: "Use when",
  neverWhen: "Never when",
  instead: "Instead",
  guides: "Guides",
  copyPage: "Copy page",
  copiedPage: "Copied",
  markdown: "Markdown",
  recipes: "Recipes",
  recipeCode: "Code",
  others: (count: number): string => `Hooks, helpers and constants (${count})`,
} as const;

/** The words the static parts show; this site is English. */
export const LABELS = {
  nav: "Main",
  menu: "Menu",
  skip: "Skip to content",
  scheme: "Color scheme",
  schemes: { light: "Light", dark: "Dark", auto: "System" },
  copy: "Copy code",
  copied: "Copied",
  toc: "On this page",
  home: "Home",
  guides: "Guides",
  docs: "Docs",
  pages: "Pages",
  previous: "Previous",
  next: "Next",
  yes: "Yes",
  no: "No",
  search: {
    label: "Search",
    placeholder: "Search docs, guides and articles",
    closeLabel: "Close search",
    allLabel: "All",
    typeLabels: { docs: "Docs", guide: "Guides", article: "Articles" },
    emptyLabel: "No page matches.",
    resultsLabel: "Results",
    loadingLabel: "Searching",
    errorLabel: "Search could not load.",
  },
} as const;

/** Whole minutes to read `body` at 200 words a minute, at least one. */
export function readingMinutes(body: string | undefined): number {
  return Math.max(1, Math.round((body ?? "").split(/\s+/).filter(Boolean).length / 200));
}

const format = createFormat({ locale: "en", timeZone: "UTC" });

/** A day as a reader writes it: UTC, so the build host's zone never moves it. */
export const day = (date: Date): string => format.date(date);

/** Marks the link or menu entry of the page being rendered. */
export function current(items: readonly SiteNavItem[], path: string): SiteNavItem[] {
  const here = path.replace(/\/$/, "") || "/";
  const mark = <T extends SiteLink | SiteMenuEntry>(link: T): T => ({
    ...link,
    current: (link.href.replace(/\/$/, "") || "/") === here,
  });
  return items.map((item) =>
    "menu" in item
      ? {
          ...item,
          menu: item.menu.map((section) => ({ ...section, entries: section.entries.map(mark) })),
        }
      : mark(item),
  );
}
