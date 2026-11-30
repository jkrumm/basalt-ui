import { queryOptions } from '@tanstack/react-query'

/** The query key a fixture lives under, for a page that writes to it (`setQueryData`). */
export const fixtureKey = (key: readonly unknown[]): unknown[] => ['fixture', ...key]

/** A fixture as a query: it is the initial data and never goes stale. */
export const fixtureQuery = <T>(key: readonly unknown[], data: T) =>
  queryOptions({
    queryKey: fixtureKey(key),
    queryFn: async (): Promise<T> => data,
    initialData: data,
    staleTime: Number.POSITIVE_INFINITY,
  })
