import { useState } from 'react'
import type { RefObject } from 'react'
import { useIsomorphicLayoutEffect } from './isomorphic-layout-effect'

/**
 * Whether a folded block holds more than it shows: more than `cap` pixels, or than its own box. Measured when `content`
 * changes and when the box is resized; `off` keeps the last answer, for a block that is unfolded.
 */
export function useOverflows(
  ref: RefObject<HTMLElement | null>,
  { content, off = false, cap }: { content: string | undefined; off?: boolean; cap?: number },
): boolean {
  const [overflows, setOverflows] = useState(false)
  useIsomorphicLayoutEffect(() => {
    const node = ref.current
    if (off || node === null || content === undefined) return
    const measure = (): void => setOverflows(node.scrollHeight > (cap ?? node.clientHeight + 1))
    measure()
    // A late web font rewraps the words without resizing a box of a fixed height.
    void document.fonts?.ready?.then(() => node.isConnected && measure())
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref, content, off, cap])
  return overflows
}
