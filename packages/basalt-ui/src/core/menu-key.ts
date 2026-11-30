/** Shift+F10 and the context-menu key: what a keyboard has in place of a right click. */
export const isMenuKey = (e: { key: string; shiftKey: boolean }): boolean =>
  e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)
