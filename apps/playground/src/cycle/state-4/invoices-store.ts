/** State cycle 4: the invoices page's one store. Every filter, the view and the open invoice live in the URL. */
import { msg } from '@lingui/core/macro'
import { defineControls, field } from 'basalt-ui/router'
import { label } from '../../demo/i18n'
import { STATUSES, STATUS_LABELS, daysAgo, isoToday } from './invoices-api'

const last = (days: number) => (now: Date) => ({ from: daysAgo(days, now), to: isoToday(now) })

export const invoices = defineControls({
  id: 'cycle-state-4-invoices',
  scope: 'page',
  fields: {
    issued: field
      .range({
        presets: ['7d', '30d', '90d'],
        fallback: '30d',
        custom: true,
        window: { '7d': last(7), '30d': last(30), '90d': last(90) },
      })
      .labels({
        '7d': label(msg`Last 7 days`),
        '30d': label(msg`Last 30 days`),
        '90d': label(msg`Last 90 days`),
        custom: label(msg`Custom range`),
      }),
    status: field.multi(STATUSES, []).labels(STATUS_LABELS),
    q: field.string('', { max: 80 }),
    disputed: field.boolean(false),
    view: field
      .enum(['table', 'chart'], 'table', { history: 'push' })
      .labels({ table: label(msg`Table`), chart: label(msg`Chart`) }),
    invoice: field.string('', { history: 'push' }),
  },
})
