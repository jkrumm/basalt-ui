/**
 * The tour the landing page lists: one line and the parts it proves for each stop of the nav's
 * `tour` section, keyed by the nav item id. The order and the links are the nav's.
 */
export type TourStop = { line: string; parts: string }

export const TOUR: Readonly<Record<string, TourStop>> = {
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
    line: 'Every chart kind once, each card asking its own question, and five thousand requests on the canvas path.',
    parts:
      'CartesianChart, Lines, Bars, BarList, BandStrip, IntervalTrack, Heatmap, Waterfall, RangeNavigator',
  },
  tree: {
    line: 'A repository of ten thousand files: rename in place, drag, favorites and changed-file counts.',
    parts: 'Tree, treePrefs, SplitPage, DataPanel',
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
