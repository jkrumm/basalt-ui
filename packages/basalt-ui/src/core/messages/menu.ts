/** The standard items of a right-click menu, built by `standardActions`. */
export type MenuMessages = Record<
  | 'menu.openInNewTab'
  | 'menu.copyValue'
  | 'menu.pin'
  | 'menu.unpin'
  | 'menu.closeOthers'
  | 'menu.removed',
  string
>

export const menu = {
  'menu.openInNewTab': 'Open in new tab',
  'menu.copyValue': 'Copy value',
  'menu.pin': 'Pin',
  'menu.unpin': 'Unpin',
  'menu.closeOthers': 'Close others',
  'menu.removed': 'Removed',
} satisfies MenuMessages
