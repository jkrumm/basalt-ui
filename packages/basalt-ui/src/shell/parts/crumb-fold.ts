/** The compact trail's fold: measures the strip's crumbs and asks `foldCrumbs` what fits. */
import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useIsomorphicLayoutEffect } from '../../common/isomorphic-layout-effect'
import { foldCrumbs } from '../core/crumbs'
import type { CrumbWidths } from '../core/crumbs'

/** An element's width with its label whole, margins in: what it takes of the row. */
function wholeWidth(el: HTMLElement): number {
  const { flex, width } = el.style
  el.style.flex = 'none'
  el.style.width = 'max-content'
  const style = getComputedStyle(el)
  const whole =
    el.getBoundingClientRect().width +
    (parseFloat(style.marginLeft) || 0) +
    (parseFloat(style.marginRight) || 0)
  el.style.flex = flex
  el.style.width = width
  return whole
}

/** Reads a strip that draws the whole trail: ancestors and separators, then the leaf. */
function measure(strip: HTMLElement): CrumbWidths {
  const all = (slot: string): HTMLElement[] => [
    ...strip.querySelectorAll<HTMLElement>(`:scope > [data-slot="${slot}"]`),
  ]
  const separator = all('page-breadcrumb-separator')[0]
  const leaf = all('page-breadcrumb-leaf')[0]
  return {
    ancestors: all('page-breadcrumb-parent').map(wholeWidth),
    separator: separator === undefined ? 0 : wholeWidth(separator),
    gap: parseFloat(getComputedStyle(strip).columnGap) || 0,
    leaf: leaf === undefined ? 0 : wholeWidth(leaf),
  }
}

/**
 * The fold of a compact trail named by `key` (its labels). The whole trail is drawn once per key
 * and measured before paint; the server draws it whole. A strip with no width folds nothing.
 * `ref` goes on the leaf, whose parent is the strip.
 */
export function useCrumbFold(
  key: string,
  enabled: boolean,
): { ref: RefObject<HTMLSpanElement | null>; from: number; back: boolean } {
  const ref = useRef<HTMLSpanElement>(null)
  const [measured, setMeasured] = useState<{ key: string; widths: CrumbWidths }>()
  const [available, setAvailable] = useState(0)
  const widths = enabled && measured?.key === key ? measured.widths : undefined

  useIsomorphicLayoutEffect(() => {
    const strip = ref.current?.parentElement
    // A hidden strip has no width to read: measure when it has one.
    if (!enabled || !strip || strip.clientWidth === 0 || measured?.key === key) return
    setMeasured({ key, widths: measure(strip) })
    setAvailable(strip.clientWidth)
  })

  useEffect(() => {
    const strip = ref.current?.parentElement
    if (!enabled || !strip || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setAvailable(strip.clientWidth))
    observer.observe(strip)
    // A web font that arrives late changes every width.
    const remeasure = (): void => setMeasured(undefined)
    const fonts = document.fonts as FontFaceSet | undefined
    fonts?.addEventListener?.('loadingdone', remeasure)
    return () => {
      observer.disconnect()
      fonts?.removeEventListener?.('loadingdone', remeasure)
    }
    // A title claimed after mount draws the leaf late: `key` attaches the observer then.
  }, [enabled, key])

  const fold =
    widths === undefined || available <= 0
      ? { from: 0, back: false }
      : foldCrumbs(widths, available)
  return { ref, ...fold }
}
