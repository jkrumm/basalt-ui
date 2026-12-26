/** The create flow's option lists, the order it writes and the slices of the supplier and part it reads. */
import type { CalendarDate } from 'basalt-ui'

export const WAREHOUSES = ['main', 'line-2', 'quarantine'] as const

export type Supplier = {
  id: string
  name: string
  /** Days from order to delivery, quoted. */
  leadDays: number
}

/** The order the reader confirmed: the form's values with every required one set. */
export type NewOrder = {
  supplierId: string
  reference: string
  part: string
  quantity: number
  warehouse: (typeof WAREHOUSES)[number]
  due: CalendarDate
}

export type Part = {
  id: string
  sku: string
  name: string
  supplierId: string
  /** Unit cost in EUR. */
  unitCost: number
}
