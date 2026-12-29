/**
 * The geometry of an order graph: steps in columns by what they wait for, boxes of their own
 * height (a whole name wraps), lines that run in the gaps between columns and never through a box.
 *
 * 1. Fold: with more steps than fit one picture, the steps of a chapter become one node.
 * 2. Model: the closing edge of a cycle is dropped, a wait another path already says is left out,
 *    a node sits one column right of its rightmost blocker.
 * 3. Place: an edge that spans columns takes a free slot in each column it crosses, the columns are
 *    ordered to cross less and the nodes move towards their neighbours without overlapping.
 */

export type OrderInput = {
  id: string
  waitsOn: readonly string[]
  /** How long the step takes, in any unit; the deciding chain is the longest by it. Default 1. */
  weight?: number | undefined
}

export type OrderModel = {
  /** Every node, a blocker before what waits on it. */
  order: readonly string[]
  /** The drawn waits: blockers and waiters per node, implied ones left out. */
  up: ReadonlyMap<string, readonly string[]>
  down: ReadonlyMap<string, readonly string[]>
  depth: ReadonlyMap<string, number>
  /** Nodes with a wait in or out. */
  tied: readonly string[]
  /** Nodes that wait for nothing and hold nothing back. */
  alone: readonly string[]
  chain: ReadonlySet<string>
  /** `from>to` of each edge on the deciding chain. */
  chainEdges: ReadonlySet<string>
  /** Waits left out because they close a cycle, as `[from, to]`. */
  cut: readonly (readonly [from: string, to: string])[]
}

export const edgeKey = (from: string, to: string): string => `${from}>${to}`

/** Blockers per node, keeping the ids that name a node, once, and dropping every closing edge. */
function acyclic(inputs: readonly OrderInput[], first: ReadonlySet<string>): Map<string, string[]> {
  const ids = new Set(inputs.map((n) => n.id))
  const down = new Map<string, string[]>(inputs.map((n) => [n.id, []]))
  const reaches = (from: string, to: string): boolean => {
    const seen = new Set<string>()
    const stack = [from]
    while (stack.length > 0) {
      const at = stack.pop() ?? ''
      if (at === to) return true
      for (const next of down.get(at) ?? []) {
        if (seen.has(next)) continue
        seen.add(next)
        stack.push(next)
      }
    }
    return false
  }
  const edges = inputs.flatMap((n) => n.waitsOn.map((from) => ({ from, to: n.id })))
  // The named edges go in first, so a cycle loses another one.
  const ordered = edges.toSorted(
    (a, b) => Number(first.has(edgeKey(b.from, b.to))) - Number(first.has(edgeKey(a.from, a.to))),
  )
  for (const { from, to } of ordered) {
    if (from === to || !ids.has(from) || down.get(from)?.includes(to) || reaches(to, from)) continue
    down.get(from)?.push(to)
  }
  return down
}

function invert(down: ReadonlyMap<string, readonly string[]>): Map<string, string[]> {
  const up = new Map<string, string[]>([...down.keys()].map((id) => [id, []]))
  for (const [from, tos] of down) for (const to of tos) up.get(to)?.push(from)
  return up
}

/** A topological order: inputs keep their reading order where no wait says otherwise. */
function topo(
  ids: readonly string[],
  up: ReadonlyMap<string, readonly string[]>,
  rank: (id: string) => number,
): string[] {
  const done = new Set<string>()
  const out: string[] = []
  const left = [...ids]
  while (left.length > 0) {
    const open = left.filter((id) => (up.get(id) ?? []).every((b) => done.has(b)))
    const next = open.reduce((a, b) => (rank(b) > rank(a) ? b : a), open[0] ?? left[0] ?? '')
    out.push(next)
    done.add(next)
    left.splice(left.indexOf(next), 1)
  }
  return out
}

/** The longest weighted way to the end from each node, the node included. */
function tails(
  order: readonly string[],
  down: ReadonlyMap<string, readonly string[]>,
  weight: ReadonlyMap<string, number>,
): Map<string, number> {
  const tail = new Map<string, number>()
  for (const id of order.toReversed()) {
    const next = (down.get(id) ?? []).map((to) => tail.get(to) ?? 0)
    tail.set(id, (weight.get(id) ?? 1) + Math.max(0, ...next))
  }
  return tail
}

/** The chain that decides the end: the longest way through the waits, its first step first. */
export function decidingChain(inputs: readonly OrderInput[]): string[] {
  const down = acyclic(inputs, new Set())
  const up = invert(down)
  const order = topo(
    inputs.map((n) => n.id),
    up,
    () => 0,
  )
  const tail = tails(order, down, new Map(inputs.map((n) => [n.id, n.weight ?? 1])))
  const longest = (ids: readonly string[]): string | undefined =>
    ids.reduce<string | undefined>(
      (a, b) => (a === undefined || (tail.get(b) ?? 0) > (tail.get(a) ?? 0) ? b : a),
      undefined,
    )
  const chain: string[] = []
  let at = longest(
    order.filter((id) => (up.get(id)?.length ?? 0) === 0 && (down.get(id)?.length ?? 0) > 0),
  )
  while (at !== undefined) {
    chain.push(at)
    at = longest(down.get(at) ?? [])
  }
  return chain
}

export function orderModel(
  inputs: readonly OrderInput[],
  chain: readonly string[],
  /** Waits drawn even where another path says the order, as `from>to`: they carry words. */
  keep: ReadonlySet<string> = new Set(),
  /** Nodes tied by a wait that is written rather than drawn. */
  written: ReadonlySet<string> = new Set(),
): OrderModel {
  const links = new Set(chain.slice(1).map((to, i) => edgeKey(chain[i] ?? '', to)))
  const all = acyclic(inputs, links)
  const ids = inputs.map((n) => n.id)
  const order = topo(ids, invert(all), () => 0)
  // Everything each node holds back, directly or not.
  const held = new Map<string, Set<string>>()
  for (const id of order.toReversed()) {
    const set = new Set<string>()
    for (const to of all.get(id) ?? []) {
      set.add(to)
      for (const far of held.get(to) ?? []) set.add(far)
    }
    held.set(id, set)
  }
  const down = new Map(
    [...all].map(([from, tos]) => [
      from,
      tos.filter(
        (to) =>
          links.has(edgeKey(from, to)) ||
          keep.has(edgeKey(from, to)) ||
          !tos.some((other) => other !== to && held.get(other)?.has(to)),
      ),
    ]),
  )
  const up = invert(down)
  const depth = new Map<string, number>()
  for (const id of order) {
    depth.set(id, Math.max(-1, ...(up.get(id) ?? []).map((b) => depth.get(b) ?? 0)) + 1)
  }
  const tied = order.filter(
    (id) => (up.get(id)?.length ?? 0) + (down.get(id)?.length ?? 0) > 0 || written.has(id),
  )
  const chainEdges = new Set(
    [...links].filter((key) => {
      const [from = '', to = ''] = key.split('>')
      return down.get(from)?.includes(to) === true
    }),
  )
  const tail = tails(order, down, new Map(inputs.map((n) => [n.id, n.weight ?? 1])))
  return {
    order: topo(ids, up, (id) => tail.get(id) ?? 0),
    up,
    down,
    depth,
    tied,
    alone: order.filter((id) => !tied.includes(id)),
    chain: new Set([...chain].filter((id) => tied.includes(id))),
    chainEdges,
    cut: inputs.flatMap((input) =>
      input.waitsOn
        .filter((from) => from !== input.id && all.has(from) && !all.get(from)?.includes(input.id))
        .map((from) => [from, input.id] as const),
    ),
  }
}

/** What a box measured: its height and where the name's first line ends, from the box's left. */
export type OrderSize = { height: number; lineEnd: number }

/** Where a box's first line has its middle: the height its lines leave and enter at. */
export const LINE_MID = 10
const GAP = 16
const SLOT = 6
const SWEEPS = 12
const RELAX = 30

export type OrderPoint = { x: number; y: number }
export type OrderSegment = { from: OrderPoint; to: OrderPoint; curve: boolean }
export type OrderEdge = {
  from: string
  to: string
  segments: readonly OrderSegment[]
  path: string
  /** The arrowhead's tip. */
  end: OrderPoint
}
export type OrderGeometry = {
  nodes: ReadonlyMap<string, OrderPoint>
  edges: readonly OrderEdge[]
  height: number
}

type Slot = { id: string | null; layer: number; height: number; y: number; pos: number }

/** The columns of a model: `depth` + 1 of its tied nodes. */
export function orderColumns(model: OrderModel): number {
  return Math.max(0, ...model.tied.map((id) => (model.depth.get(id) ?? 0) + 1))
}

/** Lays the tied nodes of `model` out in columns `column` px apart, each box `box` px wide. */
export function orderPlace(
  model: OrderModel,
  sizes: ReadonlyMap<string, OrderSize>,
  column: number,
  box: number,
  /** A wait's words per node waited into: the lines end flat for that long, the words above. */
  notes: ReadonlyMap<string, number> = new Map(),
  /** Further right shift per column, past `depth * column`: the room the words take. */
  shift: readonly number[] = [],
): OrderGeometry {
  const layers: Slot[][] = Array.from({ length: orderColumns(model) }, () => [])
  const slots = new Map<string, Slot>()
  const add = (id: string | null, layer: number, height: number): Slot => {
    const slot = { id, layer, height, y: 0, pos: layers[layer]?.length ?? 0 }
    layers[layer]?.push(slot)
    if (id !== null) slots.set(id, slot)
    return slot
  }
  for (const id of model.tied)
    add(id, model.depth.get(id) ?? 0, sizes.get(id)?.height ?? LINE_MID * 2)
  const near = new Map<Slot, Slot[]>()
  const join = (a: Slot, b: Slot): void => {
    near.set(a, [...(near.get(a) ?? []), b])
    near.set(b, [...(near.get(b) ?? []), a])
  }
  const runs: { from: string; to: string; run: Slot[] }[] = []
  for (const from of model.tied) {
    for (const to of model.down.get(from) ?? []) {
      const start = slots.get(from)
      const stop = slots.get(to)
      if (start === undefined || stop === undefined) continue
      const run = [start]
      for (let layer = start.layer + 1; layer < stop.layer; layer++) {
        run.push(add(null, layer, SLOT))
      }
      run.push(stop)
      for (let i = 1; i < run.length; i++) join(run[i - 1] as Slot, run[i] as Slot)
      runs.push({ from, to, run })
    }
  }

  // Order: by the mean position of the neighbours on one side, sweeping right and left.
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    for (const layer of sweep % 2 === 0 ? layers : layers.toReversed()) {
      const want = new Map(
        layer.map((slot) => {
          const side = (near.get(slot) ?? []).filter((other) =>
            sweep % 2 === 0 ? other.layer < slot.layer : other.layer > slot.layer,
          )
          const mean = side.reduce((sum, other) => sum + other.pos, 0) / side.length
          return [slot, side.length === 0 ? slot.pos : mean]
        }),
      )
      layer.sort((a, b) => (want.get(a) ?? 0) - (want.get(b) ?? 0))
      layer.forEach((slot, i) => (slot.pos = i))
    }
  }

  // Place: stacked and centred, then pulled towards the neighbours inside the tallest column.
  const stacked = layers.map((layer) => {
    let y = 0
    for (const slot of layer) {
      slot.y = y
      y += slot.height + GAP
    }
    return Math.max(0, y - GAP)
  })
  const height = Math.max(0, ...stacked)
  layers.forEach((layer, i) => {
    for (const slot of layer) slot.y += (height - (stacked[i] ?? 0)) / 2
  })
  const mid = (slot: Slot): number => slot.y + (slot.id === null ? SLOT / 2 : LINE_MID)
  for (let pass = 0; pass < RELAX; pass++) {
    for (const layer of layers) {
      for (const slot of layer) {
        const others = near.get(slot) ?? []
        if (others.length === 0) continue
        const mean = others.reduce((sum, other) => sum + mid(other), 0) / others.length
        slot.y += (mean - mid(slot)) * 0.4
      }
      let floor = 0
      for (const slot of layer) {
        slot.y = Math.max(slot.y, floor)
        floor = slot.y + slot.height + GAP
      }
      let ceiling = height
      for (const slot of layer.toReversed()) {
        slot.y = Math.min(slot.y, ceiling - slot.height)
        ceiling = slot.y - GAP
      }
    }
  }

  const left = (slot: Slot): number => slot.layer * column + (shift[slot.layer] ?? 0)
  const edges = runs.map(({ from, to, run }): OrderEdge => {
    const start = run[0] as Slot
    const segments: OrderSegment[] = []
    let at = { x: left(start) + (sizes.get(from)?.lineEnd ?? box) + 6, y: mid(start) }
    const line = (to: OrderPoint, curve: boolean): void => {
      segments.push({ from: at, to, curve })
      at = to
    }
    // Out of the name's own box along its first line, then through the gap.
    line({ x: Math.max(at.x, left(start) + box + 4), y: at.y }, false)
    for (let i = 1; i < run.length; i++) {
      const slot = run[i] as Slot
      const last = i === run.length - 1
      const flat = last ? (notes.get(to) ?? 0) : 0
      line({ x: left(slot) - (last ? 6 + flat : 0), y: mid(slot) }, true)
      if (flat > 0) line({ x: left(slot) - 6, y: mid(slot) }, false)
      if (!last) line({ x: left(slot) + box + 4, y: at.y }, false)
    }
    const round = (n: number): number => Math.round(n * 10) / 10
    const path = segments.reduce(
      (d, s) => {
        if (!s.curve) return `${d} H ${round(s.to.x)}`
        const half = (s.to.x - s.from.x) / 2
        return `${d} C ${round(s.from.x + half)} ${round(s.from.y)} ${round(s.to.x - half)} ${round(s.to.y)} ${round(s.to.x)} ${round(s.to.y)}`
      },
      `M ${round(segments[0]?.from.x ?? 0)} ${round(segments[0]?.from.y ?? 0)}`,
    )
    return { from, to, segments, path, end: at }
  })
  const nodes = new Map([...slots].map(([id, slot]) => [id, { x: left(slot), y: slot.y }] as const))
  return { nodes, edges, height }
}
