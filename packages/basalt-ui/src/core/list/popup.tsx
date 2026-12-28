/**
 * The popup every combobox-shaped list opens in (`Combobox`, `Autocomplete`, the palette's list):
 * UI SDK's content in the browser's top layer, anchored to the whole field box, or drawn in the flow
 * of a sheet or a dialog that is already the layer.
 */
import type {
  ComponentProps,
  Context,
  KeyboardEvent,
  ReactElement,
  ReactNode,
  Ref,
  RefObject,
} from 'react'
import { createContext, use, useState } from 'react'
import { AutocompleteContent } from '../../ui/base-autocomplete'
import type { createAutocompleteController } from '../../ui/base-autocomplete'
import { Combobox, ComboboxContent, createComboboxController } from '../../ui/base-combobox'
import type { ComboboxProps } from '../../ui/base-combobox'
import { cn } from '../cn'
import { ControlScopeProvider } from '../control-scope'
import { POPUP_POSITIONER } from '../popup-position'

/** UI SDK leaves the browser's popover box on the content: margin and ink come off it. */
const TOP_LAYER = 'z-overlay m-0 text-foreground'

/**
 * A list kept in the flow of the layer around it (a sheet, the palette's dialog) stays out of the
 * top layer by never being shown as a popover; the caller's `static!` drops the position UI SDK
 * writes. The author `flex` outranks the closed-popover rule that would hide it.
 */
function staysInFlow(element: HTMLElement | null): void {
  if (element !== null) element.showPopover = () => {}
}

/** `render` of a content drawn in flow: the same element, marked before UI SDK binds to it. */
export function inFlow({ ref, ...props }: ComponentProps<'div'>): ReactElement {
  return (
    <div
      {...props}
      ref={(element) => {
        staysInFlow(element)
        if (typeof ref === 'function') return ref(element)
        if (ref) ref.current = element
        return undefined
      }}
    />
  )
}

// Both contexts are annotated: an inferred type spells out UI SDK's core in the published declarations.
type ListControl = Pick<ReturnType<typeof createComboboxController>, 'setOpen'>
type SuggestControl = ReturnType<typeof createAutocompleteController>

/** The controller of the list a part stands in, so an Escape can close it from the part. */
export const ListController: Context<ListControl | undefined> = createContext<
  ListControl | undefined
>(undefined)

/**
 * Escape on an open list closes it and goes no further. UI SDK closes from a `document` listener,
 * and a dialog or sheet around the list listens there too and would close on the same key: the
 * event stops at the part, which closes the list itself. Call it only while the list is open.
 */
export function useCloseOnEscape(): (event: KeyboardEvent) => void {
  const controller = use(ListController)
  return (event) => {
    if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
    controller?.setOpen(false, { reason: 'escape-key', event: event.nativeEvent })
    event.preventDefault()
    event.stopPropagation()
  }
}

/** UI SDK's `Combobox` with a controller for the parts inside it. */
export function ListCombobox({
  button,
  ...props
}: {
  /**
   * The button that opens a list with its search field inside. The field goes when the list closes
   * and UI SDK returns no focus, so the button takes it, unless the person moved it elsewhere.
   */
  button?: (() => HTMLElement | null) | undefined
  children?: ReactNode
  // the engine hands over values it keeps as `unknown`, which UI SDK's value type does not take
  [prop: string]: unknown
}): ReactElement {
  const [controller] = useState(createComboboxController)
  const given = props as ComboboxProps
  const returning = button !== undefined && {
    onOpenChangeComplete: (open: boolean): void => {
      given.onOpenChangeComplete?.(open)
      const to = open ? null : button()
      if (to === null) return
      const { activeElement: at, body } = to.ownerDocument
      // the closed list's field can still hold the focus until the page paints
      if (at === null || at === body || at.closest('[data-slot="combobox-content"]') !== null) {
        to.focus({ preventScroll: true })
      }
    },
  }
  return (
    <ListController value={controller}>
      <Combobox {...given} {...returning} controller={controller} />
    </ListController>
  )
}

type FrameProps = Omit<ComponentProps<typeof ComboboxContent>, 'className' | 'children' | 'anchor'>

/** The anchored popup of a combobox-shaped list; it follows the field box, input or chips. */
export function PopupFrame({
  kind,
  anchor,
  className,
  children,
  onKeyDown,
  ...props
}: FrameProps & {
  kind: 'combobox' | 'autocomplete'
  anchor: RefObject<HTMLElement | null> | undefined
  className: string
  children: ReactNode
}): ReactElement {
  const closeOnEscape = useCloseOnEscape()
  const Content = (
    kind === 'combobox' ? ComboboxContent : AutocompleteContent
  ) as typeof ComboboxContent
  return (
    <ControlScopeProvider value={null}>
      <Content
        {...(anchor !== undefined && {
          anchor: {
            // read on every check, so a box that grows with its chips carries the popup along
            getBoundingClientRect: () => anchor.current?.getBoundingClientRect() ?? new DOMRect(),
          },
        })}
        collisionPadding={POPUP_POSITIONER.collisionPadding}
        sideOffset={4}
        {...props}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          closeOnEscape(event)
        }}
        className={cn(TOP_LAYER, className)}
      >
        {children}
      </Content>
    </ControlScopeProvider>
  )
}

/**
 * Enter presses the highlighted row, so the row's `onClick` runs from the keyboard. UI SDK's
 * Autocomplete only fills the field. A link row is left to UI SDK, which clicks it itself.
 */
export function pressHighlighted(event: KeyboardEvent<HTMLElement>): void {
  if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229) return
  const input = event.target as HTMLElement
  const id = input.getAttribute('aria-activedescendant')
  if (input.getAttribute('aria-expanded') !== 'true' || id === null) return
  const row = input.ownerDocument.getElementById(id)
  if (row === null || row.matches('a[href]')) return
  event.preventDefault()
  row.click()
}

/** Lets basalt drive the highlight of an `Autocomplete` it renders, with no public prop for it. */
export const SuggestController: Context<SuggestControl | undefined> = createContext<
  SuggestControl | undefined
>(undefined)

/** The field's ref and a caller's on one element. */
export function mergeRefs<T>(...refs: (Ref<T> | undefined)[]): (node: T | null) => void {
  return (node) => {
    for (const ref of refs) {
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    }
  }
}
