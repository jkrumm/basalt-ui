import { queryOptions } from '@tanstack/react-query'
import { PROSPECTS } from '../demo/reach-prospects'
import type { Owner, Prospect, Status } from '../demo/reach-prospects'

export const prospectsKey = ['reach', 'prospects'] as const

/** The stand-in server: the seeded companies, with the owner and status changes written so far. */
let server: readonly Prospect[] = PROSPECTS

export const prospectsApi = {
  list: async (): Promise<readonly Prospect[]> => server,
  assign: async ({ ids, owner }: { ids: readonly string[]; owner: Owner }): Promise<void> => {
    server = server.map((p) => (ids.includes(p.id) ? { ...p, owner } : p))
  },
  setStatus: async ({ ids, status }: { ids: readonly string[]; status: Status }): Promise<void> => {
    server = server.map((p) => (ids.includes(p.id) ? { ...p, status } : p))
  },
}

/** Every prospect: thirty rows, so the table pages and filters on the client. */
export const prospectsQuery = queryOptions({
  queryKey: prospectsKey,
  queryFn: prospectsApi.list,
})
