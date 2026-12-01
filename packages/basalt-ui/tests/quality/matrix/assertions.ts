/**
 * The matrix assertions that are not `quality.*` exports (quality-contract section 4): forced
 * colors, fit on worst-case data, reduced motion and the two carried effective-hit-box checks.
 * Each throws an `Error` naming the offending elements, like the exports do, so one offender
 * fixture per assertion can prove it fails (`offenders.test.ts`).
 */
import type { Page } from 'playwright-core'
import { quality } from '../../../src/testing/quality'
import type { PageLike } from '../../../src/testing/quality'

/** Slots that draw no frame of their own, so forced colors has nothing to keep. */
const FRAMELESS = new Set([
  'separator',
  'skeleton',
  'swatch',
  'ring',
  'progress',
  'meter',
  'spinner',
  'scroll-area',
  'virtual-list',
  'tabs',
  'tabs-list',
  'table',
  'table-body',
  'table-header',
  'table-row',
  'table-cell',
  'table-head',
  'toolbar',
  'toolbar-group',
  'field',
  'fieldset',
  'form',
])

/** Source of the in-page "visually hidden" test (`sr-only`: a 1px absolutely placed box), shared by every evaluate below. */
const VISUALLY_HIDDEN = `(el) => {
  const s = getComputedStyle(el)
  if (s.position !== 'absolute' && s.position !== 'fixed') return false
  return s.clip === 'rect(0px, 0px, 0px, 0px)' || /inset\\(50%\\)/.test(s.clipPath) || (parseFloat(s.width) <= 1 && parseFloat(s.height) <= 1)
}`

function fail(name: string, lines: readonly string[]): never {
  throw new Error(
    `${name}:\n  ${lines.slice(0, 8).join('\n  ')}${lines.length > 8 ? `\n  ... ${lines.length - 8} more` : ''}`,
  )
}

/**
 * Forced colors drop `box-shadow` and background color. A surface or control whose frame in
 * normal rendering is a shadow ring (no border) must keep a border or outline when
 * `forced-colors: active`, or its edge vanishes.
 */
export async function forcedColors(page: Page): Promise<void> {
  const candidates = await page.evaluate(
    ([frameless, hiddenSource]: [string[], string]) => {
      const hidden = new Function(`return (${hiddenSource})`)() as (e: Element) => boolean
      const found: { index: number; label: string }[] = []
      document.querySelectorAll<HTMLElement>('[data-slot]').forEach((el, index) => {
        const slot = el.getAttribute('data-slot') ?? ''
        if (frameless.includes(slot)) return
        const r = el.getBoundingClientRect()
        if (r.width < 8 || r.height < 8 || hidden(el)) return
        const s = getComputedStyle(el)
        if (s.visibility === 'hidden') return
        const border = ['Top', 'Right', 'Bottom', 'Left'].some(
          (side) =>
            parseFloat(s.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0 &&
            s.getPropertyValue(`border-${side.toLowerCase()}-style`) !== 'none',
        )
        if (border) return
        if (s.boxShadow === 'none') return
        el.setAttribute('data-quality-fc', String(index))
        found.push({
          index,
          label: `[${slot}] ${el.tagName.toLowerCase()} ${Math.round(r.width)}x${Math.round(r.height)}`,
        })
      })
      return found
    },
    [[...FRAMELESS], VISUALLY_HIDDEN] as [string[], string],
  )
  await page.emulateMedia({ forcedColors: 'active' })
  try {
    const vanished = await page.evaluate((list: { index: number; label: string }[]) => {
      const lost: string[] = []
      for (const { index, label } of list) {
        const el = document.querySelector<HTMLElement>(`[data-quality-fc="${index}"]`)
        if (el === null) continue
        const s = getComputedStyle(el)
        const border = ['top', 'right', 'bottom', 'left'].some(
          (side) =>
            parseFloat(s.getPropertyValue(`border-${side}-width`)) > 0 &&
            s.getPropertyValue(`border-${side}-style`) !== 'none',
        )
        const outline = parseFloat(s.outlineWidth) > 0 && s.outlineStyle !== 'none'
        if (!border && !outline) lost.push(label)
      }
      return lost
    }, candidates)
    if (vanished.length > 0) fail('forcedColors: the frame vanishes under forced-colors', vanished)
  } finally {
    await page.emulateMedia({ forcedColors: 'none' })
    await page.evaluate(() => {
      document
        .querySelectorAll('[data-quality-fc]')
        .forEach((el) => el.removeAttribute('data-quality-fc'))
    })
  }
}

/**
 * Fit: no text-bearing element holds more content than its box without saying so. A scrollport
 * (`overflow: auto|scroll`) and an ellipsis rule are both a statement; a silent clip or spill is not.
 */
export async function fit(page: Page): Promise<void> {
  const overflowing = await page.evaluate((hiddenSource: string) => {
    const hidden = new Function(`return (${hiddenSource})`)() as (e: Element) => boolean
    const lines: string[] = []
    for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
      const hasText = Array.from(el.childNodes).some(
        (n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '',
      )
      if (!hasText) continue
      const s = getComputedStyle(el)
      if (s.display === 'inline' || s.display === 'contents' || s.visibility === 'hidden') continue
      if (hidden(el)) continue
      if (s.overflowX === 'auto' || s.overflowX === 'scroll') continue
      if (el.clientWidth === 0 || el.scrollWidth <= el.clientWidth + 1) continue
      if (s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none') continue
      const slot = el.getAttribute('data-slot')
      lines.push(
        `${el.tagName.toLowerCase()}${slot ? `[${slot}]` : ''} "${(el.textContent ?? '').trim().slice(0, 28)}" content ${el.scrollWidth}px in ${el.clientWidth}px`,
      )
    }
    return lines
  }, VISUALLY_HIDDEN)
  if (overflowing.length > 0) fail('fit: text overflows its box with no ellipsis rule', overflowing)
}

/**
 * Labels, for a cell in a shipped language (`builtins` are that pack's strings): no built-in word is
 * cut by a box that does not scroll (an ellipsis cuts too: a translation must fit), and no built-in
 * word's drawn lines lie over other text of the same layer. Returns the built-in texts it read, so
 * the cell can fail when the pack never reached the page.
 */
export async function labels(page: Page, builtins: readonly string[]): Promise<number> {
  const { cut, over, read } = await page.evaluate(
    ([words, hiddenSource]: [string[], string]) => {
      const hidden = new Function(`return (${hiddenSource})`)() as (e: Element) => boolean
      const known = new Set(words)
      type Box = { left: number; top: number; right: number; bottom: number }
      type Line = { el: Element; layer: Element | null; box: Box; text: string; builtin: boolean }
      const cut: string[] = []
      const lines: Line[] = []
      let read = 0
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      const range = document.createRange()
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        const text = (node.textContent ?? '').trim()
        const el = node.parentElement
        if (text === '' || el === null) continue
        if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
        let layer: Element | null = null
        let unseen = false
        for (let a: Element | null = el; a !== null && !unseen; a = a.parentElement) {
          if (hidden(a)) unseen = true
          const position = getComputedStyle(a).position
          if (layer === null && (position === 'fixed' || position === 'sticky')) layer = a
        }
        if (unseen) continue
        range.selectNodeContents(node)
        const rects = [...range.getClientRects()].filter(
          (r) => r.width > 1 && r.height > 1 && r.right > 0 && r.left < window.innerWidth,
        )
        if (rects.length === 0) continue
        const builtin = known.has(text)
        if (builtin) read++
        const name = `${el.tagName.toLowerCase()} "${text.slice(0, 32)}"`
        // The part of each line a reader sees: clipped by every box that hides or scrolls its overflow.
        let seen: Box[] = rects.map((r) => ({
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
        }))
        let scrollsX = false
        let scrollsY = false
        let isCut = false
        for (let a: Element | null = el; a !== null && a !== document.body; a = a.parentElement) {
          const style = getComputedStyle(a)
          if (style.display === 'inline' || style.display === 'contents') continue
          const box = a.getBoundingClientRect()
          const clipsX = style.overflowX !== 'visible'
          const clipsY = style.overflowY !== 'visible'
          if (builtin && !isCut) {
            const hidesX = style.overflowX === 'hidden' || style.overflowX === 'clip'
            const hidesY = style.overflowY === 'hidden' || style.overflowY === 'clip'
            // A box under a few px is a collapsed panel, which shows none of its words on purpose.
            if (hidesX && !scrollsX && box.width > 4)
              isCut = rects.some((r) => r.right > box.right + 1.5 || r.left < box.left - 1.5)
            if (!isCut && hidesY && !scrollsY && box.height > 4)
              isCut = rects.some((r) => r.bottom > box.bottom + 3 || r.top < box.top - 3)
            if (isCut) cut.push(`${name} in ${Math.round(box.width)}x${Math.round(box.height)}`)
          }
          scrollsX ||= style.overflowX === 'auto' || style.overflowX === 'scroll'
          scrollsY ||= style.overflowY === 'auto' || style.overflowY === 'scroll'
          seen = seen.map((r) => ({
            left: clipsX ? Math.max(r.left, box.left) : r.left,
            right: clipsX ? Math.min(r.right, box.right) : r.right,
            top: clipsY ? Math.max(r.top, box.top) : r.top,
            bottom: clipsY ? Math.min(r.bottom, box.bottom) : r.bottom,
          }))
        }
        for (const box of seen)
          if (box.right - box.left > 1 && box.bottom - box.top > 1)
            lines.push({ el, layer, box, text, builtin })
      }
      const over: string[] = []
      for (const a of lines) {
        if (!a.builtin) continue
        for (const b of lines) {
          if (a.el === b.el || a.layer !== b.layer) continue
          if (a.el.contains(b.el) || b.el.contains(a.el)) continue
          const dx = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left)
          const dy = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)
          const shorter = Math.min(a.box.bottom - a.box.top, b.box.bottom - b.box.top)
          // Half a line: neighbouring lines of tight leading share a few px of their line boxes.
          if (dx > 2 && dy > shorter / 2)
            over.push(`"${a.text.slice(0, 28)}" over "${b.text.slice(0, 28)}"`)
        }
      }
      return { cut, over: [...new Set(over)], read }
    },
    [[...builtins], VISUALLY_HIDDEN] as [string[], string],
  )
  const found = [...cut.map((c) => `cut: ${c}`), ...over.map((o) => `overlap: ${o}`)]
  if (found.length > 0) fail('labels: a built-in label is cut or overlapped', found)
  return read
}

/**
 * Reduced motion: under `prefers-reduced-motion: reduce`, with every dialog and sheet opener on the
 * page opened in turn, no animation is running once the frame settles.
 */
export async function reducedMotion(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  const running = async (): Promise<string[]> =>
    page.evaluate(async () => {
      await new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      )
      // Finite animations get their time; only one that never ends is a failure. An animation on a scroll or
      // view timeline (the article progress bar) is driven by the reader's own scrolling, never by the clock:
      // it is no autonomous motion for the preference to stop, and it is "running" for as long as the page is.
      const timed = (): Animation[] =>
        document.getAnimations().filter((a) => a.timeline === document.timeline)
      await Promise.race([
        Promise.all(timed().map((a) => a.finished.catch(() => undefined))),
        new Promise((done) => setTimeout(done, 400)),
      ])
      return timed().map(
        (a) =>
          `${a.constructor.name} ${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? ''}`,
      )
    })
  const all = await running()
  for (const slot of ['dialog-trigger', 'sheet-trigger']) {
    const trigger = page.locator(`[data-slot="${slot}"]:visible`).first()
    if ((await trigger.count()) === 0) continue
    await trigger.click()
    await page.waitForTimeout(150)
    all.push(...(await running()).map((a) => `${slot}: ${a}`))
    await page.keyboard.press('Escape')
    await page.waitForTimeout(100)
  }
  if (all.length > 0) fail('reducedMotion: animations run under prefers-reduced-motion', all)
}

const INTERACTIVE =
  'button, a[href], input:not([type="hidden"]), select, textarea, [role="switch"], [role="tab"], [role="checkbox"], [role="menuitem"]'

/**
 * The carried effective-hit-box floor (tests/layout/hit-floor.layout.test.ts): an element's own rect
 * unioned with its `[data-basalt-hit]::after`, capped by `--basalt-hit-gap` (`--basalt-hit-gap-block` on the block axis), is at least 24px on a fine
 * pointer and 44px on a coarse one. Inline prose links are exempt (WCAG 2.5.8 inline exception).
 */
export async function hitFloor(page: Page, pointer: 'fine' | 'coarse'): Promise<number> {
  const { short, checked } = await page.evaluate(
    ([selector, floor, hiddenSource]: [string, number, string]) => {
      const hidden = new Function(`return (${hiddenSource})`)() as (e: Element) => boolean
      const short: string[] = []
      let checked = 0
      for (const el of document.querySelectorAll<HTMLElement>(selector)) {
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        const style = getComputedStyle(el)
        if (style.visibility === 'hidden' || style.pointerEvents === 'none') continue
        if (el.matches('a[href]') && style.display === 'inline') continue
        if (hidden(el)) continue
        if (el instanceof HTMLInputElement) {
          const label = el.closest('label')
          if (label !== null) {
            const lr = label.getBoundingClientRect()
            if (lr.width >= floor && lr.height >= floor) continue
          }
          const host = el.closest<HTMLElement>('[data-basalt-hit]')
          if (host !== null && host !== el) {
            const hr = host.getBoundingClientRect()
            if (hr.width >= floor && hr.height >= floor) continue
          }
        }
        const after = getComputedStyle(el, '::after')
        const aw = parseFloat(after.width)
        const ah = parseFloat(after.height)
        const w = Math.max(r.width, Number.isNaN(aw) || after.content === 'none' ? 0 : aw)
        const h = Math.max(r.height, Number.isNaN(ah) || after.content === 'none' ? 0 : ah)
        // A text field cannot own a pseudo-element: its own box, the density's height, is its target (WCAG 2.5.8's 24 px).
        const textEntry =
          (el instanceof HTMLInputElement &&
            !['button', 'submit', 'reset', 'checkbox', 'radio', 'range'].includes(el.type)) ||
          el instanceof HTMLTextAreaElement ||
          el instanceof HTMLSelectElement ||
          // a combobox's closed box is a field: it keeps the density's height and holds an input of its own, so no `::after` can cover it
          ['combobox-input', 'autocomplete-input'].includes(el.getAttribute('data-slot') ?? '')
        const needFloor = textEntry ? Math.min(floor, 24) : floor
        const gap = parseFloat(style.getPropertyValue('--basalt-hit-gap')) || 0
        const gapBlock = parseFloat(style.getPropertyValue('--basalt-hit-gap-block')) || gap
        // A segmented option sits flush against its neighbours: it keeps its own width and reaches the floor in height.
        const flush = el.getAttribute('data-slot') === 'segmented-item'
        const needW = flush ? 0 : gap ? Math.min(floor, r.width + gap) : floor
        const needH = gapBlock ? Math.min(needFloor, r.height + gapBlock) : needFloor
        checked++
        if (w + 0.5 < needW || h + 0.5 < needH) {
          const slot = el.getAttribute('data-slot')
          short.push(
            `${el.tagName.toLowerCase()}${slot ? `[${slot}]` : ''} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 24)}" ${w.toFixed(0)}x${h.toFixed(0)} < ${needW.toFixed(0)}x${needH.toFixed(0)}`,
          )
        }
      }
      return { short, checked }
    },
    [INTERACTIVE, pointer === 'coarse' ? 44 : 24, VISUALLY_HIDDEN] as [string, number, string],
  )
  if (short.length > 0) fail(`hitFloor (${pointer}): target smaller than the floor`, short)
  return checked
}

/** The carried overlap check (tests/layout/hit-overlap.layout.test.ts): sibling hit overlays never cover each other. */
export async function hitOverlap(page: Page): Promise<number> {
  const { boxes } = await page.evaluate(() => {
    const selector = '[data-basalt-hit], [data-basalt-hit-scope] :is(button, a)'
    const list = [...document.querySelectorAll<HTMLElement>(selector)].flatMap((el, i) => {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return []
      const after = getComputedStyle(el, '::after')
      const w = parseFloat(after.width)
      const h = parseFloat(after.height)
      if (Number.isNaN(w) || Number.isNaN(h)) return []
      const cx = r.x + r.width / 2
      const cy = r.y + r.height / 2
      return [
        {
          id: `${i}:${el.tagName.toLowerCase()}[${el.getAttribute('data-slot') ?? ''}]`,
          left: cx - w / 2,
          top: cy - h / 2,
          right: cx + w / 2,
          bottom: cy + h / 2,
          el,
        },
      ]
    })
    const flat = list.filter(
      (a) => !list.some((b) => b !== a && (b.el.contains(a.el) || a.el.contains(b.el))),
    )
    return { boxes: flat.map(({ el: _el, ...rest }) => rest) }
  })
  const overlaps: string[] = []
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]
      const b = boxes[j]
      if (a === undefined || b === undefined) continue
      const dx = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      const dy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      if (dx > 0.5 && dy > 0.5)
        overlaps.push(`${a.id} x ${b.id} (${dx.toFixed(1)}x${dy.toFixed(1)})`)
    }
  }
  if (overlaps.length > 0) fail('hitOverlap: hit boxes overlap', overlaps)
  return boxes.length
}

/**
 * Two labels never draw over each other: the visible text boxes of two elements that hold their own
 * text, in the same layer (the nearest fixed, sticky, absolute or scrolling ancestor), may not
 * intersect by more than 2 px both ways. Run on the pseudo-locale, where a longer word is what pushes
 * one label into the next. A layer over another (a popover, sticky chrome, a mark on a bar) is not
 * compared, nor is text clipped away by its own box.
 */
export async function labelOverlap(page: Page): Promise<void> {
  const found = await page.evaluate((hiddenSource: string) => {
    const hidden = new Function(`return (${hiddenSource})`)() as (e: Element) => boolean
    type Box = { el: Element; text: string; layer: Element; rects: DOMRect[] }
    const layerOf = (el: Element): Element => {
      for (let at: Element | null = el; at && at !== document.body; at = at.parentElement) {
        const s = getComputedStyle(at)
        if (s.position === 'fixed' || s.position === 'sticky' || s.position === 'absolute')
          return at
        if (/auto|scroll|hidden|clip/.test(`${s.overflowX} ${s.overflowY}`) && at !== el) return at
      }
      return document.body
    }
    const boxes: Box[] = []
    for (const el of document.body.querySelectorAll('*')) {
      const nodes = Array.from(el.childNodes).filter(
        (n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '',
      )
      if (nodes.length === 0) continue
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      let masked = false
      for (let at: Element | null = el; at && !masked; at = at.parentElement) masked = hidden(at)
      if (masked) continue
      // What its own clipping box shows: a truncated word's hidden rest overlaps nothing.
      const own = el.getBoundingClientRect()
      const clips = getComputedStyle(el).overflowX !== 'visible'
      const rects = nodes.flatMap((node) => {
        const range = document.createRange()
        range.selectNodeContents(node)
        return Array.from(range.getClientRects(), (r) => {
          const left = clips ? Math.max(r.left, own.left) : r.left
          const right = clips ? Math.min(r.right, own.right) : r.right
          return new DOMRect(left, r.top, Math.max(0, right - left), r.height)
        }).filter((r) => r.width > 0 && r.height > 0)
      })
      if (rects.length > 0) {
        boxes.push({
          el,
          layer: layerOf(el),
          rects,
          text: (el.textContent ?? '').trim().slice(0, 28),
        })
      }
    }
    const lines: string[] = []
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) {
        if (a.layer !== b.layer || a.el.contains(b.el) || b.el.contains(a.el)) continue
        const hit = a.rects.some((one) =>
          b.rects.some(
            (two) =>
              Math.min(one.right, two.right) - Math.max(one.left, two.left) > 2 &&
              // Tight lines touch by their half-leading: only a real vertical overlap counts.
              Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) >
                Math.min(one.height, two.height) * 0.35,
          ),
        )
        if (hit) lines.push(`"${a.text}" x "${b.text}"`)
      }
    }
    return lines
  }, VISUALLY_HIDDEN)
  if (found.length > 0) fail('labelOverlap: two labels draw over each other', found)
}

/** Every assertion of one cell, in order. A route's failures are collected, never short-circuited. */
export interface CellOptions {
  pointer: 'fine' | 'coarse'
  /** Overflow sweeps resize the viewport; the sampled run keeps them (cheap) on every cell. */
  overlays?: boolean
  /** The pseudo-locale cell: longer words, so labels are also held apart. */
  pseudo?: boolean
}

type Step = { name: string; run: () => Promise<unknown> }

function cellSteps(page: Page, options: CellOptions): Step[] {
  const like: PageLike = page
  return [
    {
      name: 'axe',
      run: () =>
        quality.axe(like, {
          overlays:
            options.overlays === false
              ? []
              : ['dialog', 'sheet', 'popover', 'select', 'menu', 'toast'],
        }),
    },
    { name: 'ringWalk', run: () => quality.ringWalk(like) },
    { name: 'focusNotObscured', run: () => quality.focusNotObscured(like) },
    { name: 'textSpacing', run: () => quality.textSpacing(like) },
    { name: 'forcedColors', run: () => forcedColors(page) },
    { name: 'fit', run: () => fit(page) },
    ...(options.pseudo === true ? [{ name: 'labelOverlap', run: () => labelOverlap(page) }] : []),
    { name: 'reducedMotion', run: () => reducedMotion(page) },
    { name: 'hitFloor', run: () => hitFloor(page, options.pointer) },
    { name: 'hitOverlap', run: () => hitOverlap(page) },
    // Last, because it resizes the viewport. After its sweep, headless Chrome can deadlock the renderer's main
    // thread in a later hit test: `focusNotObscured`'s first `elementFromPoint` never returned and the cell ran
    // into its timeout (on a hosted runner 16 hangs in 7208 cells of two routes with the sweep first, none in 8435
    // with it last). The same stall left the ring walk reading a focus ring still at the start of its fade.
    { name: 'overflow', run: () => quality.overflow(like) },
  ]
}

/**
 * The layout checks of a language cell: a translation changes the length of words and nothing else,
 * so the cell asks only whether they fit. The overflow sweep stays last (see `cellSteps`).
 */
function languageSteps(page: Page, builtins: readonly string[], mustRead: boolean): Step[] {
  return [
    { name: 'fit', run: () => fit(page) },
    {
      name: 'labels',
      run: async () => {
        // A core page is known to show built-in words; a bare page (the sign-in forms) may show none.
        if ((await labels(page, builtins)) === 0 && mustRead)
          throw new Error('read no built-in string of the pack: the page is not in this language')
      },
    },
    { name: 'overflow', run: () => quality.overflow(page as PageLike) },
  ]
}

async function run(steps: readonly Step[]): Promise<string[]> {
  const failures: string[] = []
  for (const step of steps) {
    try {
      await step.run()
    } catch (error) {
      failures.push(`${step.name}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  return failures
}

/** Runs every step and returns the failures as `name: message`; an empty list is a pass. */
export const runCell = (page: Page, options: CellOptions): Promise<string[]> =>
  run(cellSteps(page, options))

export const runLanguageCell = (
  page: Page,
  builtins: readonly string[],
  mustRead: boolean,
): Promise<string[]> => run(languageSteps(page, builtins, mustRead))
