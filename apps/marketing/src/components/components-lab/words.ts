/** The words of /components: the component showcase. */
export const SHOWCASE = {
  title: "Components | Basalt UI",
  description: (total: number): string =>
    `The ${total} components of basalt-ui by area: app shell, tables, charts, cards, forms, AI chat and static site parts, each area shown working and each part linked to its reference.`,
  heading: "Components",
  lead: (count: number, areas: number): string =>
    `${count} components in ${areas} areas, from the app shell to the static site parts. Each area shows itself working; each part says when to reach for it.`,
  demo: "Open the demo",
  reference: "Reference",
  helpers: (n: number): string => (n === 1 ? "helper" : "helpers"),
  helperList: (n: number): string => `Hooks, helpers and constants (${n})`,
  components: (n: number): string => (n === 1 ? "component" : "components"),
  list: (n: number): string => (n === 1 ? "The 1 component" : `All ${n} components`),
  live: "Live, on this page",
} as const;

/** One sentence per area: what the area is for. */
export const AREA_TEXT: Record<string, string> = {
  shell:
    "The frame of an app: header, rail, one scroll area and the phone's section bar, from one navigation list.",
  page: "What a route returns: the page bar, sections, split views, peeks and the states in between.",
  cards:
    "Figures, lists, boards and feeds in one card frame, each with its loading and empty state.",
  table: "One DataTable for sorting, filters, saved views, boards and galleries.",
  charts: "Chart kinds on one engine, each card leading with its figure.",
  controls:
    "Filters, view switches and form rows that keep their state in the URL or on the device.",
  form: "Typed forms with errors on blur and one submit.",
  ai: "Messages, a composer and streamed replies for an assistant inside the app.",
  static:
    "Astro parts that render to HTML with no script: heroes, bands, articles and docs navigation.",
  base: "The primitives on Base UI: buttons, fields, pickers, overlays and the small parts in between.",
};

/** The picture of each area: a capture of a built page (proof.json), or the live wall for the primitives. */
export const AREA_SHOT: Record<string, string> = {
  shell: "overview",
  page: "phone-list",
  cards: "board",
  table: "table",
  charts: "charts",
  controls: "forms",
  form: "form",
  ai: "chat",
};
