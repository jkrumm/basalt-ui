/**
 * What a screen reader hears from the engine's tooltip. The engine makes the readout its own live region,
 * where the rows are `aria-hidden` (only the title is spoken) and the text runs title, label and value
 * together. Here the readout goes quiet and one hidden region beside it says the readout's own accessible
 * name as a sentence: `Dec 15, Rounds: 537`.
 */

const HIDDEN =
  'position:absolute;top:0;left:0;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap'

/** The engine's accessible name (`title\nlabel: value`), or a plain string readout's text, as one line. */
export function tooltipSentence(readout: Element): string {
  return (readout.getAttribute('aria-label') ?? readout.textContent ?? '')
    .split('\n')
    .map((line) => line.replace(/^\s*:|:\s*$/g, '').trim())
    .filter(Boolean)
    .join(', ')
}

/**
 * Speaks for the readout inside `container`, after every change the engine makes to it (a delayed first
 * paint included, which no `paint` wrapper sees). `stamp` runs first on each change. A pinned dialog and a
 * hidden readout say nothing. A readout the portal parks outside the container keeps the engine's region.
 * Returns the teardown.
 */
export function speakTooltip(container: Element, selector: string, stamp: () => void): () => void {
  const view = container.ownerDocument.defaultView
  if (!view?.MutationObserver) return () => {}
  const region = container.ownerDocument.createElement('span')
  region.setAttribute('aria-live', 'polite')
  region.setAttribute('aria-atomic', 'true')
  region.dataset['basaltChartSaid'] = ''
  region.style.cssText = HIDDEN
  container.append(region)
  const sync = (): void => {
    const readout = container.querySelector(selector)
    if (!readout) return
    stamp()
    readout.removeAttribute('aria-live')
    const silent = readout.hasAttribute('hidden') || readout.getAttribute('role') === 'dialog'
    const said = silent ? '' : tooltipSentence(readout)
    if (region.textContent !== said) region.textContent = said
  }
  const observer = new view.MutationObserver(sync)
  observer.observe(container, {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: ['aria-label', 'aria-live', 'role', 'hidden'],
  })
  return () => {
    observer.disconnect()
    region.remove()
  }
}
