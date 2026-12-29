import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import type { MenuEntry } from '../core/action'
import { cardMenuChunk } from '../core/card-menu-chunk'
import { cn } from '../core/cn'
import { AppLink } from '../core/link'
import { common } from '../core/messages/common'
import { order as orderMessages } from '../core/messages/order'
import { useMessages } from '../core/messages/use-messages'
import { ObjectMenu } from '../core/object-menu'
import type { LinkHref } from '../core/ports'
import { elementTarget } from '../core/standard-actions'
import { useStandardActions } from '../core/use-standard-actions'
import { decidingChain, edgeKey, orderColumns, orderModel, orderPlace } from './order-layout'
import { reach } from './chain-layout'
import type { OrderModel, OrderSize } from './order-layout'

/** What a step shows. The type is declared here, as `ChainFace` is: `contract.ts` has no entry. */
export type OrderStepFace = {
  /** The name, whole: it wraps. */
  name: string
  /** A muted line under the name: what holds the step, when it starts. */
  detail?: string | undefined
  /** How long it takes, in any unit: the deciding chain is the longest by it. Default 1. */
  weight?: number | undefined
  /** Steps of one chapter fold into one mark in a long graph. */
  chapter?: string | undefined
  /** The step's page. Takes precedence over `onPress`. */
  href?: LinkHref | undefined
}

/** A wait that says something about itself. */
export type OrderWait = { id: string; note: string }

export type OrderGraphProps<T> = {
  /** The accessible name of the graph. */
  label: string
  /** Every step, in reading order: it breaks ties in the layout. */
  nodes: readonly T[]
  getId: (node: T) => string
  /**
   * The ids of the steps this one waits on; `{ id, note }` for a wait with words of its own
   * ("7 days later"), written on its line. An id that names no step is ignored.
   */
  waitsOn: (node: T) => readonly (string | OrderWait)[]
  step: (node: T) => OrderStepFace
  /**
   * The mark before a step's name, the app's own sign for its state, drawn in a 12 px box. It also
   * stands once per step on a folded chapter. Without it a step gets a hollow dot.
   */
  mark?: ((node: T) => ReactNode) | undefined
  /** A click or Enter on a step without an `href`. */
  onPress?: ((node: T) => void) | undefined
  /** A step's menu: right click, long press and Shift+F10, followed by Open for a pressable step. */
  menu?: ((node: T) => readonly MenuEntry[]) | undefined
  /**
   * The ids of the chain that decides the end, its first step first, where the app already knows it.
   * Absent, it is the longest chain by `weight`; `[]` when the end is not known: no line is bold.
   */
  critical?: readonly string[] | undefined
  /** With more steps than this, the steps of a chapter are one mark that opens. Default 40. */
  foldAbove?: number | undefined
}

/** A box narrower than this per column, or a frame narrower than the floor, reads as a list. */
const COLUMN_MIN = 170
const FRAME_MIN = 560
/** Between a box and the next column: where the lines bend. */
const GUTTER = 48
const BOX_MAX = 300
/** What a column may give up to waits' words before the steps become a list. */
const WORDS_GIVE = 24
const FOLD_ABOVE = 40
const CHAPTER = 'chapter:'
/** A wait's words as the line carries them: over and under it, broken near the middle. */
function noteLines(note: string): readonly string[] {
  const words = note.split(' ')
  if (words.length < 2) return [note]
  const half = note.length / 2
  let cut = 1
  const at = (i: number): number => Math.abs(words.slice(0, i).join(' ').length - half)
  for (let i = 2; i < words.length; i++) if (at(i) < at(cut)) cut = i
  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')]
}

/** A generous width of those lines at 12 px, so they never reach a box. */
const noteWidth = (note: string): number =>
  Math.max(
    ...noteLines(note).map((line) =>
      [...line].reduce((sum, char) => sum + (char > '\u2e7f' ? 12 : 6.5), 12),
    ),
  )

/** A wait in words: the blocker's name, then what the wait says. */
const withNote = (name: string, note: string | undefined): string =>
  note === undefined ? name : `${name} (${note})`

type Item = {
  id: string
  name: string
  detail?: string | undefined
  href?: LinkHref | undefined
  /** The ids of the steps behind this box: itself, or a chapter's steps. */
  members: readonly string[]
  chapter?: string | undefined
}

type Drawing = {
  items: ReadonlyMap<string, Item>
  model: OrderModel
  /** The words of a wait, by `from>to`. */
  notes: ReadonlyMap<string, string>
  /** Waits no line stands for, by the waiting box: written in it instead. */
  said: ReadonlyMap<string, readonly string[]>
}

type Shared = {
  marks: (id: string) => ReactNode
  press: ((id: string) => void) | undefined
  menu: ((id: string) => readonly MenuEntry[]) | undefined
  /** The steps lit by the step or chapter under the pointer, both ways. */
  lit: { up: ReadonlySet<string>; down: ReadonlySet<string> } | undefined
  light: (members: readonly string[] | undefined) => void
  open: string | undefined
  toggle: (chapter: string) => void
}

const isLit = (item: Item, lit: Shared['lit']): boolean =>
  lit === undefined || item.members.some((id) => lit.up.has(id) || lit.down.has(id))

function Ring(): ReactElement {
  return <span className="size-2.5 rounded-full border border-muted-foreground" />
}

function Box({
  item,
  drawing,
  shared,
  after,
}: {
  item: Item
  drawing: Drawing
  shared: Shared
  /** The list says each wait in words; the graph tells only a reader, the lines show it. */
  after?: boolean
}): ReactElement {
  const t = useMessages(orderMessages, common)
  const standard = useStandardActions()
  const chapter = item.chapter
  const drawn = (drawing.model.up.get(item.id) ?? []).map((id) =>
    withNote(drawing.items.get(id)?.name ?? id, drawing.notes.get(edgeKey(id, item.id))),
  )
  const unlined = drawing.said.get(item.id) ?? []
  const waits = [...drawn, ...unlined].join(', ')
  // The list says every wait; the graph only what no line shows.
  const shown = after === true ? waits : unlined.join(', ')
  const said = [
    item.detail,
    waits === '' ? undefined : t('order.waitsOn', waits),
    drawing.model.chain.has(item.id) ? t('order.decides') : undefined,
  ]
    .filter(Boolean)
    .join('. ')
  const press = chapter === undefined ? shared.press : () => shared.toggle(chapter)
  const interactive = item.href !== undefined || press !== undefined
  const entries = chapter === undefined ? shared.menu?.(item.id) : undefined
  const target = {
    'data-slot': 'order-target',
    'aria-label': said === '' ? item.name : `${item.name}. ${said}`,
    className:
      'absolute inset-0 z-1 rounded-ctrl border-0 bg-transparent p-0 focus-ring hover:bg-foreground/5',
  }
  return (
    <ObjectMenu
      enabled={interactive || (entries?.length ?? 0) > 0}
      {...(entries !== undefined && { chunk: cardMenuChunk })}
      groups={({ host }) => [
        entries ?? [],
        standard(elementTarget(host.querySelector('[data-slot="order-target"]'))),
      ]}
    >
      {(trigger) => (
        <div
          {...trigger}
          data-slot="order-step"
          data-id={item.id}
          data-chain={drawing.model.chain.has(item.id) ? '' : undefined}
          data-lit={shared.lit !== undefined && isLit(item, shared.lit) ? '' : undefined}
          className={cn(
            'relative flex min-w-0 items-start gap-1.5 rounded-ctrl transition-opacity',
            !isLit(item, shared.lit) && 'opacity-35',
            'min-h-6 pointer-coarse:min-h-11',
          )}
          onPointerEnter={() => shared.light(item.members)}
          onPointerLeave={() => shared.light(undefined)}
          onFocus={() => shared.light(item.members)}
          onBlur={() => shared.light(undefined)}
          {...(!interactive && entries !== undefined && { tabIndex: 0 })}
        >
          {item.href !== undefined ? (
            <AppLink {...target} href={item.href} />
          ) : press !== undefined ? (
            <button
              {...target}
              type="button"
              aria-expanded={chapter === undefined ? undefined : shared.open === chapter}
              onClick={() => press(item.id)}
            />
          ) : (
            <span className="sr-only">{target['aria-label']}</span>
          )}
          <span aria-hidden="true" className="flex h-5 w-3 shrink-0 items-center justify-center">
            {chapter === undefined ? (
              shared.marks(item.id)
            ) : (
              <span
                className={cn(
                  'size-2.5 rounded-ctrl',
                  shared.open === chapter ? 'bg-foreground' : 'bg-muted-foreground',
                )}
              />
            )}
          </span>
          <span aria-hidden="true" className="flex min-w-0 flex-col">
            <span className="text-sm/5 wrap-anywhere">
              <span
                data-slot="order-name"
                className={cn(
                  chapter !== undefined && 'font-semibold',
                  drawing.model.chain.has(item.id) && 'font-medium',
                )}
              >
                {item.name}
              </span>
            </span>
            {chapter !== undefined && (
              <span className="flex flex-wrap items-center gap-1 py-0.5">
                {item.members.map((id) => (
                  <span key={id} className="flex size-3 items-center justify-center">
                    {shared.marks(id)}
                  </span>
                ))}
                <span className="ps-1 text-xs text-muted-foreground">
                  {t('order.steps', item.members.length)}
                </span>
              </span>
            )}
            {item.detail !== undefined && (
              <span className="text-xs text-muted-foreground wrap-anywhere">{item.detail}</span>
            )}
            {shown !== '' && (
              <span className="text-xs text-muted-foreground wrap-anywhere">
                {t('order.after', shown)}
              </span>
            )}
          </span>
        </div>
      )}
    </ObjectMenu>
  )
}

/** The unlinked steps, in as many columns as fit. */
function Alone({
  drawing,
  shared,
  titled,
  nested,
}: {
  drawing: Drawing
  shared: Shared
  titled: boolean
  /** An open chapter under its row, in the list. */
  nested?: ((chapter: string) => ReactNode) | undefined
}): ReactElement | null {
  const t = useMessages(orderMessages, common)
  if (drawing.model.alone.length === 0) return null
  return (
    <div data-slot="order-alone" className="flex min-w-0 flex-col gap-2">
      {titled && <p className="m-0 text-xs text-muted-foreground">{t('order.alone')}</p>}
      <ul className="m-0 grid list-none grid-cols-1 gap-x-8 gap-y-2 p-0 @regular:grid-cols-3">
        {drawing.model.alone.map((id) => {
          const item = drawing.items.get(id)
          return item === undefined ? null : (
            <li key={id} className="min-w-0">
              <Box item={item} drawing={drawing} shared={shared} />
              {item.chapter !== undefined && shared.open === item.chapter && nested?.(item.chapter)}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** One step a line, a blocker first; one line in the margin joins the chain that decides the end. */
function List({
  label,
  drawing,
  shared,
  nested,
}: {
  label: string
  drawing: Drawing
  shared: Shared
  /** The steps of an open chapter, under its row. */
  nested: (chapter: string) => ReactNode
}): ReactElement {
  const { model, items } = drawing
  const tied = model.order.filter((id) => model.tied.includes(id))
  const first = tied.findIndex((id) => model.chain.has(id))
  const last = tied.findLastIndex((id) => model.chain.has(id))
  const t = useMessages(orderMessages, common)
  const hangs = tied.filter((id) => model.chain.has(id)).map((id) => items.get(id)?.name ?? id)
  const chaptered = tied.some((id) => items.get(id)?.chapter !== undefined)
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {hangs.length > 1 && (
        <p data-slot="order-hangs" className="m-0 text-sm wrap-anywhere">
          {chaptered
            ? t('order.hangs', hangs.join(', '), 0)
            : t('order.hangs', hangs[0] ?? '', hangs.length - 1)}
        </p>
      )}
      {tied.length > 0 && (
        <ol aria-label={label} className="m-0 flex list-none flex-col p-0">
          {tied.map((id, i) => {
            const item = items.get(id)
            if (item === undefined) return null
            const onLine = i >= first && i <= last
            return (
              <li key={id} className="relative min-w-0 py-1 ps-5">
                {onLine && (
                  <span
                    aria-hidden="true"
                    data-slot="order-chain-line"
                    className={cn(
                      'absolute start-1 w-0.5 bg-foreground',
                      i === first ? 'top-3.5' : 'top-0',
                      i === last ? 'h-3.5' : 'bottom-0',
                      i === first && i === last && 'hidden',
                    )}
                  />
                )}
                {model.chain.has(id) && (
                  <span
                    aria-hidden="true"
                    className="absolute start-0 top-2.5 size-2.5 rounded-full bg-foreground"
                  />
                )}
                <Box item={item} drawing={drawing} shared={shared} after />
                {item.chapter !== undefined && shared.open === item.chapter && nested(item.chapter)}
              </li>
            )
          })}
        </ol>
      )}
      <Alone drawing={drawing} shared={shared} titled={tied.length > 0} nested={nested} />
    </div>
  )
}

type Sizes = ReadonlyMap<string, OrderSize>

const sameSizes = (a: Sizes, b: Sizes): boolean =>
  a.size === b.size &&
  [...b].every(([id, s]) => a.get(id)?.height === s.height && a.get(id)?.lineEnd === s.lineEnd)

/** The words written where lines end, per node waited into. */
function notesInto({ model, notes }: Drawing): Map<string, string> {
  const out = new Map<string, string>()
  for (const [to, froms] of model.up) {
    const said = froms.flatMap((from) => notes.get(edgeKey(from, to)) ?? [])
    if (said.length > 0) out.set(to, [...new Set(said)].join(', '))
  }
  return out
}

/**
 * How far each column moves right: only the gap a wait's words stand in grows, so the other columns
 * keep their room. The last entry is what the whole drawing gives up.
 */
function shifts(model: OrderModel, words: ReadonlyMap<string, string>): number[] {
  const extra = Array.from({ length: orderColumns(model) }, () => 0)
  for (const [to, note] of words) {
    const depth = model.depth.get(to) ?? 0
    // 26 px for the bend and the arrow beside the words.
    extra[depth] = Math.max(extra[depth] ?? 0, noteWidth(note) + 32 - GUTTER)
  }
  let sum = 0
  return extra.map((more) => (sum += more))
}

/** The width of one column: what is left after the words, shared evenly. */
const columnWidth = (model: OrderModel, shift: readonly number[], width: number): number =>
  (width - (shift.at(-1) ?? 0)) / orderColumns(model)

/** The columns: boxes are drawn, measured, then placed, and the lines drawn between them. */
function Graph({
  label,
  drawing,
  shared,
  width,
}: {
  label: string
  drawing: Drawing
  shared: Shared
  width: number
}): ReactElement {
  const { model, items, notes } = drawing
  const words = notesInto(drawing)
  const shift = shifts(model, words)
  const column = columnWidth(model, shift, width)
  const room = new Map([...words].map(([id, note]) => [id, noteWidth(note)]))
  const box = Math.min(column - GUTTER, BOX_MAX)
  const frame = useRef<HTMLDivElement>(null)
  const [sizes, setSizes] = useState<Sizes>(new Map())
  useLayoutEffect(() => {
    const root = frame.current
    if (root === null) return
    const boxes = [...root.querySelectorAll<HTMLElement>('[data-slot="order-step"]')]
    const measure = (): void => {
      const next = new Map(
        boxes.map((el) => {
          const name = el.querySelector<HTMLElement>('[data-slot="order-name"]')
          const line = name?.getClientRects()[0]
          const lineEnd = line === undefined ? box : line.right - el.getBoundingClientRect().left
          return [el.dataset['id'] ?? '', { height: el.offsetHeight, lineEnd }] as const
        }),
      )
      setSizes((now) => (sameSizes(now, next) ? now : next))
    }
    measure()
    // A web font that swaps in widens a name without changing its box's height.
    let live = true
    void document.fonts?.ready.then(() => live && measure())
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    for (const el of boxes) observer?.observe(el)
    return () => {
      live = false
      observer?.disconnect()
    }
  }, [box, model])
  const geometry = orderPlace(model, sizes, column, box, room, shift)
  const lit = shared.lit
  const inTrace = (from: string, to: string): boolean => {
    if (lit === undefined) return true
    const has = (set: ReadonlySet<string>, id: string): boolean =>
      items.get(id)?.members.some((m) => set.has(m)) === true
    return (has(lit.up, from) && has(lit.up, to)) || (has(lit.down, from) && has(lit.down, to))
  }
  // The deciding chain paints last, on top.
  const edges = geometry.edges.toSorted(
    (a, b) =>
      Number(model.chainEdges.has(edgeKey(a.from, a.to))) -
      Number(model.chainEdges.has(edgeKey(b.from, b.to))),
  )
  return (
    <div
      ref={frame}
      data-slot="order-columns"
      className="relative min-w-0"
      style={{ height: geometry.height }}
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-visible"
        width={width}
        height={geometry.height}
        fill="none"
      >
        {edges.map((edge) => {
          const bold = model.chainEdges.has(edgeKey(edge.from, edge.to))
          return (
            <g
              key={edgeKey(edge.from, edge.to)}
              data-slot="order-edge"
              data-chain={bold ? '' : undefined}
              className={cn(
                'transition-opacity',
                bold ? 'stroke-foreground' : 'stroke-muted-foreground/45',
                !inTrace(edge.from, edge.to) && 'opacity-20',
              )}
              strokeWidth={bold ? 2 : 1.25}
            >
              <path d={edge.path} />
              <path d={`M ${edge.end.x - 5} ${edge.end.y - 3.5} l 5 3.5 l -5 3.5`} />
            </g>
          )
        })}
      </svg>
      {notes.size > 0 && (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-visible"
          width={width}
          height={geometry.height}
        >
          {[...words].map(([id, note]) => {
            const end = geometry.edges.find((edge) => edge.to === id)?.end
            return end === undefined ? null : (
              <text
                key={id}
                data-slot="order-note"
                textAnchor="end"
                className="fill-muted-foreground stroke-background text-xs"
                strokeWidth={3}
                paintOrder="stroke"
              >
                {noteLines(note).map((line, i) => (
                  <tspan key={i} x={end.x - 6} y={end.y + (i === 0 ? -5 : 13)}>
                    {line}
                  </tspan>
                ))}
              </text>
            )
          })}
        </svg>
      )}
      <ul aria-label={label} className="m-0 list-none p-0">
        {model.order.map((id) => {
          const item = items.get(id)
          const at = geometry.nodes.get(id)
          return item === undefined || at === undefined ? null : (
            <li key={id} className="absolute" style={{ left: at.x, top: at.y, width: box }}>
              <Box item={item} drawing={drawing} shared={shared} />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** The steps of one graph, as columns where they fit and as a list where not. */
function Steps({
  label,
  drawing,
  shared,
  width,
  nested,
}: {
  label: string
  drawing: Drawing
  shared: Shared
  width: number
  nested: (chapter: string, list: boolean) => ReactNode
}): ReactElement {
  const shift = shifts(drawing.model, notesInto(drawing))
  const graph =
    width >= FRAME_MIN &&
    drawing.model.tied.length > 0 &&
    width / orderColumns(drawing.model) >= COLUMN_MIN &&
    columnWidth(drawing.model, shift, width) >= COLUMN_MIN - WORDS_GIVE
  if (!graph) {
    return (
      <List
        label={label}
        drawing={drawing}
        shared={shared}
        nested={(chapter) => <div className="ps-4 pt-2">{nested(chapter, true)}</div>}
      />
    )
  }
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Graph label={label} drawing={drawing} shared={shared} width={width} />
      <Alone drawing={drawing} shared={shared} titled />
      {shared.open !== undefined && nested(shared.open, false)}
    </div>
  )
}

/**
 * The order of work: what can start, what each step waits for and which chain decides the end. Steps
 * stand in columns by what they wait for, their names whole; a wait another path already says is not
 * drawn, no line runs through a name, and the chain that decides the end is drawn bold. Steps that
 * wait for nothing and hold nothing back stand as a list below. Past `foldAbove` steps the steps of
 * a `chapter` are one mark that opens in place. Pointing at a step (or focusing it) lights what it
 * waits for and what waits for it. Where the columns do not fit (under 560 px of container, or under
 * 170 px a column) it is a list, a blocker first, with one line through the deciding chain.
 *
 * @useWhen a plan or a chain of 5 to 100 steps, read for what can start and what decides the end
 * @neverWhen the reader pans a large record graph shared with a table (use `ChainView`), or the relation is a flow of quantities (a chart)
 * @instead ChainView, DataTable
 *
 * @example
 * <OrderGraph
 *   label="Steps of the plan"
 *   nodes={steps}
 *   getId={(s) => s.id}
 *   waitsOn={(s) => s.waitsOn}
 *   step={(s) => ({ name: s.name, chapter: s.chapter, weight: s.minutes })}
 *   mark={(s) => <StateDot state={s.state} />}
 *   onPress={(s) => open(s.id)}
 * />
 */
export function OrderGraph<T>({
  label,
  nodes,
  getId,
  waitsOn,
  step,
  mark,
  onPress,
  menu,
  critical,
  foldAbove = FOLD_ABOVE,
}: OrderGraphProps<T>): ReactElement {
  const root = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [open, setOpen] = useState<string | undefined>(undefined)
  const [pointed, setPointed] = useState<readonly string[] | undefined>(undefined)
  useLayoutEffect(() => {
    const el = root.current
    if (el === null) return
    setWidth(el.clientWidth)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setWidth(el.clientWidth))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const byId = new Map(nodes.map((node) => [getId(node), node]))
  const faces = new Map([...byId].map(([id, node]) => [id, step(node)]))
  const notes = new Map<string, string>()
  const inputs = [...byId].map(([id, node]) => {
    const waits: string[] = []
    for (const wait of waitsOn(node)) {
      const other = typeof wait === 'string' ? wait : wait.id
      if (!byId.has(other)) continue
      waits.push(other)
      if (typeof wait !== 'string') notes.set(edgeKey(other, id), wait.note)
    }
    return { id, waitsOn: waits, weight: faces.get(id)?.weight }
  })
  const noted = new Set(notes.keys())
  const chain = critical?.filter((id) => byId.has(id)) ?? decidingChain(inputs)
  const itemOf = (id: string): Item => {
    const face = faces.get(id)
    return {
      id,
      name: face?.name ?? id,
      detail: face?.detail,
      href: face?.href,
      members: [id],
    }
  }

  const chapters = new Map<string, string[]>()
  if (inputs.length > foldAbove) {
    for (const [id, face] of faces) {
      if (face.chapter === undefined) continue
      chapters.set(face.chapter, [...(chapters.get(face.chapter) ?? []), id])
    }
  }
  const boxOf = (id: string): string => {
    const chapter = faces.get(id)?.chapter
    return chapter !== undefined && chapters.has(chapter) ? CHAPTER + chapter : id
  }
  const folded = (): Drawing => {
    const items = new Map<string, Item>()
    const waits = new Map<string, Set<string>>()
    const weights = new Map<string, number>()
    for (const input of inputs) {
      const id = boxOf(input.id)
      const chapter = id.startsWith(CHAPTER) ? faces.get(input.id)?.chapter : undefined
      items.set(
        id,
        chapter === undefined
          ? itemOf(input.id)
          : { id, name: chapter, chapter, members: chapters.get(chapter) ?? [] },
      )
      const set = waits.get(id) ?? new Set()
      for (const other of input.waitsOn) if (boxOf(other) !== id) set.add(boxOf(other))
      waits.set(id, set)
      weights.set(id, (weights.get(id) ?? 0) + (input.weight ?? 1))
    }
    // The chain as it passes through the boxes; it may come back to one, and each leg stays a wait.
    const through = chain.map(boxOf).filter((id, i, all) => id !== all[i - 1])
    const boxed = [...waits].map(([id, set]) => ({
      id,
      waitsOn: [...set],
      weight: weights.get(id),
    }))
    // Words stay on the line between two single steps; a chapter's line stands for many waits.
    const kept = new Set([...noted].filter((key) => key.split('>').every((id) => boxOf(id) === id)))
    const said = new Map<string, string[]>()
    const say = (to: string, text: string): void => {
      said.set(to, [...(said.get(to) ?? []), text])
    }
    // The words of a wait no line carries are written on the box that waits.
    const worded = new Set<string>()
    for (const key of noted) {
      const [from = '', to = ''] = key.split('>')
      const drawn = boxOf(from) === from && boxOf(to) === to
      if (drawn || boxOf(from) === boxOf(to)) continue
      worded.add(edgeKey(boxOf(from), boxOf(to)))
      say(boxOf(to), withNote(faces.get(from)?.name ?? from, notes.get(key)))
    }
    // Chapters may wait on each other: the direction no line can take is written.
    for (const [from, to] of orderModel(boxed, through, kept).cut) {
      // Its words already name it.
      if (worded.has(edgeKey(from, to))) continue
      say(to, withNote(items.get(from)?.name ?? from, notes.get(edgeKey(from, to))))
    }
    return {
      items,
      notes,
      said,
      model: orderModel(boxed, through, kept, new Set(said.keys())),
    }
  }
  /** The steps of one set, with the waits among them. */
  const stepsOf = (ids: readonly string[]): Drawing => {
    const own = new Set(ids)
    const members = inputs.filter((input) => own.has(input.id))
    const within = members.map((input) => ({
      ...input,
      waitsOn: input.waitsOn.filter((b) => own.has(b)),
    }))
    const through = chain.filter((id) => own.has(id))
    const said = new Map<string, string[]>()
    const say = (to: string, from: string): void => {
      const text = withNote(faces.get(from)?.name ?? from, notes.get(edgeKey(from, to)))
      said.set(to, [...(said.get(to) ?? []), text])
    }
    // A wait on a step of another chapter is written; so is one that closes a cycle.
    for (const input of members) {
      for (const from of input.waitsOn) if (!own.has(from)) say(input.id, from)
    }
    for (const [from, to] of orderModel(within, through, noted).cut) say(to, from)
    // A step that holds back one outside is tied too.
    const holds = inputs.flatMap((input) => (own.has(input.id) ? [] : input.waitsOn))
    const tied = new Set([...said.keys(), ...holds.filter((id) => own.has(id))])
    return {
      items: new Map(ids.map((id) => [id, itemOf(id)])),
      notes,
      said,
      model: orderModel(within, through, noted, tied),
    }
  }

  const up = new Map(inputs.map((input) => [input.id, input.waitsOn]))
  const down = new Map<string, string[]>()
  for (const input of inputs) {
    for (const other of input.waitsOn) down.set(other, [...(down.get(other) ?? []), input.id])
  }
  const trace = (links: ReadonlyMap<string, readonly string[]>, ids: readonly string[]) =>
    new Set(ids.flatMap((id) => [...reach(id, links)]))

  const shared: Shared = {
    marks: (id) => {
      const node = byId.get(id)
      return node === undefined || mark === undefined ? <Ring /> : mark(node)
    },
    press:
      onPress === undefined
        ? undefined
        : (id) => {
            const node = byId.get(id)
            if (node !== undefined) onPress(node)
          },
    menu:
      menu === undefined
        ? undefined
        : (id) => {
            const node = byId.get(id)
            return node === undefined ? [] : menu(node)
          },
    lit: pointed === undefined ? undefined : { up: trace(up, pointed), down: trace(down, pointed) },
    light: setPointed,
    open: open !== undefined && chapters.has(open) ? open : undefined,
    toggle: (chapter) => setOpen((now) => (now === chapter ? undefined : chapter)),
  }
  const drawing = chapters.size > 0 ? folded() : stepsOf(inputs.map((input) => input.id))
  const nested = (chapter: string, list: boolean): ReactNode => {
    const ids = chapters.get(chapter) ?? []
    return (
      <section
        data-slot="order-chapter"
        aria-label={chapter}
        className={cn('flex min-w-0 flex-col gap-3', !list && 'border-t border-line pt-4')}
      >
        {!list && <p className="m-0 text-sm font-semibold wrap-anywhere">{chapter}</p>}
        <Steps
          label={chapter}
          drawing={stepsOf(ids)}
          shared={{ ...shared, open: undefined }}
          width={list ? 0 : width}
          nested={() => null}
        />
      </section>
    )
  }
  return (
    <div ref={root} data-slot="order-graph" className="@container min-w-0">
      <Steps label={label} drawing={drawing} shared={shared} width={width} nested={nested} />
    </div>
  )
}
