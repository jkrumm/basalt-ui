/** The create flow's option lists and the slices of the supplier and part it reads. */
export const WAREHOUSES = ['main', 'line-2', 'quarantine'] as const

export type Supplier = {
  id: string
  name: string
  /** Days from order to delivery, quoted. */
  leadDays: number
}

export type Part = {
  id: string
  sku: string
  name: string
  supplierId: string
  /** Unit cost in EUR. */
  unitCost: number
}
