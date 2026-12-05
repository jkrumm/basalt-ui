/**
 * What a `ChartCard` pane stack hands its charts: each pane's chart offers the end of its legend row,
 * and a `RangeNavigator` below draws its span presets there when they fit beside the legend, else
 * under its strip, so they never stand between the plot above and the strip. A navigator that finds
 * this context is a strip: it takes its own slim height, never a share of the box. Internal: no barrel
 * exports it.
 */
import { createContext, useState } from 'react'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'

export type PaneTools = {
  /** Where this pane's chart puts the end of its legend row. */
  offer: (end: HTMLElement | null) => void
  /** The legend row's end of the pane above, once its chart mounted. */
  above: HTMLElement | null
}

export const PaneToolsContext = createContext<PaneTools | undefined>(undefined)

const px = (value: string): number => Number.parseFloat(value) || 0

/**
 * Whether `tool` fits on the legend row that `end` closes: the legend's entries in one line, the row's
 * gap and the tool within the row, with the inline insets a bleeding card gives the legend and the
 * row's end. Read from widths the two keep wherever the tool stands, so moving it cannot change the
 * answer. A row with no drawn legend has no room: the tool would be a row alone.
 */
const fitsRow = (end: HTMLElement, tool: HTMLElement): boolean => {
  const row = end.parentElement
  const legend = row?.querySelector(':scope > [data-basalt-chart-legend]')
  if (!row || !legend) return false
  const entries = [...legend.children]
    .map((entry) => entry.getBoundingClientRect().width)
    .filter((width) => width > 0)
  if (entries.length === 0) return false
  const style = getComputedStyle(legend)
  const line =
    entries.reduce((sum, width) => sum + width, 0) +
    px(style.columnGap) * (entries.length - 1) +
    px(style.paddingLeft) +
    px(style.paddingRight)
  const tail = tool.offsetWidth + px(getComputedStyle(end).paddingInlineEnd)
  return line + px(getComputedStyle(row).columnGap) + tail <= row.clientWidth
}

/** The legend row end `tool` is drawn into: `end` while it fits there, else `null`. */
export function useLegendRowEnd(
  end: HTMLElement | null,
  tool: HTMLElement | null,
): HTMLElement | null {
  const [fits, setFits] = useState(false)
  useIsomorphicLayoutEffect(() => {
    const row = end?.parentElement
    if (!end || !row || !tool) return
    const read = (): void => setFits(fitsRow(end, tool))
    read()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(read)
    observer.observe(row)
    for (const child of row.children) if (child !== end) observer.observe(child)
    observer.observe(tool)
    // A web font landing changes the widths without resizing the row.
    let live = true
    void document.fonts?.ready?.then(() => live && read())
    return () => {
      live = false
      observer.disconnect()
    }
  }, [end, tool])
  return fits ? end : null
}
