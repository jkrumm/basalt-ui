/**
 * The controls the framework's own panels draw in a sheet's header, before the sheet's typed
 * actions: `Peek`, `Dock`, `PageAside` and a table's record sheet step records, fold their
 * actions into a menu and switch the presentation there. Internal, so `SheetContent actions` stays
 * data. `SheetContent` reads it and clears it for everything inside the sheet.
 */
import { createContext } from 'react'
import type { ReactNode } from 'react'

export const SheetToolsContext = createContext<ReactNode>(null)
