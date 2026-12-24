/**
 * The pure half of `SiteDiagram` and `basalt-ui diagram`: the spec, what each scene draws, the
 * picture between two scenes, and the SVG markup. No React and no DOM, so the page, its script and the
 * README files cannot draw different things (`siteScript()` interpolates the same per-scene numbers).
 */

import { DIAGRAM_TYPE, textBox } from './diagram-type'
import type { TextBox } from './diagram-type'

/** Where a node stands on the 480 wide canvas. */
export type DiagramBox = readonly [x: number, y: number, width: number, height: number]

/** A node's role: a box, a zone that holds others, the accent, or a good outcome. */
export type DiagramTone = 'box' | 'zone' | 'accent' | 'good'

export type DiagramNode = {
  label: string
  /** The second line. */
  sub?: string
  /** `box` by default. */
  tone?: DiagramTone
}

export type DiagramScene = {
  title: string
  text: string
  /** Where each visible node stands. A node that is not named here is not there. */
  at: Readonly<Record<string, DiagramBox>>
  /** Arrows, `from>to`. */
  edges?: readonly string[]
  /** The nodes this scene is about; the others step back. Empty: all of them. */
  lit?: readonly string[]
  /** Another second line for a node in this scene. */
  subs?: Readonly<Record<string, string>>
}

export type DiagramStory = {
  /** Names the SVG files: lower-case letters, digits and hyphens. */
  id: string
  /** The picture's accessible name. */
  title: string
  /** The canvas height; the width is 480, so labels stay readable on a phone. */
  height: number
  nodes: Readonly<Record<string, DiagramNode>>
  scenes: readonly DiagramScene[]
}

export const DIAGRAM_WIDTH = 480

/** One scene of one element: the opacity, then its geometry. An absent element is `[0]`. */
export type DiagramKey = readonly number[]

export type DiagramFrame = {
  nodes: { id: string; box: DiagramBox; opacity: number; sub: string }[]
  edges: { id: string; d: string; opacity: number }[]
}

const DIM = 0.38
const clamp = (value: number): number => Math.min(Math.max(value, 0), 1)
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
/** Still for the first and last quarter between two scenes, so a scene can be read. */
const travel = (t: number): number => {
  const inner = clamp((t - 0.25) / 0.5)
  return inner * inner * (3 - 2 * inner)
}
const round = (value: number): number => Math.round(value * 10) / 10

/**
 * The cubic from the side of `a` that faces `b` to the side of `b` that faces `a`, as the eight numbers
 * of `M x y C x y x y x y`.
 */
export function diagramRoute(a: DiagramBox, b: DiagramBox): number[] {
  const [ax, ay, aw, ah] = a
  const [bx, by, bw, bh] = b
  const gapX = Math.max(bx - (ax + aw), ax - (bx + bw))
  const gapY = Math.max(by - (ay + ah), ay - (by + bh))
  // Two boxes that overlap along an axis are joined by a straight line where they do.
  const shared = (p: number, pl: number, q: number, ql: number): number | null => {
    const from = Math.max(p, q)
    const to = Math.min(p + pl, q + ql)
    return to - from > 12 ? (from + to) / 2 : null
  }
  // Sideways as soon as there is room for the curve: a line leaving at the side passes the boxes
  // stacked between two far ones.
  if (gapX >= 32 || gapX >= gapY) {
    const right = bx > ax
    const x1 = right ? ax + aw : ax
    const x2 = right ? bx - 3 : bx + bw + 3
    const line = shared(ay, ah, by, bh)
    const y1 = line ?? ay + ah / 2
    const y2 = line ?? by + bh / 2
    const mid = (x1 + x2) / 2
    return [x1, y1, mid, y1, mid, y2, x2, y2].map(round)
  }
  const down = by > ay
  const y1 = down ? ay + ah : ay
  const y2 = down ? by - 3 : by + bh + 3
  const line = shared(ax, aw, bx, bw)
  const x1 = line ?? ax + aw / 2
  const x2 = line ?? bx + bw / 2
  const mid = (y1 + y2) / 2
  return [x1, y1, x1, mid, x2, mid, x2, y2].map(round)
}

/** Samples of an arrow's curve that the fit test looks at: about one every two pixels of a short arrow. */
const SAMPLES = 120

/** Whether the curve of a route, sampled, passes through a box of text. */
export function routeHits(route: readonly number[], box: TextBox): boolean {
  const [ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0, dx = 0, dy = 0] = route
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES
    const u = 1 - t
    const x = u * u * u * ax + 3 * u * u * t * bx + 3 * u * t * t * cx + t * t * t * dx
    const y = u * u * u * ay + 3 * u * u * t * by + 3 * u * t * t * cy + t * t * t * dy
    if (x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1) return true
  }
  return false
}

const pathOf = (p: readonly number[]): string =>
  p.length < 8 ? '' : `M${p[0]} ${p[1]}C${p.slice(2).join(' ')}`

/** `[opacity, x, y, width, height, labelX, labelY, subY]`; the text positions follow the box. */
function nodeKey(tone: DiagramTone, box: DiagramBox, opacity: number, sub: string): DiagramKey {
  const [, , w, h] = box
  const text = tone === 'zone' ? [14, 24, 42] : [w / 2, sub ? h / 2 - 3 : h / 2 + 5, h / 2 + 14]
  return [opacity, ...box, ...text.map(round)]
}

type Keys = {
  nodes: { id: string; node: DiagramNode; keys: DiagramKey[]; subs: string[] }[]
  edges: { id: string; keys: DiagramKey[] }[]
}

/** What each element is in each scene: the data the page carries for its script. */
export function diagramKeys(story: DiagramStory): Keys {
  const shine = (scene: DiagramScene, id: string): number =>
    scene.lit?.length && !scene.lit.includes(id) ? DIM : 1
  const nodes = Object.entries(story.nodes).map(([id, node]) => {
    const subs = story.scenes.map((scene) => scene.subs?.[id] ?? node.sub ?? '')
    const keys = story.scenes.map((scene, i): DiagramKey => {
      const box = scene.at[id]
      return box ? nodeKey(node.tone ?? 'box', box, shine(scene, id), subs[i] ?? '') : [0]
    })
    return { id, node, keys, subs }
  })
  const ids = [...new Set(story.scenes.flatMap((scene) => scene.edges ?? []))]
  const edges = ids.map((id) => {
    const [a = '', b = ''] = id.split('>')
    // An arrow follows its nodes while it fades, so it has a path wherever both ends stand.
    const keys = story.scenes.map((scene): DiagramKey => {
      const from = scene.at[a]
      const to = scene.at[b]
      const on = scene.edges?.includes(id) ? 1 : 0
      return from && to ? [on, ...diagramRoute(from, to)] : [0]
    })
    return { id, keys }
  })
  return { nodes, edges }
}

/** One element between two scenes: the old picture is gone before the new one appears. */
function between(a: DiagramKey, b: DiagramKey, t: number): number[] {
  const [oa = 0] = a
  const [ob = 0] = b
  if (oa && ob) return a.map((value, i) => lerp(value, b[i] ?? value, t))
  const [from, opacity] = oa ? [a, oa * clamp(1 - t * 2)] : [b, ob * clamp(t * 2 - 1)]
  // An arrow that is off but has both ends keeps the path it has on the other side.
  const path = from.length > 1 ? from : a.length > 1 ? a : b
  return [opacity, ...path.slice(1)]
}

/** The picture at `progress`: 0 is the first scene, 1.5 halfway between the second and third. */
export function diagramFrame(story: DiagramStory, progress: number): DiagramFrame {
  const last = story.scenes.length - 1
  const at = Math.min(Math.max(progress, 0), last)
  const index = Math.floor(at)
  const next = Math.min(index + 1, last)
  const t = travel(at - index)
  const { nodes, edges } = diagramKeys(story)
  const mix = (keys: readonly DiagramKey[]): number[] =>
    between(keys[index] ?? [0], keys[next] ?? [0], t)
  return {
    nodes: nodes.map(({ id, keys, subs }) => {
      const [opacity = 0, x = 0, y = 0, w = 0, h = 0] = mix(keys)
      return { id, opacity, box: [x, y, w, h], sub: subs[t < 0.5 ? index : next] ?? '' }
    }),
    edges: edges.map(({ id, keys }) => {
      const [opacity = 0, ...path] = mix(keys)
      return { id, opacity, d: pathOf(path.map(round)) }
    }),
  }
}

/** Throws on a spec that names a node it does not have or place, or leaves the canvas. */
export function checkDiagram(story: DiagramStory): void {
  if (!/^[a-z0-9-]+$/.test(story.id))
    throw new Error(`diagram ${story.id}: the id takes a-z, 0-9 and hyphens`)
  if (story.scenes.length === 0) throw new Error(`diagram ${story.id}: no scene`)
  for (const [i, scene] of story.scenes.entries()) {
    const where = `diagram ${story.id}, scene ${i + 1}`
    for (const [id, [x, y, w, h]] of Object.entries(scene.at)) {
      if (!story.nodes[id]) throw new Error(`${where}: no node ${id}`)
      if (x < 0 || y < 0 || x + w > DIAGRAM_WIDTH || y + h > story.height)
        throw new Error(`${where}: ${id} leaves the canvas`)
    }
    const named = [
      ...(scene.edges ?? []).flatMap((edge) => edge.split('>')),
      ...(scene.lit ?? []),
      ...Object.keys(scene.subs ?? {}),
    ]
    for (const id of named) {
      if (!story.nodes[id]) throw new Error(`${where}: no node ${id}`)
      if (!scene.at[id]) throw new Error(`${where}: ${id} is named but not placed`)
    }
    for (const [id, box] of Object.entries(scene.at)) checkFit(story, id, scene, box, where)
    for (const edge of scene.edges ?? []) checkArrow(story, scene, edge, where)
  }
}

/** The space between a node's edge and its text, a side: a zone's text sits further in. */
const INSET = { box: 8, zone: 14 } as const

/** The lines a node shows in a scene, each with the box its text covers on the canvas. */
function nodeLines(
  id: string,
  node: DiagramNode,
  scene: DiagramScene,
  box: DiagramBox,
): { what: 'label' | 'sub'; text: string; at: TextBox }[] {
  const tone = node.tone ?? 'box'
  const sub = scene.subs?.[id] ?? node.sub ?? ''
  // The key's text positions are inside the node; the canvas adds the box's corner.
  const [, left = 0, top = 0, , , lx = 0, ly = 0, sy = 0] = nodeKey(tone, box, 1, sub)
  const anchor = tone === 'zone' ? 'start' : 'middle'
  const x = left + lx
  const lines: { what: 'label' | 'sub'; text: string; at: TextBox }[] = [
    {
      what: 'label',
      text: node.label,
      at: textBox(node.label, DIAGRAM_TYPE.label, anchor, x, top + ly),
    },
  ]
  if (sub)
    lines.push({
      what: 'sub',
      text: sub,
      at: textBox(sub, DIAGRAM_TYPE.sub, anchor, x, top + sy),
    })
  return lines
}

/** Throws when a node's text is wider than its box less the inset on each side. */
function checkFit(
  story: DiagramStory,
  id: string,
  scene: DiagramScene,
  box: DiagramBox,
  where: string,
): void {
  const node = story.nodes[id]
  if (!node) return
  const inset = INSET[node.tone === 'zone' ? 'zone' : 'box']
  const lines = nodeLines(id, node, scene, box)
  const widest = lines.reduce((a, b) => (b.at.x1 - b.at.x0 > a.at.x1 - a.at.x0 ? b : a))
  const needed = widest.at.x1 - widest.at.x0 + 2 * inset
  if (needed <= box[2]) return
  throw new Error(
    `${where}: the ${widest.what} of ${id} (${widest.text}) needs a ${Math.ceil(needed)} px box, it is ${box[2]} px wide`,
  )
}

/** Throws when an arrow's curve runs through the text of a zone, or of a node that is not its end. */
function checkArrow(story: DiagramStory, scene: DiagramScene, edge: string, where: string): void {
  const [from = '', to = ''] = edge.split('>')
  const a = scene.at[from]
  const b = scene.at[to]
  if (!a || !b) return
  const route = diagramRoute(a, b)
  for (const [id, box] of Object.entries(scene.at)) {
    const node = story.nodes[id]
    if (!node) continue
    const isZone = node.tone === 'zone'
    if (!isZone && (id === from || id === to)) continue
    for (const line of nodeLines(id, node, scene, box)) {
      if (routeHits(route, line.at))
        throw new Error(`${where}: the arrow ${edge} runs through the text of ${id}`)
    }
  }
}

export const escapeXml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * The SVG's inner markup at one scene, classes for colors. `live` adds the per-scene data the page's
 * script moves it with; a file leaves it out.
 */
export function diagramMarkup(story: DiagramStory, scene: number, live: boolean): string {
  checkDiagram(story)
  const keys = diagramKeys(story)
  const data = (name: string, value: unknown): string =>
    live ? ` data-${name}="${escapeXml(JSON.stringify(value))}"` : ''
  // The page holds every second line a node ever shows, so its script switches them by attribute.
  const draw = ({ id, node, keys: own, subs }: Keys['nodes'][number]): string => {
    const [opacity = 0, x = 0, y = 0, w = 0, h = 0, lx = 0, ly = 0, sy = 0] = own[scene] ?? [0]
    // A file holds no node the scene does not show.
    if (!live && !opacity) return ''
    const tone = node.tone ?? 'box'
    const current = subs[scene] ?? ''
    const lines = live ? [...new Set(subs)] : [current]
    const second = lines
      .map(
        (line) =>
          `<text class="sub" x="${lx}" y="${sy}"${line === current ? '' : ' display="none"'}>${escapeXml(line)}</text>`,
      )
      .join('')
    return (
      `<g class="node ${tone}" data-node="${escapeXml(id)}" transform="translate(${x} ${y})" opacity="${opacity}"${data('k', own)}${data(
        's',
        subs.map((line) => lines.indexOf(line)),
      )}>` +
      `<rect width="${w}" height="${h}" rx="${tone === 'zone' ? 12 : 8}"/>` +
      `<text class="label" x="${lx}" y="${ly}">${escapeXml(node.label)}</text>` +
      `${second}</g>`
    )
  }
  const arrow = ({ id, keys: own }: Keys['edges'][number]): string => {
    const [opacity = 0, ...path] = own[scene] ?? [0]
    if (!live && !opacity) return ''
    return `<path class="edge" data-edge="${escapeXml(id)}" d="${pathOf(path)}" opacity="${opacity}" marker-end="url(#${story.id}-head)"${data('k', own)}/>`
  }
  const zone = ({ node }: Keys['nodes'][number]): boolean => node.tone === 'zone'
  return [
    `<defs><marker id="${story.id}-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M1 1L9 5L1 9z"/></marker></defs>`,
    ...keys.nodes.filter(zone).map(draw),
    ...keys.edges.map(arrow),
    ...keys.nodes.filter((n) => !zone(n)).map(draw),
  ].join('')
}

/** The colors a diagram takes, as CSS values: tokens on a page, plain values in a file. */
export type DiagramColors = Record<
  | 'ground'
  | 'box'
  | 'line'
  | 'zone'
  | 'ink'
  | 'muted'
  | 'faint'
  | 'accent'
  | 'onAccent'
  | 'good'
  | 'goodLine',
  string
>

/** The picture's rules, scoped to `scope`, shared by the page and the files. */
export function diagramPictureCss(scope: string, color: DiagramColors, font: string): string {
  return (
    `${scope} text{font-family:${font}}` +
    `${scope} .label{font-size:${DIAGRAM_TYPE.label.size}px;font-weight:${DIAGRAM_TYPE.label.weight};fill:${color.ink}}` +
    `${scope} .sub{font-size:${DIAGRAM_TYPE.sub.size}px;fill:${color.muted}}` +
    `${scope} .node:not(.zone) text{text-anchor:middle}` +
    `${scope} rect{fill:${color.box};stroke:${color.line}}` +
    `${scope} .zone rect{fill:${color.zone}}` +
    `${scope} .accent rect{fill:${color.accent};stroke:none}` +
    `${scope} .accent text{fill:${color.onAccent}}` +
    `${scope} .good rect{fill:${color.good};stroke:${color.goodLine}}` +
    `${scope} .edge{fill:none;stroke:${color.faint};stroke-width:1.5;stroke-dasharray:5 4}` +
    `${scope} .head{fill:${color.faint}}` +
    `${scope} .ground{fill:${color.ground};stroke:none}`
  )
}
