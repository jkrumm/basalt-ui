/**
 * `PanelRail` below the medium size class: the open panel as a bottom sheet. A chunk of its own
 * (`panel-rail.tsx` asks for it), so the sheet is not in the screen's static graph.
 */
import { Fragment, useState } from 'react'
import type { ReactElement } from 'react'
import { Sheet, SheetContent } from '../ui/sheet'
import type { RailPanel } from './panel-rail'

export function RailSheet({
  panels,
  open,
  onClose,
}: {
  panels: readonly RailPanel[]
  open: string
  onClose: () => void
}): ReactElement {
  // A closing sheet keeps the panel it is closing.
  const [last, setLast] = useState(open)
  if (open !== '' && open !== last) setLast(open)
  const closing = panels.find((panel) => panel.id === last)
  return (
    <Sheet
      open={open !== ''}
      present="bottom"
      snapPoints={['half', 'full']}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      {closing !== undefined && (
        <SheetContent title={closing.label}>
          <Fragment key={closing.id}>{closing.render()}</Fragment>
        </SheetContent>
      )}
    </Sheet>
  )
}
