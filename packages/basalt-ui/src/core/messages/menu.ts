/** The standard items of a right-click menu, built by `standardActions`. */
export type MenuMessages = Record<
  | 'menu.open'
  | 'menu.openInNewTab'
  | 'menu.copyLink'
  | 'menu.copyValue'
  | 'menu.pin'
  | 'menu.unpin'
  | 'menu.hide'
  | 'menu.closeOthers',
  string
>

export const menu = {
  'menu.open': 'Open',
  'menu.openInNewTab': 'Open in new tab',
  'menu.copyLink': 'Copy link',
  'menu.copyValue': 'Copy value',
  'menu.pin': 'Pin',
  'menu.unpin': 'Unpin',
  'menu.hide': 'Hide',
  'menu.closeOthers': 'Close others',
} satisfies MenuMessages
