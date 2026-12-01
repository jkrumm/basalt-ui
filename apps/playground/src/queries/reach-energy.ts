import { queryOptions } from '@tanstack/react-query'
import { READING } from '../demo/reach-energy'
import type { EnergyReading } from '../demo/reach-energy'

/** The house's evening reading as the app reads it: a query, so each card shows its loading and error frames. */
export const energyQuery = queryOptions({
  queryKey: ['reach', 'energy'],
  queryFn: async (): Promise<EnergyReading> => READING,
})
