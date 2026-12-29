import type { PageWords } from './types'

/** The tagged pictures of a page: a figure whose words do not count, and whose box is measured apart from the text. */
export const PICTURE =
  '[data-slot="site-window"], [data-slot="site-phone-frame"], [data-slot="site-transcript"], [data-slot="site-picture"], [data-slot="code-block"], [data-shot-picture]'

/**
 * Runs in the page: the words a reader meets on a page that sells, per 900 px screen and per anchor, and
 * the area of its tagged pictures against the text's. Prose is visible text outside headings, page chrome,
 * controls and pictures; headings count apart. Boxes are document-relative, so nothing scrolls.
 */
export function readWordsInPage({
  anchors,
  picture,
}: {
  anchors: string[]
  picture: string
}): PageWords {
  const SCREEN = 900
  const STEP = 100
  const SKIPPED =
    'nav, footer, [role="navigation"], button, [role="button"], script, style, noscript, [aria-hidden="true"], [data-shot-exclude]'
  // `checkVisibility` sees a closed `details`; it also says no to `display: contents`, which paints its text.
  const hidden = (el: Element): boolean => {
    const { display, visibility } = getComputedStyle(el)
    return visibility !== 'visible' || (display !== 'contents' && !el.checkVisibility())
  }
  // A screen reader's text (`sr-only`) keeps a text box, inside a 1 px one that clips it.
  const clipped = (el: Element | null): boolean =>
    el !== null &&
    ((el.clientWidth === 1 &&
      el.clientHeight === 1 &&
      getComputedStyle(el).overflow !== 'visible') ||
      clipped(el.parentElement))
  const words: { at: Element; y: number; heading: boolean }[] = []
  const texts: { at: Element; area: number }[] = []
  const range = document.createRange()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const at = node.parentElement
    if (!at || at.closest(SKIPPED) || at.closest(picture)) continue
    const heading = at.closest('h1, h2, h3, h4, h5, h6') !== null
    const head =
      'header, [data-panel="header"], [data-dialog="header"], [data-lightbox="header"], [data-slot="wizard-top-bar"]'
    if ((!heading && at.closest(head)) || hidden(at) || clipped(at)) continue
    range.selectNodeContents(node)
    const lines = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0)
    if (lines.length === 0) continue
    texts.push({ at, area: lines.reduce((sum, r) => sum + r.width * r.height, 0) })
    for (const match of node.data.matchAll(/\S+/g)) {
      range.setStart(node, match.index)
      range.setEnd(node, match.index + match[0].length)
      const box = range.getClientRects()[0]
      if (box) words.push({ at, y: box.top + box.height / 2 + window.scrollY, heading })
    }
  }
  const pictures = Array.from(document.querySelectorAll(picture))
    .filter(
      (at) =>
        !at.parentElement?.closest(picture) && !at.closest('[data-shot-exclude]') && !hidden(at),
    )
    .map((at) => {
      const box = at.getBoundingClientRect()
      return { at, area: box.width * box.height }
    })
  const prose = words.filter((w) => !w.heading)
  const height = document.documentElement.scrollHeight
  const screens = Array.from({ length: Math.ceil(height / SCREEN) }, () => 0)
  for (const { y } of prose) {
    const i = Math.min(screens.length - 1, Math.max(0, Math.floor(y / SCREEN)))
    screens[i] = (screens[i] ?? 0) + 1
  }
  const maxWindow = { top: 0, words: 0 }
  for (let top = 0; ; top += STEP) {
    const n = prose.filter((w) => w.y >= top && w.y < top + SCREEN).length
    if (n > maxWindow.words) Object.assign(maxWindow, { top, words: n })
    if (top + SCREEN >= height) break
  }
  const total = (list: { area: number }[]): number =>
    Math.round(list.reduce((sum, item) => sum + item.area, 0))
  const sections = anchors.flatMap((anchor) => {
    const el = document.querySelector(`[data-shot-anchor=${JSON.stringify(anchor)}]`)
    if (!el) return []
    const own = words.filter((w) => el.contains(w.at))
    const h2 = el.querySelector('h2')
    return {
      anchor,
      words: own.filter((w) => !w.heading).length,
      headingWords: own.filter((w) => w.heading).length,
      height: Math.round(el.getBoundingClientRect().height),
      h2px: h2 ? parseFloat(getComputedStyle(h2).fontSize) : null,
      pictureArea: total(pictures.filter((p) => el.contains(p.at))),
      textArea: total(texts.filter((t) => el.contains(t.at))),
    }
  })
  const area = total(pictures)
  const textArea = total(texts)
  return {
    page: prose.length,
    headingWords: words.length - prose.length,
    screens,
    maxWindow,
    sections,
    picture: { area, textArea, ratio: textArea ? Math.round((area / textArea) * 100) / 100 : 0 },
  }
}
