import { createContext } from 'react'
import type { Dispatch, SetStateAction } from 'react'

/**
 * A board hears which of its cards holds the inline title field: it keeps that card mounted in a
 * virtual column and does not let it be dragged (a drag would take the text selection).
 */
export const CardEditing = createContext<Dispatch<SetStateAction<string | null>> | null>(null)
