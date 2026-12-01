/**
 * Dogfood cycle 5 (docs/v3/cycles/dogfood-5.md): the Overview's one store. The console keeps
 * `project`, `origin` and `state` in the URL (`/?project=argo&state=running`) and the open Issue as
 * the peek's search key; so does this page. `screen` is the cycle's switch for the shots of each
 * phase. The chart card's Count and Window are the card's own widget on this one store. Its id,
 * `issuesOverTime`, is cycle 4's on purpose: since dogfood-4.1 sibling page stores may repeat one.
 */
import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import type { LazyLabel } from 'basalt-ui'
import { defineControls, field } from 'basalt-ui/router'
import { label } from '../../demo/i18n'
import { PROJECT_NAMES } from '../../demo/untranslated'
import {
  COUNT_LABELS,
  ORIGINS,
  ORIGIN_LABELS,
  TREND_COUNTS,
  TREND_WINDOWS,
  WINDOW_LABELS,
  WORK_LABELS,
  WORK_STATES,
} from './overview-fixtures'

const SCREENS = ['ready', 'loading', 'empty', 'error', 'stale'] as const
export type Screen = (typeof SCREENS)[number]

/** Each descriptor of a table as a lazy label, so a control reads it in the active language. */
const lazy = (table: Readonly<Record<string, MessageDescriptor>>): Record<string, LazyLabel> =>
  Object.fromEntries(Object.entries(table).map(([key, message]) => [key, label(message)]))

export const overview = defineControls({
  id: 'cycle-dogfood-5-overview',
  scope: 'page',
  fields: {
    project: field
      .enum(['all', 'argo', 'orion', 'pearl'], 'all')
      .labels({ all: label(msg`All projects`), ...PROJECT_NAMES }),
    origin: field
      .enum(['all', ...ORIGINS], 'all')
      .labels({ all: label(msg`All origins`), ...lazy(ORIGIN_LABELS) }),
    state: field
      .enum(['all', ...WORK_STATES], 'all')
      .labels({ all: label(msg`All states`), ...lazy(WORK_LABELS) }),
    issue: field.string('', { history: 'push' }),
    screen: field.enum(SCREENS, 'ready'),
  },
  widgets: {
    issuesOverTime: {
      count: field.enum(TREND_COUNTS, 'running').labels(lazy(COUNT_LABELS)),
      window: field.enum(TREND_WINDOWS, '7d').labels(WINDOW_LABELS),
    },
  },
})
