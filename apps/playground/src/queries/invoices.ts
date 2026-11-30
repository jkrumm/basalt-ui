/**
 * State cycle 4's invoice queries, each with its freshness class: the list and the invoice are
 * pushed, the receivables figure is a ticker. The client and the push binding are in
 * `../cycle/state-4/invoices-live.ts`.
 */
import { queryOptions } from '@tanstack/react-query'
import { liveQuery } from 'basalt-ui/data'
import { invoicesApi } from '../cycle/state-4/invoices-api'
import type { InvoiceQuery } from '../cycle/state-4/invoices-api'

/** The list: pushed, so a frame refetches it; polled every 15 s while the stream is down. */
export const invoicesQuery = (query: InvoiceQuery) =>
  liveQuery(
    queryOptions({ queryKey: ['invoices', 'list', query], queryFn: () => invoicesApi.list(query) }),
    { class: 'pushed', fallback: 15_000, safety: 120_000 },
  )

export const invoiceQuery = (id: string) =>
  liveQuery(
    queryOptions({ queryKey: ['invoices', 'one', id], queryFn: () => invoicesApi.get(id) }),
    { class: 'pushed', fallback: 15_000, safety: 120_000 },
  )

/** The receivables figure: nothing pushes it, so it ticks every 5 s. */
const RECEIVABLES_MS = 5_000
export const receivablesQuery = () =>
  liveQuery(
    queryOptions({ queryKey: ['invoices', 'receivables'], queryFn: () => invoicesApi.stats() }),
    { class: 'ticker', every: RECEIVABLES_MS },
  )
