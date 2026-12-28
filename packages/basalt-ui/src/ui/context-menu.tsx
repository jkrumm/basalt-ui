import { renderElement } from '@ui-sdk/react/primitive'
import type { RenderProp } from '@ui-sdk/react/primitive'
import { createContext, use, useMemo, useState } from 'react'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { useContextTrigger } from '../core/context-trigger'
import { popupHostFor, stopAtPopup } from '../core/popup-events'
import type { ContextHit, ContextPoint } from '../core/context-trigger'
import { Menu, MenuContent } from './menu'
import type { MenuContentProps } from './menu'
import { OverlayProvider } from './overlay-presenter'

/**
 * Each part's `data-name` to the `data-slot` its element carries: the content's is UI SDK's. Read
 * by the generator for `SLOTS` and `UI_SDK_PARTS`.
 */
export const contextMenuParts = {
  'context-menu-trigger': 'context-menu-trigger',
  'context-menu-content': 'menu-content',
} as const

type ContextMenuState = {
  open: boolean
  /** Where the last open happened; `null` until the first, which is also when the popup mounts. */
  at: ContextPoint | null
  disabled: boolean
  /** Where the popup renders when its place in the tree cannot hold one (a table row's). */
  container: Element | null
  openAt(at: ContextPoint, host: Element): void
  setOpen(open: boolean): void
}

const ContextMenuContext = createContext<ContextMenuState | null>(null)

function useContextMenuState(part: string): ContextMenuState {
  const state = use(ContextMenuContext)
  if (state === null) throw new Error(`${part} must sit inside a ContextMenu`)
  return state
}

export type ContextMenuProps = {
  children?: ReactNode
  /** Starts open at the top-left corner, for a docs frame or a test; a user opens it at a point. */
  defaultOpen?: boolean | undefined
  /** Opt out: right click, long press and Shift+F10 fall through to the browser. */
  disabled?: boolean | undefined
  /** Called when the menu opens or closes. */
  onOpenChange?: ((open: boolean) => void) | undefined
}

export type ContextMenuTriggerProps = Omit<ComponentProps<'div'>, 'className'> & {
  /** The element to draw in place of the `div`, or a function of the trigger's props. */
  render?: RenderProp | undefined
  /** Layout only (`w-full`, `mt-2`). */
  className?: string | undefined
  /**
   * Called as the menu opens with what was hit (the element under the pointer or the finger, or the
   * focused one) and the trigger's own element: build the items that depend on it.
   */
  onMenuHit?: ((hit: ContextHit) => void) | undefined
}

export type ContextMenuContentProps = Omit<MenuContentProps, 'anchor' | 'container'>

/**
 * The same list of actions as a part's "..." button, opened where the pointer is. Right click,
 * a long press on touch, and Shift+F10 or the context-menu key on the focused part open it; a
 * modifier right click (Shift), and a right click inside a text field, in prose or code within the
 * trigger, or on selected text keep the browser's menu.
 * While it is open the trigger carries `data-open`, which a part styles as selected. The
 * popup mounts on the first open, so a closed one costs a state hook and a few handlers.
 *
 * Compose the items from `MenuItem`, `MenuGroup` and `MenuSeparator` in `basalt-ui/ui/menu`, built
 * from the same data as the "..." menu so there is one list, never two.
 *
 * @useWhen a row, card or item already has a "..." menu and a right click should open the same actions
 * @neverWhen the part has no menu of its own (the browser's menu stays), or the list picks a form value (use `Select`)
 * @instead Menu, Select
 *
 * @example
 * <ContextMenu>
 *   <ContextMenuTrigger render={<li />}>Invoice 1042</ContextMenuTrigger>
 *   <ContextMenuContent>
 *     <MenuItem onClick={rename}>Rename</MenuItem>
 *   </ContextMenuContent>
 * </ContextMenu>
 */
export function ContextMenu({
  children,
  defaultOpen = false,
  disabled = false,
  onOpenChange,
}: ContextMenuProps): ReactElement {
  const [open, setOpen] = useState(defaultOpen)
  const [at, setAt] = useState<ContextPoint | null>(defaultOpen ? { x: 0, y: 0 } : null)
  const [container, setContainer] = useState<Element | null>(null)
  const state = useMemo<ContextMenuState>(
    () => ({
      open,
      at,
      disabled,
      container,
      openAt: (point, host) => {
        setContainer(popupHostFor(host))
        setAt(point)
        setOpen(true)
        onOpenChange?.(true)
      },
      setOpen: (next) => {
        setOpen(next)
        onOpenChange?.(next)
      },
    }),
    [open, at, disabled, container, onOpenChange],
  )
  return <ContextMenuContext value={state}>{children}</ContextMenuContext>
}

/**
 * The element a right click, a long press or Shift+F10 opens the menu from. It renders a `div`;
 * `render` swaps the element (a table row, a card) and keeps its own props and handlers.
 *
 * @example
 * <ContextMenuTrigger render={<tr />}>...</ContextMenuTrigger>
 */
export function ContextMenuTrigger({
  render,
  className,
  onMenuHit,
  ...props
}: ContextMenuTriggerProps): ReactElement {
  const state = useContextMenuState('ContextMenuTrigger')
  const trigger = useContextTrigger({
    onOpen: (at, hit) => {
      onMenuHit?.(hit)
      state.openAt(at, hit.host)
    },
    disabled: state.disabled,
  })
  return renderElement(
    'div',
    {
      ...trigger,
      ...props,
      'data-slot': 'context-menu-trigger',
      'data-name': 'context-menu-trigger',
      'data-open': state.open ? '' : undefined,
      className: cn(className),
    },
    render,
  )
}

/**
 * The popup, opened at the point of the last right click or long press (or beside the focused part
 * for a keyboard open) and kept on screen by flipping. It mounts on the first open.
 *
 * @example
 * <ContextMenuContent><MenuItem onClick={remove}>Delete</MenuItem></ContextMenuContent>
 */
export function ContextMenuContent({
  side = 'bottom',
  align = 'start',
  sideOffset = 2,
  alignOffset = 2,
  className,
  children,
  onClick,
  onKeyDown,
  ...props
}: ContextMenuContentProps): ReactElement | null {
  const state = useContextMenuState('ContextMenuContent')
  if (state.at === null) return null
  return (
    // a context menu is a popover everywhere, also inside a sheet
    <OverlayProvider value={null}>
      <Menu open={state.open} onOpenChange={state.setOpen} present="popup">
        {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the handlers stop the popup's events at its edge; UI SDK gives the element its menu role */}
        <MenuContent
          data-name="context-menu-content"
          {...props}
          anchor={state.at}
          side={side}
          align={align}
          sideOffset={sideOffset}
          alignOffset={alignOffset}
          {...(state.container !== null && { container: state.container })}
          // React bubbles the popup's events to the trigger's tree: a click or a key in it must
          // not reach the row or card it opens from.
          onClick={(event) => {
            onClick?.(event)
            stopAtPopup(event)
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event)
            event.stopPropagation()
          }}
          {...(className !== undefined && { className })}
        >
          {children}
        </MenuContent>
      </Menu>
    </OverlayProvider>
  )
}
