import { createContext } from 'react'

/** Closes the menu a row stands in, submenus and all: for a row that is no menu item of UI SDK's. */
export const MenuCloseContext = createContext<() => void>(() => {})
