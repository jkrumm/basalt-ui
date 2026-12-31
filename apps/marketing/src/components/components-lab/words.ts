/** The words of /components: the component showcase. */
export const SHOWCASE = {
  title: "Components | Basalt UI",
  description: (total: number): string =>
    `The ${total} components of basalt-ui by area: app shell, tables, charts, forms, AI chat and static site parts, each shown working and linked to its reference.`,
  heading: "Components",
  lead: (count: number, areas: number): string =>
    `${count} components in ${areas} areas, each shown working.`,
  demo: "Open the demo",
  shellShot: "Open the demo app",
  reference: "Reference",
  helpers: (n: number): string => (n === 1 ? "helper" : "helpers"),
  helperList: (n: number): string => `Hooks, helpers and constants (${n})`,
  components: (n: number): string => (n === 1 ? "component" : "components"),
  list: (n: number): string => (n === 1 ? "The 1 component" : `All ${n} components`),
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

/**
 * The live previews of an area, by part name, in the order the wall draws them. `shell` shows a picture and `base`
 * the parts wall. A name is a part of its area with a preview in the area's wall (components.test.ts).
 */
export const AREA_PREVIEWS = {
  cards: ["StatCard", "BarList", "EventList", "Board", "FocusReadout"],
  table: ["DataTable", "DataTableBody", "TablePager", "CellStack", "CellMeta"],
  charts: ["ChartCard", "Lines", "Bars", "Sparkline", "Sankey", "Treemap"],
  page: [
    "Section",
    "PropertyList",
    "Facts",
    "Heading",
    "DividedList",
    "Toc",
    "QueryState",
    "RefreshButton",
    "RunButton",
  ],
  controls: [
    "FormRow",
    "FormSection",
    "FormGroupRow",
    "FormFooter",
    "ControlView",
    "Stepper",
    "DateStepper",
  ],
  form: ["useAppForm"],
  ai: ["Message", "MessageActions", "Composer", "ModelPicker", "ReasoningTrace"],
  static: [
    "SiteBento",
    "SiteTabs",
    "SiteCodeBlock",
    "SiteComparison",
    "AccentSwitch",
    "SiteBand",
    "SiteCallToAction",
    "SiteHighlight",
    "SiteSection",
    "SiteSplit",
    "SiteStory",
    "SiteDiagram",
    "SiteFacts",
    "SiteDataTable",
    "SiteForm",
    "SiteQuestionList",
    "SitePhoneFrame",
    "SitePlanCard",
    "SiteTrace",
    "SiteAgentRun",
    "SiteTranscript",
    "SiteDayBars",
    "SiteDayBarsGroup",
    "SiteTimeline",
    "SiteIndex",
  ],
} as const;

/** The key parts of each area, shown open as chips; every name is a part of its area (components.test.ts). */
export const AREA_FEATURED: Record<string, string[]> = {
  shell: ["AppShell", "CommandPalette", "defineCommands", "useHotkey"],
  page: ["Page", "PageBar", "Section", "SplitPage", "PageAside", "Peek", "PropertyList", "Facts"],
  cards: [
    "StatCard",
    "StatCell",
    "BarList",
    "EventList",
    "Board",
    "DataPanel",
    "RowList",
    "Schedule",
  ],
  table: [
    "DataTable",
    "TableToolbar",
    "TablePager",
    "BulkBar",
    "useDataTable",
    "useTableViews",
    "CellStack",
    "CellMeta",
  ],
  charts: [
    "ChartCard",
    "Lines",
    "Bars",
    "Sparkline",
    "Heatmap",
    "Waterfall",
    "BandStrip",
    "RangeNavigator",
  ],
  controls: [
    "FilterSet",
    "ViewTabs",
    "ControlHome",
    "FormRow",
    "FormSection",
    "Stepper",
    "DateStepper",
    "WizardDialog",
  ],
  form: ["createAppForm", "useAppForm", "withForm"],
  ai: ["Message", "Composer", "ModelPicker", "ReasoningTrace", "MessageActions", "defineBlock"],
  static: [
    "SiteHero",
    "SiteBento",
    "SiteFeature",
    "SiteSplit",
    "SiteSection",
    "SiteCodeBlock",
    "SiteDataTable",
    "SiteTabs",
    "SiteArticle",
    "SiteComparison",
  ],
  base: ["Button", "Input", "Select", "Dialog", "Tabs", "Menu", "Tooltip", "Switch"],
};
