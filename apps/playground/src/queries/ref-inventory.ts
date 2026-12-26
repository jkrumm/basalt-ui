import { queryOptions } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import type { NewOrder } from '../../../../packages/basalt-ui/blocks/create-flow/model'
import { NOTES, ORDERS, PARTS, TODAY } from '../demo/ref-inventory'
import type { Note, Order, Part } from '../demo/ref-inventory'

/** The orders placed in this session, after the fixed ones. */
const placed: Order[] = []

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
      orders: [...ORDERS, ...placed].filter((o) => o.supplierId === id),
      parts: PARTS.filter((p) => p.supplierId === id),
      notes: NOTES.filter((n) => n.supplierId === id),
    }),
  })

/** Places an order as a draft of the reference day, numbered after the highest so far. */
export async function placeOrder(queryClient: QueryClient, order: NewOrder): Promise<Order> {
  const part = PARTS.find((p) => p.id === order.part)
  if (part === undefined) throw new Error(`Unknown part ${order.part}`)
  const next = Math.max(...[...ORDERS, ...placed].map((o) => Number(o.id.slice(3)))) + 1
  const record: Order = {
    id: `po-${next}`,
    number: `PO-2026-${String(next).padStart(4, '0')}`,
    supplierId: order.supplierId,
    state: 'draft',
    buyer: ORDERS[0]!.buyer,
    ordered: new Date(TODAY).toISOString().slice(0, 10),
    due: order.due,
    lines: 1,
    total: part.unitCost * order.quantity,
  }
  placed.push(record)
  await queryClient.invalidateQueries({
    queryKey: supplierRecordsQuery(order.supplierId).queryKey,
  })
  return record
}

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
