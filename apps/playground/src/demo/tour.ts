import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'

/**
 * The tour the start page's gallery lists: one line for each stop of the nav's
 * `tour` section, keyed by the nav item id. The order and the links are the nav's.
 */
export type TourStop = { line: MessageDescriptor }

export const TOUR: Readonly<Record<string, TourStop>> = {
  'ref-parts': {
    line: msg`A list page with counted views, a summary strip, a grouped table and a board view.`,
  },
  table: {
    line: msg`A server table in the reading look: filters, totals, selection and a record panel.`,
  },
  board: {
    line: msg`Work in stages: drag a card between columns, or move it from its menu.`,
  },
  'ref-supplier': {
    line: msg`A record page: identity in the band, properties edited in place, tabs and a feed.`,
  },
  'ref-settings': {
    line: msg`Settings in panes with one save, and the reader’s appearance.`,
  },
  forms: {
    line: msg`Four whole forms: a create dialog, a settings page, a multi-step flow and a wizard.`,
  },
  dashboard: {
    line: msg`Bitcoin on a log axis colored by the CBBI, its metrics and cycles on one hover.`,
  },
  charts: {
    line: msg`Every chart kind once, each card asking its own question, and five thousand requests on the canvas path.`,
  },
  content: {
    line: msg`An authored MDX article with an on-this-page rail and links to the next stop.`,
  },
  states: {
    line: msg`One list loading, empty and failed; the connection and the age of the data; overlays.`,
  },
}
