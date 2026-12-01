import { queryOptions } from '@tanstack/react-query'
import { productsFor } from '../demo/reach-product-kpis'
import type { ProductPeriod, Range } from '../demo/reach-product-kpis'

/** The catalog's weekly figures over the chosen range and the same span before it; the range is in the key. */
export const productKpisQuery = (range: Range) =>
  queryOptions({
    queryKey: ['reach', 'product-kpis', range],
    queryFn: async (): Promise<readonly ProductPeriod[]> => productsFor(range),
  })
