import { queryOptions } from '@tanstack/react-query'

type Run = { id: string; name: string }

const runsApi = {
  list: (): Promise<Run[]> => Promise.resolve([{ id: 'a', name: 'Nightly' }]),
}

export const runsQuery = queryOptions({ queryKey: ['runs'], queryFn: () => runsApi.list() })
