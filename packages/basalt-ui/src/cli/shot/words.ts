import type { ListDensity, PageDensity, PageWords } from './types'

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

/**
 * Runs in the page, at rest and unscrolled, on an app's page: the words inside main in the first window
 * (buttons and headings included, the shell's header and rail not), and per list the texts its rows
 * repeat and the names it cuts. A list is a row list, an event list, the rail's lists, a table or a
 * `ul`/`ol`; the rail counts.
 */
export function readDensityInPage(): PageDensity {
  const WORD = /[\p{L}\p{N}]/u
  const TIME =
    /(\bago\b|\d{1,2}:\d{2}|^(in|for|since|until) \d|\b\d+ ?(s|m|h|d|w|min|mins|sec|hours?|days?|weeks?|months?|years?)\b|^(today|yesterday|tomorrow)\b|\b\d{1,2}\.? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}\b)/i
  const NOT_SAID =
    'time, [data-basalt-figure], [data-slot="row-list-value"], [data-slot="row-list-place"]'
  const tidy = (text: string): string => text.replace(/\s+/g, ' ').trim()
  const seen = (el: Element): boolean => {
    if (el.closest('[aria-hidden="true"], [data-shot-exclude], script, style, noscript'))
      return false
    const style = getComputedStyle(el)
    if (style.visibility !== 'visible') return false
    if (style.display !== 'contents' && !el.checkVisibility({ opacityProperty: true })) return false
    // A screen reader's text sits in a 1 px box that clips it.
    for (let at: Element | null = el; at; at = at.parentElement)
      if (
        at.clientWidth === 1 &&
        at.clientHeight === 1 &&
        getComputedStyle(at).overflow !== 'visible'
      )
        return false
    return true
  }
  const textNodes = (root: Node): Text[] => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const nodes: Text[] = []
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null)
      if (WORD.test(node.data) && node.parentElement && seen(node.parentElement)) nodes.push(node)
    return nodes
  }

  // The part of the window an element's text can show in: the window, less what its ancestors clip.
  const shown = (el: Element): { left: number; top: number; right: number; bottom: number } => {
    const box = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
    for (let at: Element | null = el; at && at !== document.body; at = at.parentElement) {
      const { overflowX, overflowY, display } = getComputedStyle(at)
      if (display === 'contents' || display === 'inline') continue
      const r = at.getBoundingClientRect()
      if (overflowX !== 'visible') {
        box.left = Math.max(box.left, r.left)
        box.right = Math.min(box.right, r.right)
      }
      if (overflowY !== 'visible') {
        box.top = Math.max(box.top, r.top)
        box.bottom = Math.min(box.bottom, r.bottom)
      }
    }
    return box
  }
  const main = document.querySelector('[data-slot="shell-main"]') ?? document.querySelector('main')
  const chrome = '[data-slot="shell-header"], [data-slot="shell-rail"], [data-slot="shell-column"]'
  const range = document.createRange()
  let words = 0
  for (const node of textNodes(main ?? document.body)) {
    const at = node.parentElement as Element
    if (at.closest(chrome) || (!main && at.closest('nav, body > header'))) continue
    const clip = shown(at)
    for (const match of node.data.matchAll(/\S+/g)) {
      if (!WORD.test(match[0])) continue
      range.setStart(node, match.index)
      range.setEnd(node, match.index + match[0].length)
      const box = range.getClientRects()[0]
      if (!box || box.width <= 0) continue
      const x = box.left + box.width / 2
      const y = box.top + box.height / 2
      if (x >= clip.left && x <= clip.right && y >= clip.top && y <= clip.bottom) words++
    }
  }

  const KINDS: { list: string; row: string }[] = [
    { list: '[data-slot="row-list"]', row: '[data-slot="row-list-row"]' },
    { list: '[data-slot="event-list"]', row: '[data-slot="event-list-row"]' },
    {
      list: '[data-slot="shell-rail-list"]',
      row: '[data-slot="shell-rail-list-row"], [data-slot="shell-rail-list-head"]',
    },
    { list: '[data-slot="shell-rail"]', row: '[data-slot="shell-rail-row"]' },
    {
      list: 'table, [role="table"], [role="grid"], [role="treegrid"]',
      row: 'tbody tr, [role="row"]',
    },
    { list: 'ul, ol, [role="list"]', row: ':scope > li' },
  ]
  const taken = new Set<Element>()
  const found: { list: Element; rows: Element[] }[] = []
  for (const kind of KINDS)
    for (const list of Array.from(document.querySelectorAll(kind.list))) {
      // A `ul` inside a list already read is that list's own build.
      if (
        kind.row === ':scope > li' &&
        Array.from(taken).some((t) => t.contains(list) || list.contains(t))
      )
        continue
      const rows = Array.from(list.querySelectorAll(kind.row)).filter(
        (row) =>
          !taken.has(row) &&
          !row.closest('thead') &&
          !row.querySelector('[role="columnheader"]') &&
          !row.hasAttribute('data-skeleton') &&
          seen(row),
      )
      if (rows.length === 0) continue
      for (const row of rows) taken.add(row)
      found.push({ list, rows })
    }

  const isCut = (el: Element): boolean => {
    const style = getComputedStyle(el)
    if (style.overflowX === 'visible' && style.overflowY === 'visible') return false
    if (style.webkitLineClamp && style.webkitLineClamp !== 'none')
      return el.scrollHeight > el.clientHeight + 1
    return (
      el.clientWidth > 1 && el.scrollWidth > el.clientWidth && style.textOverflow === 'ellipsis'
    )
  }
  // What a hover gives on the name or anything around it up to the row. A disabled rich tip gives nothing.
  const HOVER =
    '[title]:not([title=""]), [data-slot="tooltip-trigger"], [aria-describedby], [data-slot="rich-tooltip"]:not([data-disabled])'
  const NAMED =
    '[data-slot="row-list-label"], [data-slot="event-list-line"], [data-slot="entity-title"], [role="rowheader"]'
  const lists: ListDensity[] = found.map(({ list, rows }) => {
    const repeated = new Map<string, number>()
    const names: string[] = []
    const bare: string[] = []
    let cut = 0
    for (const row of rows) {
      const texts = new Map<Element, string>()
      for (const node of textNodes(row)) {
        const at = node.parentElement as Element
        texts.set(at, (texts.get(at) ?? '') + node.data)
      }
      const said = new Set<string>()
      for (const [at, text] of texts) {
        if (at.closest(NOT_SAID)) continue
        for (const part of text.split('·').map(tidy))
          if (part.split(' ').filter((w) => /\p{L}/u.test(w)).length >= 2 && !TIME.test(part))
            said.add(part)
      }
      for (const text of said) repeated.set(text, (repeated.get(text) ?? 0) + 1)
      const hint = row.querySelector(NAMED)
      const first = Array.from(texts.keys()).find(
        (at) => (!hint || hint.contains(at)) && !at.closest(NOT_SAID),
      )
      if (!first) continue
      let at: Element | null = first
      while (at && at !== row && !isCut(at)) at = at.parentElement
      if (!at || !isCut(at)) continue
      cut++
      const name = tidy(at.textContent ?? '')
      names.push(name)
      const hover = first.closest(HOVER)
      // On the name, inside the row, or wrapped right around it (a rail row's rich tip).
      if (!hover || !(row.contains(hover) || hover === row.parentElement)) bare.push(name)
    }
    const labelled = list.closest('[aria-label]') ?? list.querySelector('[aria-label]')
    return {
      list:
        list.getAttribute('aria-label') ||
        labelled?.getAttribute('aria-label') ||
        list.getAttribute('data-slot') ||
        list.tagName.toLowerCase(),
      rows: rows.length,
      repeated: Array.from(repeated)
        .filter(([, n]) => n > 1)
        .map(([text, n]) => ({ text, rows: n })),
      cut,
      bare: bare.slice(0, 5),
      names: names.slice(0, 5),
    }
  })
  return { words, lists }
}
