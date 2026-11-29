/**
 * The tour the landing page lists: one line and the parts it proves for each stop of the nav's
 * `tour` section, keyed by the nav item id. The order and the links are the nav's.
 */
export type TourStop = { line: string; parts: string }

export const TOUR: Readonly<Record<string, TourStop>> = {
  shell: {
    line: 'One nav declaration drives the rail, the phone section bar, the breadcrumb and the title.',
    parts: 'AppShell, defineNav, CommandPalette, PageAside',
  },
  'ref-parts': {
    line: 'A list page with counted views, a summary strip, a grouped table and a board view.',
    parts: 'list-page block, ViewTabs, DataTable, BulkBar',
  },
  table: {
    line: 'A server table in the reading look: filters, totals, selection and a record panel.',
    parts: 'DataTable, useDataTable, detailState, TableToolbar',
  },
  board: {
    line: 'Work in stages: drag a card between columns, or move it from its menu.',
    parts: 'Board, KanbanCard, applyMove',
  },
  'ref-supplier': {
    line: 'A record page: identity in the band, properties edited in place, tabs and a feed.',
    parts: 'record-page block, PageBar identity, PropertyList',
  },
  'ref-settings': {
    line: 'Settings in panes with one save, and the reader’s appearance.',
    parts: 'settings-page block, SettingsLayout, AppearanceSwitcher',
  },
  forms: {
    line: 'Four whole forms: a create dialog, a settings page, a multi-step flow and a wizard.',
    parts: 'useAppForm, FormSection, Stepper, WizardDialog',
  },
  dashboard: {
    line: 'Bitcoin on a log axis colored by the CBBI, its metrics and cycles on one hover.',
    parts: 'CartesianChart, RangeNavigator, ChartCard, DataTable focus holds, useChartFocus',
  },
  charts: {
    line: 'A price cycle on a log axis with a window, two charts on one readout, a waterfall, a heat grid.',
    parts: 'CartesianChart, RangeNavigator, Waterfall, Heatmap, ChartCard',
  },
  content: {
    line: 'An authored MDX article with an on-this-page rail and links to the next stop.',
    parts: 'ArticleLayout, mdxComponents, CodeBlock',
  },
  states: {
    line: 'One list loading, empty and failed; the connection and the age of the data; overlays.',
    parts: 'shotState, EmptyState, ConnectionIndicator, RefreshButton, OverlayHost, StepRail',
  },
}
