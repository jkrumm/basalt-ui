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
} from '@ui-sdk/react/menu'
import { cva } from 'class-variance-authority'
import { useId } from 'react'
import type { ComponentProps, MouseEvent, ReactElement, ReactNode, RefObject } from 'react'
import { cn } from '../core/cn'
import { ControlScopeProvider } from '../core/control-scope'
import type { OverlayPresent } from './overlay-presenter'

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
  'relative flex w-full items-center justify-start gap-2 rounded-chip px-2 py-1.5 text-sm outline-none select-none data-highlighted:bg-accent active:bg-accent data-popup-open:bg-accent data-open:bg-accent data-disabled:pointer-events-none data-disabled:opacity-50 pointer-coarse:min-h-11',
  {
    variants: {
      destructive: { true: 'text-bad data-highlighted:bg-bad-tint' },
    },
  },
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const menuParts = [
  'menu-trigger',
  'menu-content',
  'menu-item',
  'menu-group',
  'menu-checkbox-item',
  'menu-radio-group',
  'menu-radio-item',
  'menu-separator',
  // UI SDK owns data-slot: its names for the parts basalt draws
  'menu-group-label',
  'menu-item-indicator',
] as const

type Layout<P> = Omit<P, 'className'> & {
  /** Layout only (`w-full`, `mt-2`). Display, height and stacking belong to the part. */
  className?: string
}

/** Where the popup sits against its anchor. Collisions flip it; the popup never leaves the screen. */
export type MenuPlacement = Pick<
  ComponentProps<typeof SdkMenuContent>,
  'anchor' | 'side' | 'align' | 'sideOffset' | 'alignOffset'
>

export type MenuProps = Omit<ComponentProps<typeof SdkMenu>, 'presentation'> & {
  /**
   * How the list opens: `auto` is an action sheet from the bottom on a phone (compact width,
   * coarse pointer) and the anchored popup elsewhere; `popup` and `sheet` force one.
   */
  present?: OverlayPresent
}
export type MenuTriggerProps = Layout<ComponentProps<typeof SdkMenuTrigger>>
export type MenuContentProps = Layout<Omit<ComponentProps<typeof SdkMenuContent>, 'anchor'>> &
  Omit<MenuPlacement, 'anchor'> & {
    /** An element, a selector, a point, a virtual rect, or a ref to an element (Base UI's form). */
    anchor?: MenuPlacement['anchor'] | RefObject<Element | null> | undefined
  }
export type MenuItemProps = Layout<
  Omit<ComponentProps<typeof SdkMenuItem>, 'closeOnSelect' | 'disabled' | 'aria-busy'>
> & {
  disabled?: boolean | undefined
  'aria-busy'?: boolean | 'true' | 'false' | undefined
  /** Deletes or cannot be undone: drawn in the destructive ink. */
  destructive?: boolean | undefined
  /** Whether running the item closes the menu. Default true. */
  closeOnClick?: boolean | undefined
  /** Runs the item, by pointer or keyboard. */
  onClick?: ((event: MouseEvent<HTMLElement>) => void) | undefined
}
export type MenuGroupProps = Layout<Omit<ComponentProps<typeof SdkMenuGroup>, 'children'>> & {
  children?: ReactNode
  /** The group heading; it names the group for assistive tech. */
  label: ReactNode
}
type CloseOnClick = {
  /** Whether choosing the item closes the menu. */
  closeOnClick?: boolean
}
export type MenuCheckboxItemProps = Layout<
  Omit<ComponentProps<typeof SdkMenuCheckboxItem>, 'value' | 'closeOnSelect' | 'children'>
> &
  CloseOnClick & {
    children?: ReactNode
    /** Identifies the item in the menu's `onCheckedChange`. Default a generated id. */
    value?: string
  }
export type MenuRadioGroupProps = Layout<ComponentProps<typeof SdkMenuRadioGroup>>
export type MenuRadioItemProps = Layout<
  Omit<ComponentProps<typeof SdkMenuRadioItem>, 'closeOnSelect' | 'children'>
> &
  CloseOnClick & { children?: ReactNode }
export type MenuSubProps = Layout<Omit<ComponentProps<typeof SdkMenuSubTrigger>, 'children'>> &
  Pick<MenuPlacement, 'sideOffset' | 'alignOffset'> & {
    /** The row that opens the submenu. Also the typeahead text, so keep it short. */
    label: string
    /** The submenu's items. */
    children: ReactNode
  }
export type MenuSeparatorProps = Layout<ComponentProps<typeof SdkMenuSeparator>>

/** UI SDK's name for each basalt presentation. */
const PRESENTATION = { popup: 'popover', sheet: 'sheet', auto: 'auto' } as const

/** UI SDK leaves the browser's popover colour on a menu's content: the panel takes the page's ink. */
const TOP_LAYER = 'z-overlay text-foreground'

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
 * Enter or a click runs an item, Escape closes it and gives focus back, and it opens in the top
 * layer above the page. Open state stays with the caller (`open`/`onOpenChange`) or the trigger.
 * Works with no provider.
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
export function Menu({ present = 'auto', ...props }: MenuProps): ReactElement {
  return <SdkMenu {...props} presentation={PRESENTATION[present]} />
}

/**
 * The element that opens a `Menu`. It carries no look of its own: pass `render={<Button />}`.
 *
 * @example
 * <MenuTrigger render={<Button />}>Actions</MenuTrigger>
 */
export function MenuTrigger({ className, ...props }: MenuTriggerProps): ReactElement {
  return (
    <SdkMenuTrigger {...props} data-slot="menu-trigger" className={cn('focus-ring', className)} />
  )
}

/**
 * The popup, in the top layer and positioned by UI SDK. `anchor` takes an element, a point or a
 * virtual rect when the menu has no trigger. `finalFocus` names where focus goes when it closes
 * (`"trigger"`, `"none"`, a selector, an element or a function); the default is the trigger, or
 * the element that held focus before.
 *
 * @example
 * <MenuContent anchor={{ getBoundingClientRect: () => rectAt(x, y) }}>...</MenuContent>
 */
/**
 * A menu with an `anchor` has no trigger to hand focus to its list, and UI SDK focuses the content
 * itself. Move focus onto the first enabled row once the popup is on screen, the way a keyboard
 * open does.
 */
function focusFirstItem(popup: HTMLElement | null): void {
  if (popup === null) return
  requestAnimationFrame(() => {
    popup.querySelector<HTMLElement>('[role^="menuitem"]:not([data-disabled])')?.focus()
  })
}

/** Base UI took a ref as an anchor; UI SDK takes anything with a rect. */
function anchorFrom(anchor: MenuContentProps['anchor']): MenuPlacement['anchor'] {
  if (anchor === null || anchor === undefined || typeof anchor === 'string') return anchor
  if ('current' in anchor) {
    return { getBoundingClientRect: () => anchor.current?.getBoundingClientRect() ?? new DOMRect() }
  }
  return anchor
}

export function MenuContent({
  sideOffset = 4,
  className,
  anchor,
  ...props
}: MenuContentProps): ReactElement {
  return (
    <ControlScopeProvider value={null}>
      <SdkMenuContent
        {...(props as ComponentProps<typeof SdkMenuContent>)}
        {...(anchor !== undefined && {
          anchor: anchorFrom(anchor) as string | null,
          ref: focusFirstItem,
        })}
        sideOffset={sideOffset}
        data-slot="menu-content"
        className={cn(TOP_LAYER, menuContentVariants(), className)}
      />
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
  onClick,
  onSelect,
  disabled,
  'aria-busy': busy,
  ...props
}: MenuItemProps): ReactElement {
  return (
    <SdkMenuItem
      {...props}
      {...(disabled !== undefined && { disabled })}
      {...(busy !== undefined && { 'aria-busy': busy })}
      {...(closeOnClick !== undefined && { closeOnSelect: closeOnClick })}
      {...(destructive === true && { destructive })}
      onSelect={(event, details) => {
        onClick?.(event as unknown as MouseEvent<HTMLElement>)
        return onSelect?.(event, details)
      }}
      data-slot="menu-item"
      className={cn(menuItemVariants({ destructive }), className)}
    />
  )
}

/**
 * A labelled run of items.
 *
 * @example
 * <MenuGroup label="Move to"><MenuItem>Inbox</MenuItem></MenuGroup>
 */
export function MenuGroup({ className, label, children, ...props }: MenuGroupProps): ReactElement {
  return (
    <SdkMenuGroup {...props} data-slot="menu-group" {...(className !== undefined && { className })}>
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
  value,
  ...props
}: MenuCheckboxItemProps): ReactElement {
  const id = useId()
  return (
    <SdkMenuCheckboxItem
      {...props}
      value={value ?? id}
      closeOnSelect={closeOnClick}
      data-slot="menu-checkbox-item"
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
export function MenuRadioGroup({ className, ...props }: MenuRadioGroupProps): ReactElement {
  return (
    <SdkMenuRadioGroup
      {...props}
      data-slot="menu-radio-group"
      {...(className !== undefined && { className })}
    />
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
  ...props
}: MenuRadioItemProps): ReactElement {
  return (
    <SdkMenuRadioItem
      {...props}
      closeOnSelect={closeOnClick}
      data-slot="menu-radio-item"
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
 * A nested menu: the row (`label`) opens a submenu of its `children` to the side on hover, click or
 * the arrow key. The submenu opens in the top layer above its parent.
 *
 * @example
 * <MenuSub label="Move to"><MenuItem>Inbox</MenuItem><MenuItem>Archive</MenuItem></MenuSub>
 */
export function MenuSub({
  label,
  children,
  sideOffset,
  alignOffset = -4,
  className,
  ...props
}: MenuSubProps): ReactElement {
  return (
    <SdkMenuSub>
      <SdkMenuSubTrigger
        {...props}
        data-slot="menu-sub"
        className={cn(menuItemVariants(), className)}
      >
        {label}
        <Glyph d="M6 4l4 4-4 4" className="ms-auto text-muted-foreground" />
      </SdkMenuSubTrigger>
      <SdkMenuSubContent
        {...(sideOffset !== undefined && { sideOffset })}
        alignOffset={alignOffset}
        data-slot="menu-content"
        className={cn(TOP_LAYER, menuContentVariants())}
      >
        {children}
      </SdkMenuSubContent>
    </SdkMenuSub>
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
      data-slot="menu-separator"
      className={cn('-mx-1 my-1 h-px bg-border', className)}
    />
  )
}
