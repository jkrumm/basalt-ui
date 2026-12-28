import {
  Menu as SdkMenu,
  MenuCheckboxItem as SdkMenuCheckboxItem,
  MenuContent as SdkMenuContent,
  MenuGroup as SdkMenuGroup,
  MenuGroupLabel as SdkMenuGroupLabel,
  MenuItem as SdkMenuItem,
  MenuItemIndicator as SdkMenuItemIndicator,
  MenuRadioGroup as SdkMenuRadioGroup,
  MenuRadioItem as SdkMenuRadioItem,
  MenuSeparator as SdkMenuSeparator,
  MenuSub as SdkMenuSub,
  MenuSubContent as SdkMenuSubContent,
  MenuSubTrigger as SdkMenuSubTrigger,
  MenuTrigger as SdkMenuTrigger,
  createMenuController,
} from '@ui-sdk/react/menu'
import { cva } from 'class-variance-authority'
import { useId, useState, createContext, use, useRef } from 'react'
import type { ComponentProps, MouseEvent, ReactElement, ReactNode, RefObject } from 'react'
import { cn } from '../core/cn'
import { MenuCloseContext } from '../core/menu-close'
import { ControlScopeProvider } from '../core/control-scope'
import { inFlow } from '../core/in-flow'
import { ListSheet } from './list-sheet'
import { OverlayProvider, SHEET_LIST_CLASS, useOverlay, useOverlayRoot } from './overlay-presenter'
import type { OverlayPresent } from './overlay-presenter'
import { inheritPopupSizes } from './popup-size-vars'

// Before the first UI SDK popup of the page registers them.
inheritPopupSizes()

/**
 * The `MenuContent` cva table: the popup of a list of actions, at least 10 rem wide and never taller
 * than the room the browser leaves (`--available-height`), so a long menu scrolls inside it. It
 * grows from the trigger.
 *
 * @example
 * menuContentVariants() // class string for a hand-built popup
 */
export const menuContentVariants = cva(
  'max-h-(--available-height) max-w-(--available-width) min-w-40 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-ctrl border border-border bg-popover p-1 text-sm shadow-overlay outline-none transition-[opacity,scale] duration-fast ease-enter data-ending-style:ease-exit data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-reduce:transition-none',
)

/**
 * The `MenuItem` cva table: one row, shared by the plain, checkbox, radio and submenu items. The
 * highlighted row (keyboard or pointer) is filled; a coarse pointer lifts it to the 44 px floor.
 * `destructive` draws a delete or an irreversible action in the destructive ink (the `danger` Button tone).
 *
 * @example
 * menuItemVariants({ destructive: true })
 */
export const menuItemVariants = cva(
  'relative flex w-full items-center justify-start gap-2 rounded-chip px-2 py-1.5 text-sm outline-none select-none data-highlighted:bg-accent active:bg-accent data-open:bg-accent data-disabled:pointer-events-none data-disabled:opacity-50 pointer-coarse:min-h-11',
  {
    variants: {
      destructive: { true: 'text-bad data-highlighted:bg-bad-tint' },
    },
  },
)

/**
 * Each part's `data-name` to the `data-slot` UI SDK gives its element. Read by the generator for
 * `SLOTS` and `UI_SDK_PARTS`.
 */
export const menuParts = {
  'menu-trigger': 'menu-trigger',
  'menu-content': 'menu-content',
  'menu-item': 'menu-item',
  'menu-group': 'menu-group',
  'menu-checkbox-item': 'menu-checkbox-item',
  'menu-radio-group': 'menu-radio-group',
  'menu-radio-item': 'menu-radio-item',
  'menu-sub': 'menu-trigger',
  'menu-separator': 'menu-separator',
} as const

type Layout<P> = Omit<P, 'className'> & {
  /** Layout only (`w-full`, `mt-2`). Display, height and stacking belong to the part. */
  className?: string
}

type SdkContentProps = ComponentProps<typeof SdkMenuContent>
type SdkAnchor = NonNullable<SdkContentProps['anchor']>
type SdkFinalFocus = NonNullable<SdkContentProps['finalFocus']>

/** Where the popup sits against its anchor. Collisions flip and shift it; it never leaves the screen. */
export type MenuPlacement = Pick<
  SdkContentProps,
  'side' | 'align' | 'sideOffset' | 'alignOffset'
> & {
  /** An element, a selector, a point, a virtual rect, or a ref to an element. */
  anchor?: SdkAnchor | RefObject<Element | null> | null | undefined
}

/**
 * The root's props are picked, not inherited: a root option reaches both presentations (`container`
 * would portal the list out of a phone's sheet), so a new one is added here on purpose.
 */
export type MenuProps = Pick<
  ComponentProps<typeof SdkMenu>,
  | 'children'
  | 'open'
  | 'defaultOpen'
  | 'onOpenChange'
  | 'onOpenChangeComplete'
  | 'onCheckedChange'
  | 'onValueChange'
  | 'controller'
  | 'modal'
> & {
  /**
   * How the list opens: `auto` is an action sheet from the bottom on a phone (compact width,
   * coarse pointer) and the anchored popup elsewhere; `popup` and `sheet` force one.
   */
  present?: OverlayPresent
  /** Whether the arrow keys wrap from the last item to the first. Default true. */
  loopFocus?: boolean | undefined
}
export type MenuTriggerProps = Layout<ComponentProps<typeof SdkMenuTrigger>>
export type MenuContentProps = Layout<
  Omit<
    SdkContentProps,
    'anchor' | 'finalFocus' | 'side' | 'align' | 'sideOffset' | 'alignOffset' | 'ref'
  >
> &
  MenuPlacement & {
    /**
     * Where focus goes when it closes: a ref, an element, a selector, a function, or `false` to
     * leave it. The default is the trigger, or the element that held focus before.
     */
    finalFocus?: SdkFinalFocus | RefObject<HTMLElement | null> | boolean | undefined
  }
export type MenuItemProps = Layout<
  Omit<ComponentProps<typeof SdkMenuItem>, 'closeOnSelect' | 'disabled' | 'destructive'>
> & {
  disabled?: boolean | undefined
  /** Deletes or cannot be undone: drawn in the destructive ink. */
  destructive?: boolean | undefined
  /** Whether running the item closes the menu. Default true. */
  closeOnClick?: boolean | undefined
}
export type MenuGroupProps = Layout<Omit<ComponentProps<typeof SdkMenuGroup>, 'children'>> & {
  children?: ReactNode
  /** The group heading; it names the group for assistive tech. */
  label: ReactNode
}
type CloseOnClick = {
  /** Whether choosing the item closes the menu. */
  closeOnClick?: boolean | undefined
}
export type MenuCheckboxItemProps = Layout<
  Omit<
    ComponentProps<typeof SdkMenuCheckboxItem>,
    'value' | 'closeOnSelect' | 'children' | 'disabled'
  >
> &
  CloseOnClick & {
    children?: ReactNode
    disabled?: boolean | undefined
    /** Names the item in the menu's `onCheckedChange`. Default a generated id. */
    value?: string | undefined
  }
export type MenuRadioGroupProps = Layout<ComponentProps<typeof SdkMenuRadioGroup>> & {
  /** Disables every item of the group. */
  disabled?: boolean | undefined
}
export type MenuRadioItemProps = Layout<
  Omit<ComponentProps<typeof SdkMenuRadioItem>, 'closeOnSelect' | 'children' | 'disabled'>
> &
  CloseOnClick & { children?: ReactNode; disabled?: boolean | undefined }
export type MenuSubProps = Layout<
  Omit<ComponentProps<typeof SdkMenuSubTrigger>, 'children' | 'disabled'>
> &
  Pick<MenuPlacement, 'sideOffset' | 'alignOffset'> & {
    /** The row that opens the submenu. Also the typeahead text, so keep it short. */
    label: string
    /** A glyph drawn after the label, where an item's icon sits. */
    icon?: ReactNode
    disabled?: boolean | undefined
    /** The submenu's items. */
    children: ReactNode
  }
export type MenuSeparatorProps = Layout<ComponentProps<typeof SdkMenuSeparator>>

const RadioDisabledContext = createContext(false)

/** The width a submenu needs beside its row: the widest one the package draws, and its padding. */
const ROOM_BESIDE = 240

/**
 * A menu draws where its trigger stands (a table head, a cell), in the browser's top layer: the
 * text styles of that place stop at its edge, and the browser's popover box comes off it.
 */
const TOP_LAYER =
  'z-overlay m-0 text-start font-normal tracking-normal whitespace-normal normal-case text-foreground'

/**
 * A menu with an `anchor` has no trigger to hand focus to its list, and UI SDK focuses the popup
 * itself for a pointer open. Move focus onto the first enabled row once the popup is on screen, the
 * way a keyboard open does.
 */
function focusFirstItem(popup: HTMLElement | null): void {
  if (popup === null) return
  requestAnimationFrame(() => {
    popup.querySelector<HTMLElement>('[role^="menuitem"]:not([data-disabled])')?.focus()
  })
}

/** A ref as an anchor is a rect read on every check; anything else UI SDK takes as it is. */
function anchorFrom(anchor: NonNullable<MenuPlacement['anchor']>): SdkAnchor {
  if (typeof anchor !== 'object' || !('current' in anchor)) return anchor
  return { getBoundingClientRect: () => anchor.current?.getBoundingClientRect() ?? new DOMRect() }
}

function finalFocusFrom(
  finalFocus: NonNullable<MenuContentProps['finalFocus']>,
): SdkFinalFocus | undefined {
  if (finalFocus === false) return 'none'
  if (finalFocus === true) return undefined
  if (typeof finalFocus !== 'object' || !('current' in finalFocus)) return finalFocus
  return () => finalFocus.current
}

/**
 * UI SDK closes a menu from its own content, and a dialog or sheet around it listens on the
 * document for the same key: Escape stops here.
 */
function stopEscape(event: { key: string; stopPropagation(): void }): void {
  if (event.key === 'Escape') event.stopPropagation()
}

function Glyph({ d, className }: { d: string; className?: string }): ReactElement {
  return (
    <svg viewBox="0 0 16 16" className={cn('size-icon', className)} fill="none" aria-hidden="true">
      <path
        d={d}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * A list of actions on UI SDK: Enter, Space or a click opens it, arrows and typeahead move,
 * Enter or a click runs an item, Escape closes it and gives focus back, and it opens in the top layer
 * above the page. Open state stays with the caller (`open`/`onOpenChange`) or the trigger. Works
 * with no provider.
 *
 * A pointer-anchored menu (a right click, a registry command) needs no trigger: control `open` and
 * pass `MenuContent anchor` an element or a virtual `{ getBoundingClientRect }`.
 *
 * Which job, which part: a list of actions, `Menu`; one value of a few, `Select`; any other panel,
 * `Popover`; a one-line hint, `Tooltip`; a modal decision, `Dialog`.
 *
 * @useWhen a trigger or a point on the page opens a list of actions, toggles or one-of-many choices
 * @neverWhen the list picks a form value (use `Select`) or holds arbitrary content (use `Popover`)
 * @instead Select, ContextMenu, CommandPalette
 *
 * @example
 * <Menu>
 *   <MenuTrigger render={<Button />}>Actions</MenuTrigger>
 *   <MenuContent>
 *     <MenuItem onClick={rename}>Rename</MenuItem>
 *     <MenuSeparator />
 *     <MenuItem onClick={remove}>Delete</MenuItem>
 *   </MenuContent>
 * </Menu>
 */
export function Menu({
  present,
  open,
  defaultOpen,
  onOpenChange,
  loopFocus,
  controller,
  ...props
}: MenuProps): ReactElement {
  const [own] = useState(() => createMenuController())
  const shared = controller ?? own
  const presenter = useOverlayRoot<Parameters<NonNullable<MenuProps['onOpenChange']>>[1]>({
    present,
    open,
    defaultOpen,
    onOpenChange,
  })
  return (
    <OverlayProvider value={presenter.overlay}>
      <MenuCloseContext value={() => void shared.close()}>
        <SdkMenu
          {...props}
          controller={shared}
          {...(loopFocus !== undefined && { loop: loopFocus })}
          {...presenter.root}
        />
      </MenuCloseContext>
    </OverlayProvider>
  )
}

/**
 * The element that opens a `Menu`. It carries no look of its own: pass `render={<Button />}`.
 *
 * @example
 * <MenuTrigger render={<Button />}>Actions</MenuTrigger>
 */
export function MenuTrigger({ className, ...props }: MenuTriggerProps): ReactElement {
  return (
    <SdkMenuTrigger {...props} data-name="menu-trigger" className={cn('focus-ring', className)} />
  )
}

/**
 * The popup, in the top layer and positioned by UI SDK. `anchor` takes an element, a point, a
 * virtual rect or a ref when the menu has no trigger, and then focus lands on the first item.
 * `finalFocus` names where focus goes when it closes (a ref, an element, or `false` to leave it);
 * the default is the trigger, or the element that held focus before.
 *
 * @example
 * <MenuContent anchor={{ getBoundingClientRect: () => rectAt(x, y) }}>...</MenuContent>
 */
export function MenuContent({
  anchor,
  finalFocus,
  sideOffset = 4,
  className,
  children,
  onKeyDown,
  ...props
}: MenuContentProps): ReactElement {
  const overlay = useOverlay()
  // UI SDK names a menu by its trigger; the sheet around it then takes the same name
  const [labelledBy, setLabelledBy] = useState<string | null>(null)
  const sheetList = useRef<HTMLDivElement>(null)
  const returns = finalFocus === undefined ? undefined : finalFocusFrom(finalFocus)
  const focus = returns === undefined ? {} : { finalFocus: returns }
  const keys = (event: Parameters<NonNullable<SdkContentProps['onKeyDown']>>[0]): void => {
    onKeyDown?.(event)
    stopEscape(event)
  }
  if (overlay?.sheet === true) {
    // Where the popup sits is a popup's alone: a `container` would take the list out of its sheet
    const {
      container: _container,
      collisionPadding: _padding,
      arrowPadding: _arrowPadding,
      keepMounted: _keepMounted,
      side: _side,
      align: _align,
      alignOffset: _alignOffset,
      style: _style,
      ...list
    } = props
    const label = props['aria-label']
    const name =
      label !== undefined
        ? { 'aria-label': label }
        : labelledBy !== null
          ? { 'aria-labelledby': labelledBy }
          : undefined
    // UI SDK focuses its list before the sheet is there: the sheet hands the focus on to it
    return (
      <ListSheet name={name} initialFocus={() => sheetList.current}>
        <SdkMenuContent
          data-name="menu-content"
          {...list}
          {...focus}
          ref={(el: HTMLDivElement | null) => {
            sheetList.current = el
            const id = el?.getAttribute('aria-labelledby')
            if (id !== null && id !== undefined) setLabelledBy(id)
          }}
          onKeyDown={keys}
          render={inFlow}
          // oxlint-disable-next-line basalt/tw-off-law -- UI SDK writes the position inline, which only !important outranks; no basalt-ui gap
          className={cn(SHEET_LIST_CLASS, 'static! m-0 text-foreground')}
        >
          {children}
        </SdkMenuContent>
      </ListSheet>
    )
  }
  return (
    <ControlScopeProvider value={null}>
      <SdkMenuContent
        data-name="menu-content"
        collisionPadding={8}
        align="center"
        {...props}
        {...focus}
        {...(anchor !== undefined &&
          anchor !== null && { anchor: anchorFrom(anchor), ref: focusFirstItem })}
        sideOffset={sideOffset}
        onKeyDown={keys}
        className={cn(TOP_LAYER, menuContentVariants(), className)}
      >
        {children}
      </SdkMenuContent>
    </ControlScopeProvider>
  )
}

/**
 * One action. `onClick` runs it and the menu closes; `closeOnClick={false}` keeps the menu open.
 *
 * @example
 * <MenuItem onClick={rename}>Rename</MenuItem>
 */
export function MenuItem({
  className,
  destructive,
  closeOnClick,
  disabled,
  onClick,
  ...props
}: MenuItemProps): ReactElement {
  return (
    <SdkMenuItem
      {...props}
      {...clickOf(disabled, onClick)}
      {...(disabled !== undefined && { disabled })}
      {...(destructive === true && { destructive })}
      {...(closeOnClick !== undefined && { closeOnSelect: closeOnClick })}
      data-name="menu-item"
      className={cn(menuItemVariants({ destructive }), className)}
    />
  )
}

/**
 * A row's click handler. UI SDK leaves a disabled item clickable, so there neither the handler nor a
 * link's own `href` runs.
 */
function clickOf<H>(
  disabled: boolean | undefined,
  onClick: H | undefined,
): { onClick?: H | ((event: MouseEvent) => void) } {
  if (disabled === true) return { onClick: (event: MouseEvent) => event.preventDefault() }
  return onClick === undefined ? {} : { onClick }
}

/**
 * A labelled run of items.
 *
 * @example
 * <MenuGroup label="Move to"><MenuItem>Inbox</MenuItem></MenuGroup>
 */
export function MenuGroup({ className, label, children, ...props }: MenuGroupProps): ReactElement {
  return (
    <SdkMenuGroup {...props} data-name="menu-group" {...(className !== undefined && { className })}>
      <SdkMenuGroupLabel className="px-2 py-1.5 text-xs text-muted-foreground">
        {label}
      </SdkMenuGroupLabel>
      {children}
    </SdkMenuGroup>
  )
}

/**
 * A toggle: it carries a check while `checked`. It keeps the menu open by default so several can be
 * flipped in one visit; `closeOnClick` closes it.
 *
 * @example
 * <MenuCheckboxItem checked={grid} onCheckedChange={setGrid}>Show grid</MenuCheckboxItem>
 */
export function MenuCheckboxItem({
  className,
  children,
  closeOnClick = false,
  disabled,
  value,
  onClick,
  ...props
}: MenuCheckboxItemProps): ReactElement {
  const id = useId()
  return (
    <SdkMenuCheckboxItem
      {...props}
      {...clickOf(disabled, onClick)}
      {...(disabled !== undefined && { disabled })}
      value={value ?? id}
      closeOnSelect={closeOnClick}
      data-name="menu-checkbox-item"
      className={cn(menuItemVariants(), className)}
    >
      {children}
      <SdkMenuItemIndicator className="ms-auto">
        <Glyph d="M3.5 8.5l3 3 6-7" />
      </SdkMenuItemIndicator>
    </SdkMenuCheckboxItem>
  )
}

/**
 * The group of `MenuRadioItem`s that share one value (`value`/`onValueChange`).
 *
 * @example
 * <MenuRadioGroup value={sort} onValueChange={setSort}><MenuRadioItem value="name">Name</MenuRadioItem></MenuRadioGroup>
 */
export function MenuRadioGroup({
  className,
  disabled = false,
  ...props
}: MenuRadioGroupProps): ReactElement {
  return (
    <RadioDisabledContext value={disabled}>
      <SdkMenuRadioGroup
        {...props}
        data-name="menu-radio-group"
        {...(className !== undefined && { className })}
      />
    </RadioDisabledContext>
  )
}

/**
 * One choice of a `MenuRadioGroup`; the chosen one carries a dot. It closes the menu on click by
 * default (`closeOnClick={false}` keeps it open).
 *
 * @example
 * <MenuRadioItem value="name">Name</MenuRadioItem>
 */
export function MenuRadioItem({
  className,
  children,
  closeOnClick = true,
  disabled: own,
  onClick,
  ...props
}: MenuRadioItemProps): ReactElement {
  // UI SDK's radio group takes no `disabled`: the items read it
  const disabled = use(RadioDisabledContext) ? true : own
  return (
    <SdkMenuRadioItem
      {...props}
      {...clickOf(disabled, onClick)}
      {...(disabled !== undefined && { disabled })}
      closeOnSelect={closeOnClick}
      data-name="menu-radio-item"
      className={cn(menuItemVariants(), className)}
    >
      {children}
      <SdkMenuItemIndicator className="ms-auto">
        <svg viewBox="0 0 16 16" className="size-icon" fill="currentColor" aria-hidden="true">
          <circle cx="8" cy="8" r="2.5" />
        </svg>
      </SdkMenuItemIndicator>
    </SdkMenuRadioItem>
  )
}

/**
 * A nested menu: the row (`label`, with an optional `icon`) opens a submenu of its `children` to the side on hover, click or
 * the arrow key. The submenu opens in the top layer above its parent.
 *
 * @example
 * <MenuSub label="Move to"><MenuItem>Inbox</MenuItem><MenuItem>Archive</MenuItem></MenuSub>
 */
export function MenuSub({
  label,
  icon,
  children,
  sideOffset,
  alignOffset = -4,
  disabled,
  className,
  ...props
}: MenuSubProps): ReactElement {
  const parent = useOverlay()
  // a submenu of an action sheet is a second sheet over it; of a popup, a popup beside it
  const presenter = useOverlayRoot<
    Parameters<NonNullable<ComponentProps<typeof SdkMenuSub>['onOpenChange']>>[1]
  >({ present: parent?.sheet === true ? 'sheet' : 'popup' })
  // UI SDK flips a submenu to the other side but never below, so a row with no room beside it
  // opens downwards. Read as it opens: the menu has been placed by then.
  const [below, setBelow] = useState(false)
  const row = useId()
  const onOpenChange: typeof presenter.root.onOpenChange = (open, details) => {
    const trigger = open ? document.querySelector(`[data-sub-row="${row}"]`) : null
    if (trigger !== null) {
      const { left, right } = trigger.getBoundingClientRect()
      setBelow(Math.max(left, window.innerWidth - right) < ROOM_BESIDE)
    }
    presenter.root.onOpenChange(open, details)
  }
  const sheetList = useRef<HTMLDivElement>(null)
  const content = presenter.overlay.sheet ? (
    // the sheet hands the focus on, as for the menu's own list; a searchable one keeps it on the
    // sheet, which leaves the on-screen keyboard down until the field is tapped
    <ListSheet
      name={{ 'aria-label': label }}
      initialFocus={() => {
        const list = sheetList.current
        if (list === null || list.querySelector('input') === null) return list
        return list.closest<HTMLElement>('[data-slot="sheet-content"]')
      }}
    >
      <SdkMenuSubContent
        ref={sheetList}
        data-name="menu-content"
        onKeyDown={stopEscape}
        render={inFlow}
        // oxlint-disable-next-line basalt/tw-off-law -- UI SDK writes the position inline, which only !important outranks; no basalt-ui gap
        className={cn(SHEET_LIST_CLASS, 'static! m-0 text-foreground')}
      >
        {children}
      </SdkMenuSubContent>
    </ListSheet>
  ) : (
    <SdkMenuSubContent
      data-name="menu-content"
      collisionPadding={8}
      {...(below && { side: 'bottom' })}
      {...(sideOffset !== undefined && { sideOffset })}
      alignOffset={alignOffset}
      onKeyDown={stopEscape}
      className={cn(TOP_LAYER, menuContentVariants())}
    >
      {children}
    </SdkMenuSubContent>
  )
  return (
    <OverlayProvider value={presenter.overlay}>
      <SdkMenuSub {...presenter.root} onOpenChange={onOpenChange}>
        <SdkMenuSubTrigger
          {...props}
          {...(disabled !== undefined && { disabled })}
          data-name="menu-sub"
          data-sub-row={row}
          className={cn(menuItemVariants(), className)}
        >
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {icon}
          <Glyph d="M6 4l4 4-4 4" className="text-muted-foreground" />
        </SdkMenuSubTrigger>
        {content}
      </SdkMenuSub>
    </OverlayProvider>
  )
}

/**
 * A hairline between groups of items.
 *
 * @example
 * <MenuSeparator />
 */
export function MenuSeparator({ className, ...props }: MenuSeparatorProps): ReactElement {
  return (
    <SdkMenuSeparator
      {...props}
      data-name="menu-separator"
      className={cn('-mx-1 my-1 h-px bg-border', className)}
    />
  )
}
