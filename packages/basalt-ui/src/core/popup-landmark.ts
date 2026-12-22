import { base } from './messages/base'
import { useMessages } from './messages/use-messages'

/**
 * The props that make a popup's portal node a named `region` landmark. The portal appends to
 * `document.body`, outside every landmark of the page, where axe's `region` rule reports its content.
 * A dialog popup needs none (the rule exempts it), and a submenu portals into its parent's node, so it
 * is inside the parent's landmark already. The name is generic: the popup's own name repeated here
 * would make a test's `getByLabel` match two elements.
 *
 * @example
 * <BaseMenu.Portal {...usePopupLandmark('base.popup.menu')}>
 */
export function usePopupLandmark(
  key: 'base.popup.menu' | 'base.popup.tooltip' | 'base.popup.list',
): {
  role: 'region'
  'aria-label': string
} {
  const t = useMessages(base)
  return { role: 'region', 'aria-label': t(key) }
}
