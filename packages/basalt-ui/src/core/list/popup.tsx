/**
 * The popup every combobox-shaped list opens in (`Combobox`, `Autocomplete`, the palette's list):
 * portalled, anchored to the whole field box and with Base UI's hidden close buttons named.
 */
import { createContext, useCallback, useContext } from 'react'
import type { ReactElement, ReactNode, Ref } from 'react'
import { Autocomplete as BaseAutocomplete } from '../../ui/base-autocomplete'
import { Combobox as BaseCombobox } from '../../ui/base-combobox'
import { ControlScopeProvider } from '../control-scope'
import { usePopupLandmark } from '../popup-landmark'
import { POPUP_POSITIONER, POPUP_POSITIONER_CLASS } from '../popup-position'
import { select } from '../messages/select'
import { useMessages } from '../messages/use-messages'
import { common } from '../messages/common'

/** The popup anchors to the whole field box (input or chips), and its width follows it. */
export const AnchorContext = createContext<Ref<HTMLDivElement> | undefined>(undefined)

/**
 * Base UI hardcodes `aria-label="Dismiss"` on the two hidden buttons that close an open combobox
 * and offers no prop for it (spike Q4). The wrapper rewrites the attribute on the nodes it owns,
 * now and on every mount, before paint. Drop this when Base UI ships a localisation prop.
 */
function relabel(root: Element, text: string): void {
  if (text === 'Dismiss') return
  for (const node of root.querySelectorAll('[aria-label="Dismiss"]')) {
    node.setAttribute('aria-label', text)
  }
}

export function useDismissRef(): (node: HTMLElement | null) => (() => void) | undefined {
  const text = useMessages(select, common)('common.dismiss')
  return useCallback(
    (node) => {
      if (node === null) return undefined
      relabel(node, text)
      const observer = new MutationObserver(() => relabel(node, text))
      observer.observe(node, { childList: true, subtree: true })
      return () => observer.disconnect()
    },
    [text],
  )
}

/**
 * While a list whose input sits outside the popup is open, Base UI sets `aria-hidden` on the rest of
 * the page and leaves it focusable (axe `aria-hidden-focus`, mui/base-ui#6071). The APG combobox is
 * not modal, so those marks are taken back. Drop this when Base UI stops setting them.
 */
function exposePage(positioner: HTMLElement): () => void {
  // `modal` renders a backdrop before the positioner: that list hides the page on purpose.
  if (positioner.previousElementSibling?.getAttribute('role') === 'presentation') return () => {}
  const page = positioner.ownerDocument
  const observer = new MutationObserver((records) => {
    // A dialog opened over the list hides the list too: its marks stay.
    if (positioner.closest('[aria-hidden="true"]') !== null) return
    // Not `activeElement`: a pointer opens the list on `mousedown`, before the input has focus.
    const input = page.querySelector('[role="combobox"][aria-expanded="true"]')
    for (const { target, oldValue } of records) {
      const node = target as Element
      // Base UI marks the siblings of the popup's and the input's ancestors, nothing else.
      const beside = node.parentElement
      if (oldValue !== null || beside === null) continue
      if (beside.contains(positioner) || beside.contains(input)) {
        node.removeAttribute('aria-hidden')
      }
    }
  })
  observer.observe(page.body, {
    subtree: true,
    attributeFilter: ['aria-hidden'],
    attributeOldValue: true,
  })
  return () => observer.disconnect()
}

/**
 * The portalled, anchored popup every combobox-shaped list opens in. It anchors to the whole field
 * box (input or chips) and relabels Base UI's hidden close buttons.
 */
export function PopupFrame({
  kind,
  slot,
  className,
  container,
  popupProps,
  children,
}: {
  kind: 'combobox' | 'autocomplete'
  slot: string
  className: string
  container: BaseCombobox.Portal.Props['container'] | undefined
  popupProps?: Omit<BaseCombobox.Popup.Props, 'className' | 'children'>
  children: ReactNode
}): ReactElement {
  const anchor = useContext(AnchorContext)
  const dismiss = useDismissRef()
  const positioner = useCallback(
    (node: HTMLElement | null) => {
      if (node === null) return undefined
      const stopRelabel = dismiss(node)
      const stopExpose = exposePage(node)
      return () => {
        stopRelabel?.()
        stopExpose()
      }
    },
    [dismiss],
  )
  const landmark = usePopupLandmark('base.popup.list')
  const Base = kind === 'combobox' ? BaseCombobox : BaseAutocomplete
  return (
    <ControlScopeProvider value={null}>
      <Base.Portal {...landmark} {...(container !== undefined && { container })}>
        <Base.Positioner
          {...POPUP_POSITIONER}
          sideOffset={4}
          className={POPUP_POSITIONER_CLASS}
          ref={positioner}
          {...(anchor !== undefined && { anchor: anchor as never })}
        >
          <Base.Popup {...popupProps} data-slot={slot} className={className}>
            {children}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </ControlScopeProvider>
  )
}
