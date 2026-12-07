/**
 * `data-motion="reduced"` for what the stylesheet cannot reach: scrolling and engine animation started
 * from JavaScript (`docs/motion.md`).
 */
export const STILL_SUBTREE = "[data-motion='reduced']"

/** Whether `element` sits in a subtree the app stilled. */
export const inStillSubtree = (element: Element | null): boolean =>
  element !== null && element.closest(STILL_SUBTREE) !== null

/** The app's stilled subtree or the system's reduced-motion setting. */
export const prefersStill = (element: Element | null): boolean =>
  inStillSubtree(element) || window.matchMedia('(prefers-reduced-motion: reduce)').matches
