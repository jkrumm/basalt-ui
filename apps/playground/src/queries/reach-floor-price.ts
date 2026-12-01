import { queryOptions } from '@tanstack/react-query'
import { floorDays } from '../demo/reach-floor-price'
import type { FloorDay, Window } from '../demo/reach-floor-price'

/** The floor and top bid per day over the window the card asks for, as a server would cut them. */
export const floorPriceQuery = (window: Window) =>
  queryOptions({
    queryKey: ['reach', 'floor-price', window],
    queryFn: async (): Promise<readonly FloorDay[]> => floorDays(window),
  })
