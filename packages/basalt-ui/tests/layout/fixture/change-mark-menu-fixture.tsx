/**
 * Two change marks with a context menu: one bound natively (`bindContextTrigger` and a `Menu` at
 * the point), one as a `ContextMenuTrigger`.
 */
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { bindContextTrigger, contextHandlers } from '../../../src/core/context-trigger'
import type { ContextPoint } from '../../../src/core/context-trigger'
import { ChangeMark } from '../../../src/ui/change-mark'
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from '../../../src/ui/context-menu'
import { Menu, MenuContent, MenuItem } from '../../../src/ui/menu'

function Bound() {
  const ref = useRef<HTMLAnchorElement>(null)
  const [at, setAt] = useState<ContextPoint | null>(null)
  useEffect(
    () =>
      bindContextTrigger(
        ref.current!,
        contextHandlers(() => ({ onOpen: setAt, disabled: false })),
      ),
    [],
  )
  return (
    <>
      <ChangeMark change="1" label="Bound" render={<a ref={ref} href="#bound" />} />
      <Menu open={at !== null} onOpenChange={(open) => !open && setAt(null)}>
        {at !== null && (
          <MenuContent anchor={{ getBoundingClientRect: () => new DOMRect(at.x, at.y, 0, 0) }}>
            <MenuItem>Open</MenuItem>
          </MenuContent>
        )}
      </Menu>
    </>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(
  <main className="flex gap-16 p-16">
    <Bound />
    <ContextMenu>
      <ContextMenuTrigger render={<ChangeMark change="2" label="Part" />} />
      <ContextMenuContent>
        <MenuItem>Open</MenuItem>
      </ContextMenuContent>
    </ContextMenu>
  </main>,
)
