import { useState } from 'react'
import { useIsomorphicLayoutEffect } from '../../common/isomorphic-layout-effect'

/**
 * `open`, held back until after the first commit. The palette's popup is loaded by the opening that
 * shows it, and a popup that mounts already open draws no enter transition.
 */
export function useOpenAfterMount(open: boolean): boolean {
  const [mounted, setMounted] = useState(false)
  useIsomorphicLayoutEffect(() => setMounted(true), [])
  return mounted && open
}
