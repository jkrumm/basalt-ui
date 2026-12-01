/**
 * The standard items of a right-click menu, built from what the object offers so no part writes
 * them by hand: Open, Open in new tab, Copy link, Copy value, Pin or Unpin, Hide, Close others. A
 * field that is absent draws no item.
 */
import { actionEnabled } from './action'
import type { Action } from './action'
import { writeClipboard } from './clipboard'
import type { menu } from './messages/menu'
import type { common } from './messages/common'
import type { Translate } from './messages/use-messages'

export type MenuTarget = {
  /** Opens the object, as a click on it does. */
  open?: (() => void) | undefined
  /** The object's address; only an `http` or `https` one is offered. */
  url?: string | undefined
  /** The text of a cell or a figure, as the reader sees it. */
  value?: string | undefined
  pin?: { pinned: boolean; toggle: () => void } | undefined
  hide?: (() => void) | undefined
  closeOthers?: (() => void) | undefined
}

const WEB = /^https?:$/

const webUrl = (url: string | undefined): string | undefined => {
  if (url === undefined || url === '') return undefined
  try {
    const parsed = new URL(url, globalThis.location?.href)
    return WEB.test(parsed.protocol) ? parsed.href : undefined
  } catch {
    return undefined
  }
}

const copy = (text: string): void => void writeClipboard(text)

/** The items of one target, in the order every menu draws them. */
export function standardActions(
  target: MenuTarget,
  t: Translate<typeof menu & typeof common>,
): Action[] {
  const { open, value, pin, hide, closeOthers } = target
  const url = webUrl(target.url)
  const items: (Action | false)[] = [
    open !== undefined && { id: 'std:open', label: t('common.open'), run: open },
    url !== undefined && {
      id: 'std:new-tab',
      label: t('menu.openInNewTab'),
      run: () => void globalThis.open(url, '_blank', 'noopener,noreferrer'),
    },
    url !== undefined && { id: 'std:copy-link', label: t('common.copyLink'), run: () => copy(url) },
    value !== undefined &&
      value !== '' && { id: 'std:copy-value', label: t('menu.copyValue'), run: () => copy(value) },
    pin !== undefined && {
      id: 'std:pin',
      label: pin.pinned ? t('menu.unpin') : t('menu.pin'),
      run: pin.toggle,
    },
    hide !== undefined && { id: 'std:hide', label: t('common.hide'), run: hide },
    closeOthers !== undefined && {
      id: 'std:close-others',
      label: t('menu.closeOthers'),
      run: closeOthers,
    },
  ]
  return items.filter((item) => item !== false)
}

/**
 * What the object's own link or button offers: Open is a click on it (so a router link, a peek and
 * a handler all answer as they do to the reader), and a link also has its address, read from the
 * drawn anchor so a router target and a base path are already resolved.
 */
export function elementTarget(
  element: Element | null | undefined,
): Pick<MenuTarget, 'open' | 'url'> {
  if (!(element instanceof HTMLElement)) return {}
  if (element.matches(':disabled, [aria-disabled="true"]')) return {}
  const url =
    element instanceof HTMLAnchorElement && element.hasAttribute('href') ? element.href : undefined
  if (url === undefined && !(element instanceof HTMLButtonElement)) return {}
  return { open: () => element.click(), ...(url !== undefined && { url }) }
}

/** A record's actions as actions on no record, so one menu draws them beside the standard items. */
export function bindActions<R>(actions: readonly Action<R>[], record: R): Action[] {
  return actions.map((action): Action => {
    const { id, label, icon, chord, destructive } = action
    const base = {
      id,
      label,
      icon,
      chord,
      destructive,
      enabled: () => actionEnabled(action, record),
      loading: () => action.loading?.(record) === true,
    }
    const { href, run } = action
    return href === undefined ? { ...base, run: () => run(record) } : { ...base, href }
  })
}
