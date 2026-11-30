import { queryOptions } from '@tanstack/react-query'
import { NOTES, ORDERS, PARTS } from '../demo/ref-inventory'
import type { Note, Order, Part } from '../demo/ref-inventory'

/** The parts list as the app reads it: a query, so a page shows its loading, empty and error frames. */
export const partsQuery = queryOptions({
  queryKey: ['ref', 'parts'],
  queryFn: async (): Promise<readonly Part[]> => PARTS,
})

/** The notes list as the app reads it. */
export const notesQuery = queryOptions({
  queryKey: ['ref', 'notes'],
  queryFn: async (): Promise<readonly Note[]> => NOTES,
})

export type SupplierRecords = {
  orders: readonly Order[]
  parts: readonly Part[]
  notes: readonly Note[]
}

/** A supplier's related records: its orders, the parts it delivers and the notes about it. */
export const supplierRecordsQuery = (id: string) =>
  queryOptions({
    queryKey: ['ref', 'supplier', id, 'records'],
    queryFn: async (): Promise<SupplierRecords> => ({
      orders: ORDERS.filter((o) => o.supplierId === id),
      parts: PARTS.filter((p) => p.supplierId === id),
      notes: NOTES.filter((n) => n.supplierId === id),
    }),
  })
