/**
 * What a popup layer tells the parts inside it. Each layer provides both afresh, so the nearest one
 * wins. Internal: no export.
 */
import { createContext } from 'react'

export type EscapeDetails = { reason: 'escape-key'; event?: Event | undefined }

/**
 * A list held open in the flow of a layer is a layer above it on UI SDK, so it takes the Escape and
 * has nothing to close. The layer around it (`Dialog`, `AlertDialog`, `Lightbox`, `Sheet`,
 * `Popover`) lends its own close here; `null` outside one.
 */
export const EscapeThroughContext = createContext<((details: EscapeDetails) => void) | null>(null)

/** Whether a title, description or close sits in an alert dialog, which takes its own parts. */
export const AlertContext = createContext(false)
