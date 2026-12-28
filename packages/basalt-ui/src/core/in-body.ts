/**
 * A UI SDK popup renders where it is written; this puts it in `body`, so one opened inside a form
 * never submits it and one inside a clickable card takes none of its styles. Not UI SDK's
 * `container`: every popup inside would inherit it and leave the dialog. A portal has no server
 * render, so the node stays in place there and while hydrating. Internal: no export.
 */
import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

const never = (): (() => void) => () => {}
const onClient = (): boolean => true
const onServer = (): boolean => false

export function useInBody(): (node: ReactNode) => ReactNode {
  const client = useSyncExternalStore(never, onClient, onServer)
  return (node) => (client ? createPortal(node, document.body) : node)
}
