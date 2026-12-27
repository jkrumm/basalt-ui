/**
 * The 44 px floor of a table row on a touch tablet, whatever the density, as the row variables each
 * box reads. The root holds the app's row height (the head of a view with its own density, and the
 * head's share of a `maxRows` height), the other three the row height under them.
 */
export const TOUCH_APP_ROW =
  'touch-tablet:[--basalt-table-app-row-h:max(2.75rem,var(--basalt-row-h))]'

/** The scroller (the rows' share of a `maxRows` height) and both bodies. */
export const TOUCH_ROW = 'touch-tablet:[--basalt-table-row-h:max(2.75rem,var(--basalt-row-h))]'

/** The head row, at the app's row height: its pressables need the room a scroller would clip. */
export const TOUCH_HEAD_ROW = 'touch-tablet:[--basalt-table-row-h:var(--basalt-table-app-row-h)]'
