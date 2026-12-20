/**
 * The controls the framework's own panels draw in a sheet's header, before the sheet's typed
 * actions: `Peek`, `Dock`, `PageAside` and a table's record sheet step records, fold their
 * actions into a menu and switch the presentation there. Internal, so `SheetContent actions` stays
 * data. `SheetContent` reads it and clears it for everything inside the sheet.
 */
import { createContext } from 'react'
import type { ReactNode } from 'react'

export const SheetToolsContext = createContext<ReactNode>(null)

/**
 * True inside a list sheet that portals its list into its own panel. A sheet opened from there (a
 * submenu's) would inherit that portal and sit against the translated panel, not the window, so it
 * portals to `body`.
 */
export const ListHostContext = createContext(false)
