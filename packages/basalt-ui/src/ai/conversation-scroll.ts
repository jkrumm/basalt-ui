/**
 * Where a `Conversation` stands, in plain DOM: the arithmetic of holding a reader's place while
 * the content around it changes. The browser's own scroll anchoring is switched off on the scroller
 * and never relied on (WebKit has none), so every move is one of these.
 */

/** A message and how far its top is above the top of the view, in px; negative is below the top. */
export type ConversationPlace = { id: string; offset: number }

/** Marks a row that may be skipped out of view: it has had its real size. */
export const SIZED = 'data-sized'

let leaving: IntersectionObserver | undefined

/**
 * Lets `row` be skipped once it has been laid out and is out of view, counting with the height it
 * had. Skipped before, it would count with a guess and the scroll height would jump as the reader
 * scrolls. A row in view is left alone: switching it there would save nothing and move what he reads.
 */
export function skipWhenOut(row: HTMLElement): () => void {
  leaving ??= new IntersectionObserver((entries, observer) => {
    // Every height is read before the first style is written.
    const out = entries
      .filter((entry) => !entry.isIntersecting && entry.boundingClientRect.height > 0)
      .map(({ target, boundingClientRect }) => {
        const { paddingTop, paddingBottom } = getComputedStyle(target)
        const height =
          boundingClientRect.height - parseFloat(paddingTop) - parseFloat(paddingBottom)
        return { node: target as HTMLElement, height }
      })
    for (const { node, height } of out) {
      observer.unobserve(node)
      node.style.setProperty('--basalt-message-size', `${height}px`)
      node.setAttribute(SIZED, '')
    }
  })
  leaving.observe(row)
  return () => leaving?.unobserve(row)
}

/** How many rows get their real height in one step. */
const SIZE_STEP = 25
const waiting: HTMLElement[] = []

function sizeNext(): void {
  for (const row of waiting.splice(0, SIZE_STEP)) {
    row.removeAttribute(SIZED)
    skipWhenOut(row)
  }
  if (waiting.length > 0) afterPaint()
}

const afterPaint = (): void => {
  requestAnimationFrame(() => setTimeout(sizeNext, 0))
}

/**
 * For a row mounted far below the place a conversation opens at: skipped from the start with the
 * guessed height, so the place opens without laying out all that follows, then laid out a step at
 * a time. Its height changing there moves nothing he reads.
 */
export function sizeLater(row: HTMLElement): () => void {
  row.setAttribute(SIZED, '')
  if (waiting.push(row) === 1) afterPaint()
  return () => {
    const at = waiting.indexOf(row)
    if (at >= 0) waiting.splice(at, 1)
    leaving?.unobserve(row)
  }
}

/** The elements at the top of the view, deepest first, each with its distance from that edge. */
export type Held = readonly { node: Element; top: number }[]

/** Every row of a conversation carries its message's id in this attribute. */
export const ROW_ID = 'data-message-id'

export const rowId = (row: Element): string => row.getAttribute(ROW_ID) ?? ''

export const rowOf = (list: Element, id: string): Element | null =>
  list.querySelector(`:scope > [${ROW_ID}="${CSS.escape(id)}"]`)

/** The element inside a row that an app named with `data-anchor`. */
export const anchorOf = (list: Element, id: string): Element | null =>
  list.querySelector(`[data-anchor="${CSS.escape(id)}"]`)

/**
 * The line a conversation draws before the first thing that is new. A plain node and not React's:
 * it stands between elements the app rendered.
 */
export function newLine(): HTMLElement {
  const line = document.createElement('div')
  line.dataset['slot'] = 'ai-conversation-new'
  line.setAttribute('role', 'separator')
  line.className =
    'flex shrink-0 items-center gap-2 py-1 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border'
  return line
}

/** Stands `line` right before the element anchored `id`, or takes it away when there is none. */
export function drawLine(
  line: HTMLElement,
  list: Element,
  id: string | undefined,
  label: string,
): void {
  const anchor = id === undefined ? null : anchorOf(list, id)
  if (anchor === null) return line.remove()
  if (line.textContent !== label) {
    line.textContent = label
    line.setAttribute('aria-label', label)
  }
  if (line.nextSibling !== anchor) anchor.before(line)
}

export const edgeOf = (scroller: Element): number => scroller.getBoundingClientRect().top

export const gapOf = (scroller: Element): number =>
  scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight

/** The first row that reaches below the top of the view; a search by halves, rows stand in order. */
export function firstRow(list: Element, edge: number): Element | null {
  const rows = list.children
  let low = 0
  let high = rows.length - 1
  while (low < high) {
    const middle = (low + high) >> 1
    if (rows[middle]!.getBoundingClientRect().bottom > edge) high = middle
    else low = middle + 1
  }
  return rows[low] ?? null
}

/**
 * What the reader has at the top of the view: the row, then the first child that reaches into the
 * view, and so on down, until one starts inside it. Holding the deepest of them holds the line he
 * reads, also when something opens higher up in the same message.
 */
export function holdAt(list: Element, edge: number, view: number): Held {
  const row = firstRow(list, edge)
  if (row === null) return []
  // A row cut by the edge with the next one starting high in the view: hold the next one. The cut
  // row may only now get its height (a row that was skipped), and that has to open upwards.
  const next = row.nextElementSibling
  if (next !== null && row.getBoundingClientRect().top < edge) {
    const top = next.getBoundingClientRect().top - edge
    if (top < view / 2) return [{ node: next, top }]
  }
  const chain: { node: Element; top: number }[] = []
  let node: Element | undefined = row
  while (node !== undefined) {
    const top: number = node.getBoundingClientRect().top - edge
    chain.unshift({ node, top })
    if (top >= 0) break
    node = [...node.children].find((child) => {
      const box = child.getBoundingClientRect()
      return box.height > 1 && box.width > 1 && box.bottom > edge
    })
  }
  // What starts next below the edge comes first: an element cut by the edge may still grow (a row
  // that is only now laid out), and everything he reads stands after it.
  const [deepest] = chain
  if (deepest !== undefined && deepest.top < 0) {
    let at: Element = deepest.node
    while (at.nextElementSibling === null && at !== row) at = at.parentElement!
    const next = at.nextElementSibling
    if (next !== null) chain.unshift({ node: next, top: next.getBoundingClientRect().top - edge })
  }
  return chain
}

/** How far the view has to move for the held element to be where it was; 0 when none is left. */
export function drift(held: Held, edge: number): number {
  const still = held.find(({ node }) => node.isConnected)
  return still === undefined ? 0 : still.node.getBoundingClientRect().top - edge - still.top
}

/** Tells what an update of the messages brought: the ids added after the last one already known. */
export function appendedTo(before: readonly string[], after: readonly string[]): string[] {
  if (before.length === 0) return []
  const known = new Set(before)
  let from = after.length
  while (from > 0 && !known.has(after[from - 1]!)) from -= 1
  // Nothing known is left: another conversation, not new messages.
  return from === 0 ? [] : after.slice(from)
}
