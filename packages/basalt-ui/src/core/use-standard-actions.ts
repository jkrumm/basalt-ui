/** `standardActions` with the app's text: the one way a part gets the standard items. */
import type { Action } from './action'
import { common } from './messages/common'
import { menu as menuMessages } from './messages/menu'
import { useMessages } from './messages/use-messages'
import { standardActions } from './standard-actions'
import type { MenuTarget } from './standard-actions'

export function useStandardActions(): (target: MenuTarget) => Action[] {
  const t = useMessages(menuMessages, common)
  return (target) => standardActions(target, t)
}
