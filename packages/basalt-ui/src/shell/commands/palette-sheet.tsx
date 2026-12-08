/**
 * The command palette as a bottom sheet, its search field at the top above the keyboard and its rows
 * scrolling under it: how the palette opens on a phone under the section bar. Loaded
 * with `lazy()` by `palette-dialog.tsx`, so a palette that never opens as a sheet never loads the
 * drawer under it.
 */
import type { ReactElement, ReactNode } from 'react'
import { Sheet, SheetContent } from '../../ui/sheet'
import { useOpenAfterMount } from './use-open-after-mount'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'

export function PaletteSheet({
  open,
  onOpenChange,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}): ReactElement {
  const t = useMessages(common)
  const shown = useOpenAfterMount(open)
  return (
    <Sheet open={shown} onOpenChange={onOpenChange} present="bottom">
      <SheetContent
        title={t('common.search')}
        initialFocus={() =>
          document.querySelector<HTMLElement>('[data-slot="command-palette"] input')
        }
        className="h-[90dvh] pb-[max(env(safe-area-inset-bottom),var(--basalt-shell-safe-bottom,0px))]"
      >
        {children}
      </SheetContent>
    </Sheet>
  )
}
