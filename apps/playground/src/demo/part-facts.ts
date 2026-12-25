import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import type { useLingui } from '@lingui/react/macro'
import type { CalendarDate, Format } from 'basalt-ui'
import { CATEGORY_LABELS, STOCK_LABELS } from './ref-inventory'
import type { Part, Plan } from './ref-inventory'

type Translate = ReturnType<typeof useLingui>['t']

/** The replenishment plans' words: the one table the list page and the part facts read. */
export const PLAN_WORDS: Record<Plan, MessageDescriptor> = {
  'No action': msg`No action`,
  Reorder: msg`Reorder`,
  'On order': msg`On order`,
  'On hold': msg`On hold`,
}

/** What the part's record page and its peek both list, so the two never differ. */
export function partFacts(part: Part, t: Translate, f: Format): { label: string; value: string }[] {
  return [
    { label: t(msg`Category`), value: CATEGORY_LABELS[part.category] },
    { label: t(msg`Stock`), value: STOCK_LABELS[part.stock] },
    { label: t(msg`On hand`), value: `${f.number(part.onHand)} pcs` },
    { label: t(msg`Reorder at`), value: `${f.number(part.reorderAt)} pcs` },
    { label: t(msg`Unit cost`), value: f.money(part.unitCost, 'EUR') },
    { label: t(msg`Stock value`), value: f.money(part.value, 'EUR') },
    { label: t(msg`Next delivery`), value: f.date(part.nextDelivery as CalendarDate) },
    { label: t(msg`Bin`), value: part.bin },
    { label: t(msg`Plan`), value: t(PLAN_WORDS[part.plan]) },
  ]
}
