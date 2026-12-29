/** How far above the window's bottom edge a composer may end and still count as standing at the foot. */
const FOOT_ZONE_PX = 160
const COMPOSER = '[data-slot="composer"]'

/**
 * Writes `--basalt-toast-foot` on a centred toast viewport: the height from the window's bottom edge to
 * the top of a composer that stands at the foot under it, else 0. It follows the composer as it
 * grows, comes and goes, until the returned stop function runs. Internal: no export.
 */
export function watchFoot(region: HTMLElement): () => void {
  let frame = 0
  const sizes =
    typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => measure())

  // `observe` reports each element once on its own, so an element is observed one time only:
  // observing again from the callback would measure every frame for ever.
  const seen = new WeakSet<Element>()

  function measure(): void {
    const width = region.offsetWidth
    const left = (window.innerWidth - width) / 2
    let foot = 0
    for (const composer of document.querySelectorAll(COMPOSER)) {
      if (!seen.has(composer)) {
        seen.add(composer)
        sizes?.observe(composer)
      }
      const box = composer.getBoundingClientRect()
      const under = box.right > left && box.left < left + width
      const atFoot = box.top < window.innerHeight && box.bottom > window.innerHeight - FOOT_ZONE_PX
      if (box.height > 0 && under && atFoot) foot = Math.max(foot, window.innerHeight - box.top)
    }
    region.style.setProperty('--basalt-toast-foot', `${foot}px`)
  }

  const later = (): void => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(measure)
  }
  const tree = new MutationObserver(later)
  tree.observe(document.body, { childList: true, subtree: true })
  window.addEventListener('resize', later)
  measure()

  return () => {
    cancelAnimationFrame(frame)
    sizes?.disconnect()
    tree.disconnect()
    window.removeEventListener('resize', later)
  }
}
