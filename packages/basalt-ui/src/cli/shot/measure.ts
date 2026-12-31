/**
 * `measureAnchor` runs in the page (Playwright sends its source: it must close over nothing) and
 * returns raw readings; `finishMeasurement` turns the radii into numbers here in Node. Contrast is
 * not read: axe owns it.
 */
import type { Measurement } from './types'

/** A computed `border-top-left-radius` as the page read it, with the box it rounds. */
export type RawRadius = { value: string; width: number; height: number }
export type Reading = Omit<Measurement, 'radius' | 'nested'> & {
  radius: RawRadius
  nested: {
    path: string
    parent: number | null
    radius: RawRadius
    padding: Measurement['padding']
    flush?: true
    control?: true
    device?: true
  }[]
}

/**
 * A radius in px, or `'full'` when it rounds the box completely: a percentage of 50 or more, or a
 * px radius of at least half the shorter side (`9999px`). A zero-size box has nothing to round: 0.
 * A smaller percentage resolves against the shorter side.
 */
export function radiusReading({ value, width, height }: RawRadius): number | 'full' {
  const first = value.trim()
  const n = Number.parseFloat(first)
  if (width <= 0 || height <= 0 || !Number.isFinite(n) || n <= 0) return 0
  if (first.endsWith('%'))
    return n >= 50 ? 'full' : Math.round((n / 100) * Math.min(width, height) * 100) / 100
  if (n >= Math.min(width, height) / 2) return 'full'
  return Math.round(n * 100) / 100
}

export function finishMeasurement({ radius, nested, ...rest }: Reading): Measurement {
  return {
    ...rest,
    radius: radiusReading(radius),
    nested: nested.map((n) => ({ ...n, radius: radiusReading(n.radius) })),
  }
}

/* oxlint-disable unicorn/consistent-function-scoping -- the helpers below are serialised into the page with it: no outer scope */
export function measureAnchor(root: Element): Reading {
  const px = (v: string | number): number => Math.round(parseFloat(String(v)) * 100) / 100
  const edges = (s: CSSStyleDeclaration, p: string, x = ''): number[] =>
    ['top', 'right', 'bottom', 'left'].map((e) => px(s.getPropertyValue(`${p}-${e}${x}`)))
  const sides = (s: CSSStyleDeclaration): Measurement['padding'] => {
    const [top = 0, right = 0, bottom = 0, left = 0] = edges(s, 'padding')
    return { top, right, bottom, left }
  }
  const shown = (s: CSSStyleDeclaration): boolean =>
    s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0'
  // A zero alpha only (`rgba(…, 0)`, `/ 0)`): a zero blue channel, `rgb(135, 86, 0)`, is opaque.
  const filled = (c: string): boolean => c !== 'transparent' && !/(rgba\([^)]*,|\/)\s*0\)$/.test(c)
  const fills = (s: CSSStyleDeclaration): boolean =>
    shown(s) && s.content !== 'none' && filled(s.backgroundColor)
  const pathOf = (el: Element): string => {
    const parts: string[] = []
    for (let n: Element | null = el; n && n !== root; n = n.parentElement) {
      const cls = n.classList.item(0)
      parts.unshift(n.tagName.toLowerCase() + (cls ? `.${cls}` : ''))
    }
    return parts.join(' > ') || root.tagName.toLowerCase()
  }

  // A subtree the page takes out of the measured checks (an embedded editor's own radii and text sizes): nothing in it is
  // read, and its boxes count as painted, so it is no empty region either.
  const EXCLUDED = '[data-shot-exclude]'
  const excluded = (el: Element): boolean => el.closest(EXCLUDED) !== null

  const cs = getComputedStyle(root)
  const rect = root.getBoundingClientRect()
  // The page place is read with every scroll undone: the document's (documentElement) and a shell's scrollport (AppShell.Main,
  // where window.scrollY stays 0), so two states of one page compare by where the box is, not by how far each was scrolled to reveal it.
  // A fixed box (an open dialog or sheet) does not move with what is behind it: the sum stops at it, and at the anchor itself.
  const scrolled = { left: 0, top: 0 }
  let up = cs.position === 'fixed' ? null : root.parentElement
  while (up) {
    scrolled.left += up.scrollLeft
    scrolled.top += up.scrollTop
    up = getComputedStyle(up).position === 'fixed' ? null : up.parentElement
  }

  // gap: the first flex/grid box (breadth-first) that actually spaces its children.
  let gap = { row: 0, column: 0 }
  const queue: Element[] = [root]
  for (let i = 0; i < queue.length && i < 80; i++) {
    const item = queue[i] as Element
    const s = getComputedStyle(item)
    const [row, column] = [px(s.rowGap) || 0, px(s.columnGap) || 0]
    if ((s.display.includes('flex') || s.display.includes('grid')) && (row > 0 || column > 0)) {
      gap = { row, column }
      break
    }
    queue.push(...Array.from(item.children).filter((child) => !child.matches(EXCLUDED)))
  }

  const fontSizes = new Set<number>()
  const figureSizes = new Set<number>()
  // A chart's own drawing: the engine's chart and a spark's plot. Its text (ticks, labels: the micro scale) is no rung of
  // the component's type ladder, and a spark's marks (HTML bars, dots) are no nested surface.
  const CHART = '[data-basalt-chart], [data-slot="spark-plot"]'
  const unseen = (el: Element): boolean => {
    for (let at = el.parentElement; at !== null && at !== root; at = at.parentElement) {
      const style = getComputedStyle(at)
      // A `display: contents` wrapper draws no box, so its overflow clips nothing.
      if (style.display === 'contents') continue
      const box = at.getBoundingClientRect()
      if ((box.width <= 1 || box.height <= 1) && style.overflow !== 'visible') return true
    }
    return false
  }
  // A closed `details` paints only its summary: the rest of its content has boxes but no pixels, unless the page
  // shows it through `::details-content` (a rail on a wide layout).
  const closed = (el: Element): boolean => {
    for (
      let at = el.parentElement, from: Element = el;
      at !== null && at !== root;
      from = at, at = at.parentElement
    )
      if (
        at.tagName === 'DETAILS' &&
        !at.hasAttribute('open') &&
        from.tagName !== 'SUMMARY' &&
        getComputedStyle(at, '::details-content').contentVisibility !== 'visible'
      )
        return true
    return false
  }
  const insideChart = (el: Element, chartSelector = CHART): boolean => {
    const chart = el.closest(chartSelector)
    return chart !== null && chart !== root && root.contains(chart)
  }
  const painted: [number, number][] = []
  const nested: Reading['nested'] = []
  // A nested surface's index in `nested`, by element: its ancestors come first in document order.
  const at = new Map<Element, number>()
  const boxes: DOMRect[] = []
  // The nearest ancestor that is itself a nested surface (null: it sits on the anchor).
  const parentOf = (el: Element): number | null => {
    for (let n = el.parentElement; n && n !== root; n = n.parentElement) {
      const i = at.get(n)
      if (i !== undefined) return i
    }
    return null
  }
  const small: string[] = []
  // Boxes that clip their x axis around content wider than they are; which of them cut text is read after the walk.
  const UNCUT = 'code, pre, svg, [inert], [aria-hidden="true"], [data-shot-cut]'
  const clipping: Element[] = []
  const words: { el: Element; r: { left: number; top: number; right: number; bottom: number } }[] =
    []
  // The pictures: an image, canvas or video, an svg outside a chart, and the site pictures a page tags.
  const pictures: {
    el: Element
    r: { left: number; top: number; right: number; bottom: number }
  }[] = []
  const PHONE = '[data-slot="site-phone-frame"]'
  const PICTURE = `img, canvas, video, svg, [data-slot="site-window"], ${PHONE}, [data-slot="site-transcript"], [data-slot="site-picture"], [data-slot="code-block"], [data-shot-picture]`
  // The track of a segmented control (a `Tabs` segment list, `Segmented`) is the control's own surface: it keeps the control radius.
  const TRACK = '[data-slot="tabs-list"], [data-slot="segmented"]'
  const control =
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"]'
  const range = document.createRange()
  let textRuns = 0
  const CLIPPING = /^(hidden|clip|auto|scroll)$/
  // The box a text node can show in. Overflow clips a box only from the ancestors that contain its containing block:
  // an absolutely positioned box is cut by none below its containing block, a fixed one by no overflow at all.
  // `own: false` leaves out the element's own overflow, so its border box stays whole.
  const clipChain = (
    el: Element,
    own = true,
  ): { left: number; top: number; right: number; bottom: number } => {
    const box = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity }
    let from: Element | 'none' | null = null
    for (let n: Element | null = el; n; n = n.parentElement) {
      const s = getComputedStyle(n)
      const reached = from === null || from === n
      if (from === n) from = null
      if (reached && s.display !== 'contents' && (own || n !== el)) {
        const r = n.getBoundingClientRect()
        if (CLIPPING.test(s.overflowX)) {
          box.left = Math.max(box.left, r.left + (px(s.borderLeftWidth) || 0))
          box.right = Math.min(box.right, r.right - (px(s.borderRightWidth) || 0))
        }
        if (CLIPPING.test(s.overflowY)) {
          box.top = Math.max(box.top, r.top + (px(s.borderTopWidth) || 0))
          box.bottom = Math.min(box.bottom, r.bottom - (px(s.borderBottomWidth) || 0))
        }
      }
      if (from === null && s.position === 'fixed') from = 'none'
      if (from === null && s.position === 'absolute') {
        from = 'none'
        for (let p: Element | null = n.parentElement; p; p = p.parentElement)
          if (getComputedStyle(p).position !== 'static') {
            from = p
            break
          }
      }
    }
    return box
  }
  // The controls a tap can land on, each by the part of its border box that shows.
  const targets: {
    el: Element
    r: { left: number; top: number; right: number; bottom: number }
    stuck: boolean
    stretched: boolean
  }[] = []
  const anyUp = (el: Element, test: (s: CSSStyleDeclaration) => boolean): boolean => {
    for (let n: Element | null = el; n; n = n.parentElement)
      if (test(getComputedStyle(n))) return true
    return false
  }
  for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
    const s = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    if (!shown(s) || r.width === 0) continue
    if (excluded(el)) {
      painted.push([r.top, r.bottom])
      continue
    }
    if (el.matches(PICTURE) && !insideChart(el) && !closed(el)) {
      // Cut to what shows, as a text box is: a picture in a scroller is no overhang of its tile.
      const chain = clipChain(el)
      const box = {
        left: Math.max(r.left, chain.left),
        top: Math.max(r.top, chain.top),
        right: Math.min(r.right, chain.right),
        bottom: Math.min(r.bottom, chain.bottom),
      }
      if (box.right > box.left && box.bottom > box.top) pictures.push({ el, r: box })
    }
    const hasBg = fills(s)
    const hasBorder = edges(s, 'border', '-width').some((w) => w > 0)
    // A box under 16 px each way is a mark (a legend swatch, a status dot), not a surface that nests: its radius
    // is the mark's own shape, so it is neither stepped against its parent nor held to the radius scale.
    const mark = (r.width < 16 && r.height < 16) || insideChart(el, '[data-slot="spark-plot"]')
    // A phone frame is a picture of hardware: its body and its screen (the body's only child) keep the device's own corners.
    const device = el.matches(PHONE) || !!el.parentElement?.matches(PHONE)
    if (el !== root && (hasBg || hasBorder) && !mark && nested.length < 60) {
      const parent = parentOf(el)
      const host = (boxes[parent ?? -1] ?? rect) as DOMRect
      // The two top-left corners lie on each other (a title bar in its frame, within a 1 px border).
      const flush = Math.abs(r.left - host.left) <= 1.5 && Math.abs(r.top - host.top) <= 1.5
      at.set(el, nested.length)
      boxes.push(r)
      nested.push({
        path: pathOf(el),
        parent,
        ...(flush && { flush: true as const }),
        radius: { value: s.borderTopLeftRadius, width: px(r.width), height: px(r.height) },
        padding: sides(s),
        // A control keeps the control radius wherever it sits: it is held to the scale, never stepped against its parent.
        ...(el.matches(`${control}, [role="combobox"], ${TRACK}`) && { control: true as const }),
        ...(device && { device: true as const }),
      })
    }
    // Only boxes smaller than the anchor count (wrappers are layout); a pseudo fill is paint (Skeleton) only if it covers its host.
    const pseudo = ['::before', '::after'].some((p) => {
      const ps = getComputedStyle(el, p)
      return (
        fills(ps) &&
        [px(ps.width) - r.width, px(ps.height) - r.height].every((d) => Math.abs(d) <= 2)
      )
    })
    if (
      el !== root &&
      !closed(el) &&
      (/^(svg|img|canvas|video|input|textarea)$/i.test(el.tagName) ||
        ((hasBg || hasBorder || pseudo) && r.height < rect.height * 0.9))
    ) {
      painted.push([r.top, r.bottom])
    }
    // Text no one sees: a 1 px box, or one inside a 1 px clip (`sr-only`: a chart's or a rail's screen-reader table).
    const clipped = r.width <= 1 || r.height <= 1 || unseen(el) || closed(el)
    if (
      (/^(hidden|clip)$/.test(s.overflowX) ||
        (s.textOverflow === 'ellipsis' && s.overflowX !== 'visible')) &&
      el.scrollWidth - el.clientWidth > 1 &&
      el.clientWidth > 1 &&
      !clipped &&
      !el.closest(UNCUT) &&
      !anyUp(el, (a) => a.opacity === '0')
    )
      clipping.push(el)
    if (el.matches(control) && s.display !== 'inline' && !clipped && !el.closest('label')) {
      // WCAG 2.5.8: a control is at least 24 px each way. Its target is its box unioned with the invisible `::after`
      // overlay the parts draw to reach the floor (checkbox, radio, switch, stepper), centred on the box and so
      // only ever larger, when the control is positioned (its own containing block); a hidden overlay (`display: none`)
      // or one anchored to an ancestor leaves the box itself.
      const after = getComputedStyle(el, '::after')
      const overlay =
        after.content !== 'none' &&
        shown(after) &&
        after.position === 'absolute' &&
        s.position !== 'static'
      const [w, h] = [
        Math.max(r.width, overlay ? px(after.width) || 0 : 0),
        Math.max(r.height, overlay ? px(after.height) || 0 : 0),
      ]
      if (w < 24 || h < 24) small.push(`${pathOf(el)} ${px(w)}x${px(h)}`)
    }
    // A `button` stays in at tabindex -1 (a stepper's): a tap still lands on it. An inline link's box spans its wrapped lines.
    if (
      el.matches(control) &&
      s.display !== 'inline' &&
      s.pointerEvents !== 'none' &&
      !clipped &&
      // A calendar's empty hour is the ground its events are drawn over.
      !el.matches('[data-slot="schedule-slot"]') &&
      !(el.getAttribute('tabindex') === '-1' && el.tagName !== 'BUTTON') &&
      !el.closest('[aria-hidden="true"]') &&
      !anyUp(el, (a) => a.opacity === '0')
    ) {
      const chain = clipChain(el, false)
      const box = {
        left: Math.max(r.left, chain.left),
        top: Math.max(r.top, chain.top),
        right: Math.min(r.right, chain.right),
        bottom: Math.min(r.bottom, chain.bottom),
      }
      if (box.right > box.left && box.bottom > box.top)
        targets.push({
          el,
          r: box,
          stuck: anyUp(el, (a) => a.position === 'fixed' || a.position === 'sticky'),
          // A link or button laid over its whole surface (a clickable card), with the other actions on top of it.
          stretched: s.position === 'absolute' && el.matches('a[href], button'),
        })
    }
    const text = Array.from(el.childNodes).filter(
      (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
    )
    if (text.length === 0) continue
    // The type ladder is the component's own: the text a nested chart draws (ticks, legend, labels: the
    // engine's micro scale) and text no one sees (the chart's screen-reader summary, 1 px clipped) are not rungs of it.
    // A figure slot's own numeral (`data-basalt-figure`: a hero figure, a strip stat, a tile count) is a rung of the
    // figure ladder; its unit and label are text. Image glyphs (`role="img"`: initials) and a `Kbd` cap's are marks.
    if (!clipped && !insideChart(el) && el.closest('[role="img"], [data-slot="kbd"]') === null)
      (el.matches('[data-basalt-figure]') ? figureSizes : fontSizes).add(px(s.fontSize))
    const chain = clipChain(el)
    for (const node of text) {
      range.selectNodeContents(node)
      const tr = range.getBoundingClientRect()
      if (!closed(el)) painted.push([tr.top, tr.bottom])
      // One box a line: the box around a wrapped inline run covers its neighbours' words though none touch.
      // Capped by text node that shows, not by line: a long page of wrapped paragraphs is read as far as a short
      // one, and hidden text takes none of the budget.
      if (textRuns >= 150) continue
      const before = words.length
      const lines = Array.from(range.getClientRects())
      for (const line of lines.length > 0 ? lines : [tr]) {
        const visible = {
          left: Math.max(line.left, chain.left),
          top: Math.max(line.top, chain.top),
          right: Math.min(line.right, chain.right),
          bottom: Math.min(line.bottom, chain.bottom),
        }
        const seen = visible.right > visible.left && visible.bottom > visible.top
        if (!clipped && seen) words.push({ el, r: visible })
      }
      if (words.length > before) textRuns += 1
    }
  }

  // overlap: two text boxes that cover each other by more than a hairline.
  const overlaps: string[] = []
  for (const [i, a] of words.entries()) {
    for (const b of words.slice(i + 1)) {
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
      const pair = w > 2 && h > 2 ? `${pathOf(a.el)} × ${pathOf(b.el)}` : undefined
      if (pair && overlaps.length < 10 && !overlaps.includes(pair)) overlaps.push(pair)
    }
  }

  // controlOverlaps: two controls whose boxes cover each other, so a tap aimed at one lands on the other. A control
  // lying wholly inside a field (an adornment) or inside a stretched one is meant to; a pinned bar passes over rows.
  const controlOverlaps: string[] = []
  const named = (el: Element): string => {
    const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)
    return name ? `${pathOf(el)} "${name}"` : pathOf(el)
  }
  const holds = (outer: (typeof targets)[number], inner: (typeof targets)[number]): boolean =>
    (outer.stretched || outer.el.matches('input, textarea')) &&
    inner.r.left >= outer.r.left &&
    inner.r.top >= outer.r.top &&
    inner.r.right <= outer.r.right &&
    inner.r.bottom <= outer.r.bottom
  for (const [i, a] of targets.entries()) {
    for (const b of targets.slice(i + 1)) {
      if (a.stuck !== b.stuck || a.el.contains(b.el) || b.el.contains(a.el)) continue
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
      if (w <= 2 || h <= 2 || holds(a, b) || holds(b, a)) continue
      const pair = `${named(a.el)} × ${named(b.el)}`
      if (controlOverlaps.length < 10 && !controlOverlaps.includes(pair)) controlOverlaps.push(pair)
    }
  }

  // coveredText: a picture first in paint order at the centre of its overlap with a text box covers that text.
  const coveredText: string[] = []
  for (const pic of pictures) {
    for (const a of words) {
      if (pic.el.contains(a.el) || a.el.contains(pic.el)) continue
      const [left, right] = [Math.max(pic.r.left, a.r.left), Math.min(pic.r.right, a.r.right)]
      const [top, bottom] = [Math.max(pic.r.top, a.r.top), Math.min(pic.r.bottom, a.r.bottom)]
      if (right - left <= 2 || bottom - top <= 2) continue
      const hits = document.elementsFromPoint((left + right) / 2, (top + bottom) / 2)
      // An svg's own box is hit where it draws nothing (a line layered over another svg's labels): only its shapes,
      // or a background of its own, cover.
      const over = hits.findIndex(
        (h) =>
          pic.el.contains(h) && !(h.tagName.toLowerCase() === 'svg' && !fills(getComputedStyle(h))),
      )
      const under = hits.indexOf(a.el)
      if (over === -1 || under === -1 || over > under) continue
      const pair = `${pathOf(a.el)} under ${pathOf(pic.el)}`
      if (coveredText.length < 10 && !coveredText.includes(pair)) coveredText.push(pair)
    }
  }

  // leavingTile: a text box or a picture that runs past the nearest nested surface around it (else the anchor), when that
  // surface does not clip and nothing between them is placed on purpose (absolute or fixed).
  const leavingTile: string[] = []
  const tileOf = (el: Element): Element => {
    let n = el.parentElement
    while (n && n !== root && !at.has(n)) n = n.parentElement
    return n ?? root
  }
  const placed = (el: Element, tile: Element): boolean => {
    for (let n: Element | null = el; n && n !== tile; n = n.parentElement) {
      const position = getComputedStyle(n).position
      if (position === 'absolute' || position === 'fixed') return true
    }
    return false
  }
  const leaves = (
    el: Element,
    r: { left: number; top: number; right: number; bottom: number },
  ): void => {
    const tile = tileOf(el)
    const s = getComputedStyle(tile)
    if (s.overflowX !== 'visible' || s.overflowY !== 'visible' || placed(el, tile)) return
    const t = tile.getBoundingClientRect()
    const sides = {
      top: t.top - r.top,
      right: r.right - t.right,
      bottom: r.bottom - t.bottom,
      left: t.left - r.left,
    }
    let side: keyof typeof sides = 'top'
    for (const k of Object.keys(sides) as (keyof typeof sides)[])
      if (sides[k] > sides[side]) side = k
    const by = Math.round(sides[side])
    const line = `${pathOf(el)} leaves ${pathOf(tile)} by ${by} px ${side}`
    if (by > 2 && leavingTile.length < 10 && !leavingTile.includes(line)) leavingTile.push(line)
  }
  for (const a of words) leaves(a.el, a.r)
  for (const pic of pictures) leaves(pic.el, pic.r)

  // cutText: the innermost clipping box with a text run past one of its sides. A clipped decoration (a glow, a picture)
  // cuts no word; a scroller between the two keeps its text reachable.
  const cutText: string[] = []
  // A box out of the flow (a control's 44 px `::after` hit area, a stretched link) widens `scrollWidth` and is no word.
  const outOfFlow = (box: Element): boolean =>
    [box, ...Array.from(box.querySelectorAll('*'))].some((el) =>
      [null, '::before', '::after'].some((pseudo) => {
        if (pseudo === null && el === box) return false
        const s = getComputedStyle(el, pseudo)
        if (pseudo !== null && (s.content === 'none' || s.content === 'normal')) return false
        return shown(s) && (s.position === 'absolute' || s.position === 'fixed')
      }),
    )
  const cuts = clipping.filter((box) => {
    // An ellipsis over words is a cut whatever overflowed, a pseudo-element's unit too, unless an out-of-flow box
    // may be what overflowed: then the words decide, at the content edge the ellipsis sets in at.
    // A figure's ellipsis is craft-6/cut-figure's, read for the whole page.
    const style = getComputedStyle(box)
    const ellipsis = style.textOverflow === 'ellipsis' && !!box.textContent?.trim()
    if (ellipsis && box.closest('[data-basalt-figure]') !== null) return false
    if (ellipsis && !outOfFlow(box)) return true
    const b = box.getBoundingClientRect()
    const r = {
      left:
        b.left + (ellipsis ? (px(style.borderLeftWidth) || 0) + (px(style.paddingLeft) || 0) : 0),
      right:
        b.right -
        (ellipsis ? (px(style.borderRightWidth) || 0) + (px(style.paddingRight) || 0) : 0),
    }
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const holder = node.parentElement
      if (!node.textContent?.trim() || !holder) continue
      const s = getComputedStyle(holder)
      const h = holder.getBoundingClientRect()
      if (!shown(s) || excluded(holder) || holder.closest(UNCUT) || unseen(holder)) continue
      if (s.display !== 'inline' && (h.width <= 1 || h.height <= 1)) continue
      let scrolls = false
      for (let n: Element | null = holder; n && n !== box; n = n.parentElement)
        if (/^(auto|scroll)$/.test(getComputedStyle(n).overflowX)) scrolls = true
      if (scrolls) continue
      range.selectNodeContents(node)
      const t = range.getBoundingClientRect()
      // Text wholly outside the box is hidden (a drawer off screen), not cut; past an ellipsis edge it is cut. An inline
      // holder's box counts too: what a pseudo-element draws (a figure's unit) is in no text range.
      const past = (b: DOMRect): boolean => b.right - r.right > 1 || r.left - b.left > 1
      if (t.width <= 0 || t.right <= r.left || (!ellipsis && t.left >= r.right)) continue
      if (past(t) || (holder !== box && s.display.startsWith('inline') && past(h))) return true
    }
    return false
  })
  for (const box of cuts) {
    if (cuts.some((o) => o !== box && box.contains(o)) || cutText.length >= 20) continue
    const said = (box.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)
    cutText.push(`${pathOf(box)} "${said}" by ${box.scrollWidth - box.clientWidth} px`)
  }

  // emptyTiles and loneTiles: a grid of four or more children. A tile is a painted child at least 120 px high; a box
  // with a fill, a border or a shadow counts as painted inside it, with children too (a drawn card back).
  const paints = (el: Element, s: CSSStyleDeclaration): boolean =>
    fills(s) ||
    s.backgroundImage !== 'none' ||
    s.boxShadow !== 'none' ||
    edges(s, 'border', '-width').some((w) => w > 0) ||
    ['::before', '::after'].some((p) => fills(getComputedStyle(el, p)))
  const emptiest = (tile: Element, box: DOMRect): number => {
    const spans: [number, number][] = []
    for (const el of [tile, ...Array.from(tile.querySelectorAll('*'))]) {
      const s = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      if (!shown(s) || r.width <= 1 || r.height <= 1 || closed(el) || unseen(el)) continue
      // A box nearly the tile's height is the tile's own face, not content.
      const solid =
        excluded(el) ||
        /^(svg|img|canvas|video|input|textarea|select)$/i.test(el.tagName) ||
        el.matches(PICTURE) ||
        (el !== tile && r.height < box.height * 0.9 && paints(el, s))
      if (solid) spans.push([r.top, r.bottom])
      for (const node of el.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue
        range.selectNodeContents(node)
        const t = range.getBoundingClientRect()
        spans.push([t.top, t.bottom])
      }
    }
    let cursor = box.top
    let longest = 0
    for (const [a, b] of spans.toSorted((x, y) => x[0] - y[0])) {
      longest = Math.max(longest, Math.min(a, box.bottom) - cursor)
      cursor = Math.max(cursor, Math.min(b, box.bottom))
    }
    return Math.max(longest, box.bottom - cursor)
  }
  const emptyTiles: string[] = []
  const loneTiles: string[] = []
  for (const grid of [root, ...Array.from(root.querySelectorAll('*'))]) {
    const s = getComputedStyle(grid)
    if (!shown(s) || !/^(inline-)?grid$/.test(s.display)) continue
    if (excluded(grid) || closed(grid) || grid.closest('svg, [aria-hidden="true"]')) continue
    const items = Array.from(grid.children).flatMap((el) => {
      const style = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      const out = style.position === 'absolute' || style.position === 'fixed'
      return !out && shown(style) && r.width > 0 && r.height > 0 ? [{ el, style, r }] : []
    })
    if (items.length < 4) continue
    const tiles = items.filter((i) => i.r.height >= 120 && paints(i.el, i.style))
    if (tiles.length === 0) continue
    for (const { el, style, r } of tiles) {
      // A picture, or a tile painted with one, is full by itself.
      if (el.matches(PICTURE) || style.backgroundImage.includes('url(')) continue
      const run = emptiest(el, r)
      if (run <= 60 || run / r.height < 0.4 || emptyTiles.length >= 20) continue
      emptyTiles.push(
        `${pathOf(el)} ${Math.round((run / r.height) * 100)}% of ${Math.round(r.height)} px`,
      )
    }
    if (new Set(items.map((i) => Math.round(i.r.left))).size < 2) continue
    // The last row starts with the lowest child; a taller neighbour that spans into it fills it too.
    const lastTop = Math.max(...items.map((i) => i.r.top))
    const last = items.filter((i) => i.r.bottom > lastTop + 2)
    // The width the items take over all rows: fixed tracks may leave the grid's own box wider.
    const width = Math.max(...items.map((i) => i.r.right)) - Math.min(...items.map((i) => i.r.left))
    const filled =
      last.reduce((sum, i) => sum + i.r.width, 0) + (last.length - 1) * (px(s.columnGap) || 0)
    if (filled / width < 0.6 && loneTiles.length < 10)
      loneTiles.push(`${pathOf(grid)} last row fills ${Math.round((filled / width) * 100)}%`)
  }

  // Columns the table plan hides without a word: a header the tier CSS removed from a table that is a table, and a
  // column no phone card shows. The ids come from `data-col`; the table is named by its caption.
  const hiddenColumns: string[] = []
  const cardLeftColumns: string[] = []
  for (const table of Array.from(root.querySelectorAll('[data-slot="table-root"]'))) {
    if (excluded(table)) continue
    const below = table.getAttribute('data-below')
    const phone = table.getAttribute('data-phone')
    const cards =
      phone !== 'scroll' &&
      (below === 'always' || table.getBoundingClientRect().width < Number(below))
    const label = table.querySelector('[data-slot="table-caption"]')?.textContent?.trim() || 'table'
    for (const th of Array.from(table.querySelectorAll('thead th[data-col]'))) {
      const name = `${label}: ${th.getAttribute('data-col')}`
      if (cards) {
        if (th.hasAttribute('data-card-left')) cardLeftColumns.push(name)
      } else if (getComputedStyle(th).display === 'none') hiddenColumns.push(name)
    }
  }

  // Frames that draw their empty phase in the rest shot. The DOM cannot tell an honest empty from one drawn over
  // loaded data, so the reading names the frame and the finding says both causes.
  const emptyAtRest: string[] = []
  for (const el of [root, ...Array.from(root.querySelectorAll('[data-phase]'))]) {
    if (el.getAttribute('data-phase') !== 'empty' || excluded(el)) continue
    const named =
      `${el.getAttribute('data-slot') ?? el.tagName.toLowerCase()} ${el.getAttribute('aria-label') ?? ''}`.trim()
    if (!emptyAtRest.includes(named)) emptyAtRest.push(named)
  }

  // emptyRatio: the largest vertical run (edges included) with nothing painted in it.
  // A `data-shot-short` box (a reading pane holding one short document) counts as filled here and in no other check.
  const declared = [root, ...Array.from(root.querySelectorAll('[data-shot-short]'))]
    .filter((el) => el.getAttribute('data-shot-short')?.trim() && shown(getComputedStyle(el)))
    .map((el): [number, number] => {
      const r = el.getBoundingClientRect()
      return [r.top, r.bottom]
    })
  const { top, bottom } = rect
  let cursor = top
  let longest = 0
  for (const [a, b] of [...painted, ...declared].toSorted((x, y) => x[0] - y[0])) {
    longest = Math.max(longest, Math.min(a, bottom) - cursor)
    cursor = Math.max(cursor, Math.min(b, bottom))
  }
  longest = Math.max(longest, bottom - cursor)
  const emptyRatio =
    rect.height > 0 ? Math.round((Math.max(longest, 0) / rect.height) * 1000) / 1000 : 1

  return {
    box: { width: px(rect.width), height: px(rect.height) },
    at: { left: px(rect.left + scrolled.left), top: px(rect.top + scrolled.top) },
    padding: sides(cs),
    gap,
    radius: { value: cs.borderTopLeftRadius, width: px(rect.width), height: px(rect.height) },
    borderWidth: Math.max(...edges(cs, 'border', '-width')),
    fontSizes: [...fontSizes].toSorted((a, b) => a - b),
    figureSizes: [...figureSizes].toSorted((a, b) => a - b),
    nested,
    emptyRatio,
    small,
    overlaps,
    controlOverlaps,
    coveredText,
    leavingTile,
    cutText,
    emptyTiles,
    loneTiles,
    hiddenColumns,
    cardLeftColumns,
    emptyAtRest,
  }
}
