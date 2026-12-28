import { createElement } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'
import { useOverlay } from './overlay-presenter'
import type { OverlayName } from './overlay-presenter'
import type { ListSheetProps } from './list-sheet'
import { Sheet, SheetContent } from './sheet'

/** The text a sheet is named with: the label, or the text of the element the id names. */
function nameText(name: OverlayName | undefined): string {
  if (name === undefined) return ''
  if ('aria-label' in name) return name['aria-label']
  return document.getElementById(name['aria-labelledby'])?.textContent ?? ''
}

/**
 * The body of `ListSheet`, the one module that imports `Sheet` for the list overlays. `ListSheet` loads it
 * lazily, and it is written without JSX like it.
 */
export function ListSheetBody({
  name,
  height,
  finalFocus,
  initialFocus,
  children,
}: ListSheetProps): ReactElement | null {
  const overlay = useOverlay()
  if (overlay === null) return null
  // The list's own layer is above the drawer's and refuses Escape in a sheet, so the sheet's body
  // closes it. A key from a sheet opened over this one reaches it through React alone.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Escape' || event.nativeEvent.isComposing || event.keyCode === 229) return
    if (!event.currentTarget.contains(event.target as Node)) return
    event.preventDefault()
    event.stopPropagation()
    overlay.setOpen(false)
  }
  const content = {
    plain: true,
    title: nameText(name ?? overlay.name),
    'data-present': 'sheet',
    'data-list-sheet': '',
    ...(finalFocus !== undefined && { finalFocus }),
    ...(initialFocus !== undefined && { initialFocus }),
    ...(height === 'tall' && { className: 'h-[min(34rem,80dvh)]' }),
  }
  return createElement(
    Sheet,
    { open: overlay.open, onOpenChange: overlay.setOpen, present: 'bottom' },
    createElement(SheetContent, { ...content, onKeyDown }, children),
  )
}
