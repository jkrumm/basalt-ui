/**
 * `basalt-ui shot detect [--out <dir>] [--lint <oxlint-json-file>] [--facts <dir|file.tsx>] [--verdict <file>]` — the deterministic floor under
 * the design reviewer: the [measured] items, read from `metrics.json` with no model in the loop,
 * plus the `basalt/*` diagnostics of an `oxlint --format json` report. Contrast is axe's, not read.
 *
 * Severity (P0 = broken, P1 = a rubric item fails, P2 = degraded, P3 = polish). P0 and P1 fail the
 * run (exit 2); P2 and P3 are listed (exit 0). Findings run content → layout → style.
 *
 * | rule                            | layer   | severity                                    |
 * |-|-|-|
 * | scan/shot-error, scan/no-anchors| content | P0                                          |
 * | craft-7/states-ignored          | content | P1; P2 when rest already draws the state    |
 * | craft-1/scale-error             | layout  | P1                                          |
 * | craft-1/off-scale-inset, -gap   | layout  | P1; P3 when every off value is within 1 px  |
 * | craft-3/empty-region            | layout  | P1 (not on a site; data-shot-short)         |
 * | craft-6/overlap, -hit-floor, -document-overflow | layout | P1                      |
 * | craft-6/control-overlap         | layout  | P1                                          |
 * | craft-6/picture-over-text, -leaves-tile | layout | P1                             |
 * | craft-6/cut-figure              | layout  | P1                                          |
 * | craft-6/cut-text                | layout  | P1 (a cut meant to be there: data-shot-cut) |
 * | craft-3/empty-tile              | layout  | P1 (on a site only)                         |
 * | craft-3/lone-tile               | layout  | P2 (on a site only)                         |
 * | craft-6/hidden-column           | layout  | P1                                          |
 * | craft-6/box-moved               | layout  | P2 (an anchor 2 px or more off between two paired states) |
 * | craft-7/empty-at-rest           | content | P2                                          |
 * | motion-1/still-picture          | content | P2                                          |
 * | motion-2/jump                   | layout  | P1 (a layout shift of 0.01 or more with no input) |
 * | craft-1/off-scale-radius        | style   | P1; P3 within 1 px (never a nested one)     |
 * | craft-1/nested-radius-step      | style   | P1                                          |
 * | craft-2/font-sizes              | style   | P1: over 3 text sizes or over 2 figure sizes (not on a site) |
 * | lint/basalt/<rule>              | style   | P1 for an error, P2 for a warning           |
 * | communication-5/repeated-* | content | P2 (`--facts`): a word, phrase or constant said in several places |
 * | density/words           | content | P2: the first window at 1800x1200 holds over the route's manifest `words` (450) |
 * | density/same-words      | content | P2: one text on over a third of a list's rows, five at least |
 * | density/cut-names       | content | P2: over a fifth of a list's names cut, or a cut name no hover gives |
 *
 * A site round (`metrics.json` `rubric: "content"`, written when the root the shot runs under is a `site`, or every served page is one in a directory holding a site and an app) is read by the content
 * rubric: no text or figure size cap, no empty region, and no nested radius step where
 * the parent's padding on every side is at least its radius; every other rule stays.
 * In every rubric, a child whose top-left corner lies on its parent's (`flush`) may share its radius.
 *
 * A box marked `data-shot-short="<reason>"` (a reading pane holding one short document) counts as filled for craft-3/empty-region
 * alone; its content is measured as any other, and an empty reason declares nothing. The run lists it.
 *
 * A subtree under `data-shot-exclude="<name>"` takes no craft-1 or craft-2 finding; the document's overflow (craft-6) still counts it. The run lists it.
 *
 * A round's result is its counts by severity: there is no score.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'

import { rootRelative } from '../file-name'

import {
  AT_REST_NOTE,
  LAST_SHOT,
  OVERLAY_SLOTS,
  PAGE_ANCHOR,
  SHOT_METRICS,
  WORD_BUDGET,
  WORD_VIEWPORT,
  parseViewport,
} from './types'
import type { AnchorMetrics, Scale, ShotMetrics, Sides } from './types'
import { countFacts } from './facts'
import type { FactCount, FactFile } from './facts'
import { verdictLine, writeVerdict } from './verdict'
import type { RoundVerdict } from './verdict'

export type Severity = 'P0' | 'P1' | 'P2' | 'P3'
export type Layer = 'content' | 'layout' | 'style'

export type Finding = {
  /** Stable id: `<craft-n | scan | lint>/<kebab-name>`. */
  rule: string
  severity: Severity
  layer: Layer
  /** The component (anchor name), or the source file of a lint diagnostic. */
  anchor: string
  route?: string
  /** `<scheme>/<viewport>` of every render showing the defect. */
  where: string[]
  /** The file and field the defect is read from. */
  cite: string
  defect: string
}

/** The slice of an `oxlint --format json` report detect reads. */
export type LintReport = {
  diagnostics: {
    message?: string
    code?: string
    severity?: string
    filename?: string
    labels?: { span?: { line?: number; column?: number } }[]
  }[]
}

export type DetectDeps = { now?: () => Date; log?: (line: string) => void }

const LAYERS: readonly Layer[] = ['content', 'layout', 'style']
const SEVERITIES: readonly Severity[] = ['P0', 'P1', 'P2', 'P3']
const FONT_SIZE_LIMIT = 3
/** The figure ladder: a hero figure and a stat figure (a strip stat, a tile count) beside it. */
const FIGURE_SIZE_LIMIT = 2
const EMPTY_LIMIT = 0.4
const NESTED_MIN_STEP_PX = 3
const POLISH_PX = 1
/** A box that sits more than this far from where it sat in the paired state has moved: the overlap test's threshold. */
const MOVE_PX = 2
const USAGE_LINE =
  'usage: basalt-ui shot detect [--out <dir>] [--lint <oxlint-json-file>] [--facts <dir|file.tsx>] [--verdict <file>]\n' +
  "  --verdict <page plan> appends the round's one-line verdict to the page plan; run it again after the reviewer wrote last.json"

class DetectError extends Error {}

const countsOf = (findings: readonly Finding[]): Record<Severity, number> =>
  Object.fromEntries(
    SEVERITIES.map((s) => [s, findings.filter((f) => f.severity === s).length]),
  ) as Record<Severity, number>

const where = (a: { scheme: string; viewport: string }): string => `${a.scheme}/${a.viewport}`
const SIDE_NAMES: (keyof Sides)[] = ['top', 'right', 'bottom', 'left']
/** A layout shift of this score or more with no recent input is a jump: the browser's own score, read from its record. */
const JUMP_SCORE = 0.01

type Draft = Omit<Finding, 'where'> & { where: string }

/** Distance from `value` to the nearest step; 0 and `'full'` need no step. */
function offScale(value: number | 'full', steps: readonly number[]): number | null {
  if (value === 'full' || value === 0 || steps.length === 0) return null
  const nearest = Math.min(...steps.map((s) => Math.abs(s - value)))
  return nearest < 0.011 ? null : nearest
}

const stepsText = (steps: Record<string, number>): string =>
  [...new Set(Object.values(steps))].sort((a, b) => a - b).join(', ')

/** A nested surface's nearest nested ancestor: by its DOM index, or (metrics without the index) the longest path prefix. */
function nestedParent(
  nested: AnchorMetrics['nested'],
  child: AnchorMetrics['nested'][number],
): AnchorMetrics['nested'][number] | undefined {
  if (child.parent === null) return undefined
  if (child.parent !== undefined) return nested[child.parent]
  return nested
    .filter((n) => n !== child && child.path.startsWith(`${n.path} > `))
    .sort((x, y) => y.path.length - x.path.length)[0]
}

/** The findings of one measured anchor in one scheme × viewport. */
function anchorFindings(
  a: AnchorMetrics,
  scale: Scale | undefined,
  viewports: readonly string[],
  content: boolean,
): Draft[] {
  const base = { anchor: a.name, route: a.route, where: where(a) }
  const cite = (field: string): string => `metrics.json anchors[${a.name} ${where(a)}].${field}`
  const out: Draft[] = []
  const add = (rule: string, severity: Severity, layer: Layer, field: string, defect: string) =>
    out.push({ ...base, rule, severity, layer, cite: cite(field), defect })

  if (scale) {
    const sides = SIDE_NAMES.map((side) => ({ at: side, v: a.padding[side], nested: false }))
    const gaps = (['row', 'column'] as const).map((axis) => ({
      at: axis,
      v: a.gap[axis],
      nested: false,
    }))
    const radii = [
      { at: '', v: a.radius, nested: false },
      ...a.nested
        .filter((n) => !n.device)
        .map((n) => ({ at: `nested ${n.path}`, v: n.radius, nested: true })),
    ]
    const groups = [
      ['inset', 'layout', 'Padding', 'padding', scale.spacing, sides],
      ['gap', 'layout', 'Gap', 'gap', scale.spacing, gaps],
      ['radius', 'style', 'Radius', 'radius', scale.radius, radii],
    ] as const
    for (const [rule, layer, label, field, steps, items] of groups) {
      const off = items.flatMap(({ at, v, nested }) => {
        const d = offScale(v, Object.values(steps))
        return d === null ? [] : [{ at, v, d, nested }]
      })
      if (off.length === 0) continue
      const polish = off.every((o) => o.d <= POLISH_PX)
      add(
        `craft-1/off-scale-${rule}`,
        off.some((o) => o.nested) || !polish ? 'P1' : 'P3',
        layer,
        field,
        `${label} ${off.map((o) => `${o.at} ${o.v}px`.trim()).join(', ')} is not a ${steps === scale.radius ? 'radius' : 'spacing'} step (${stepsText(steps)}).`,
      )
    }
  }
  // An open overlay's own radius is its screen edge's (the sheet's top corners, the dialog's frame); what it holds sits in its
  // padded header, body and footer, so a surface directly on it has no corner to step from. Its nested surfaces still step.
  const overlay = OVERLAY_SLOTS.some((slot) => a.name === slot || a.name.startsWith(`${slot}-`))
  // Each nested surface against its nearest painted ancestor (by DOM index), else the anchor.
  for (const child of a.nested) {
    if (child.control || child.device) continue
    const parent = nestedParent(a.nested, child)
    if (parent?.device) continue
    if (overlay && !parent) continue
    const parentRadius = parent ? parent.radius : a.radius
    if (typeof parentRadius !== 'number' || typeof child.radius !== 'number') continue
    if (parentRadius === 0 || child.radius === 0) continue
    // A corner drawn on the parent's own (a code block's title bar): equal, or a 1 px border less, is one corner.
    if (child.flush && Math.abs(parentRadius - child.radius) <= 1) continue
    // A site's well pads its child by at least its own radius: the two corners never meet, so
    // there is no step to see. An app round keeps the step at any inset.
    if (content && Math.min(...Object.values((parent ?? a).padding)) >= parentRadius) continue
    if (Math.abs(parentRadius - child.radius) >= NESTED_MIN_STEP_PX) continue
    add(
      'craft-1/nested-radius-step',
      'P1',
      'style',
      `nested[${child.path}]`,
      `Nested surface radius ${child.radius}px is within ${NESTED_MIN_STEP_PX}px of its parent's ${parentRadius}px.`,
    )
  }
  // A content site's prose sets its own type ladder, and a short page is short: neither cap measures it.
  const sizes = [...new Set(a.fontSizes)]
  if (!content && sizes.length > FONT_SIZE_LIMIT)
    add(
      'craft-2/font-sizes',
      'P1',
      'style',
      'fontSizes',
      `${sizes.length} distinct font sizes (${sizes.sort((x, y) => x - y).join(', ')}px); the limit is ${FONT_SIZE_LIMIT}.`,
    )
  const figures = [...new Set(a.figureSizes ?? [])]
  if (!content && figures.length > FIGURE_SIZE_LIMIT)
    add(
      'craft-2/font-sizes',
      'P1',
      'style',
      'figureSizes',
      `${figures.length} distinct figure sizes (${figures.sort((x, y) => x - y).join(', ')}px); the limit is ${FIGURE_SIZE_LIMIT}.`,
    )
  if (!content && a.emptyRatio >= EMPTY_LIMIT)
    add(
      'craft-3/empty-region',
      'P1',
      'layout',
      'emptyRatio',
      `${Math.round(a.emptyRatio * 100)}% of the component's height is an empty region; the limit is ${EMPTY_LIMIT * 100}%.`,
    )
  const listed = (items: string[]): string =>
    `${items.slice(0, 3).join('; ')}${items.length > 3 ? '; …' : ''}`
  const [overlaps, small] = [a.overlaps ?? [], a.small ?? []]
  if (overlaps.length > 0)
    add(
      'craft-6/overlap',
      'P1',
      'layout',
      'overlaps',
      `Text boxes cover each other: ${listed(overlaps)}.`,
    )
  const touching = a.controlOverlaps ?? []
  if (touching.length > 0)
    add(
      'craft-6/control-overlap',
      'P1',
      'layout',
      'controlOverlaps',
      `Controls cover each other: ${listed(touching)}.`,
    )
  const covered = a.coveredText ?? []
  if (covered.length > 0)
    add(
      'craft-6/picture-over-text',
      'P1',
      'layout',
      'coveredText',
      `A picture covers text: ${listed(covered)}.`,
    )
  const leaving = a.leavingTile ?? []
  if (leaving.length > 0)
    add(
      'craft-6/leaves-tile',
      'P1',
      'layout',
      'leavingTile',
      `Content runs out of its tile: ${listed(leaving)}.`,
    )
  const cut = a.cutText ?? []
  if (cut.length > 0)
    add(
      'craft-6/cut-text',
      'P1',
      'layout',
      'cutText',
      `Text is cut off: ${listed(cut)}. A cut meant to be there takes data-shot-cut="<reason>".`,
    )
  // A site's tile grid: an app's empty card is craft-3/empty-region.
  const hollow = content ? (a.emptyTiles ?? []) : []
  if (hollow.length > 0)
    add(
      'craft-3/empty-tile',
      'P1',
      'layout',
      'emptyTiles',
      `A grid tile is largely empty: ${listed(hollow)}; the limit is ${EMPTY_LIMIT * 100}% and 60 px.`,
    )
  const lone = content ? (a.loneTiles ?? []) : []
  if (lone.length > 0)
    add(
      'craft-3/lone-tile',
      'P2',
      'layout',
      'loneTiles',
      `A grid ends in a mostly empty row: ${listed(lone)}.`,
    )
  // A table column the plan hides is read where the table is widest (hidden at every tier there) and narrowest (no card
  // slot), so a page that drops a column on purpose at a phone is not flagged for it.
  const widths = viewports.map((v) => parseViewport(v)?.width ?? 0)
  const here = parseViewport(a.viewport)?.width ?? 0
  const hidden = here >= Math.max(...widths) ? (a.hiddenColumns ?? []) : []
  const cardLeft = here <= Math.min(...widths) ? (a.cardLeftColumns ?? []) : []
  if (hidden.length > 0)
    add(
      'craft-6/hidden-column',
      'P1',
      'layout',
      'hiddenColumns',
      `Table columns hidden at every tier of the widest viewport: ${listed(hidden)}. The plan keeps priority 1 and 2 only while they sum to 800 px, and a column sum above 1800 px stays reduced (see \`col\`).`,
    )
  if (cardLeft.length > 0)
    add(
      'craft-6/hidden-column',
      'P1',
      'layout',
      'cardLeftColumns',
      `Table columns in no phone card slot (left in the detail: their kind's default or a full slot; set \`card\`): ${listed(cardLeft)}.`,
    )
  const resting = a.emptyAtRest ?? []
  if (resting.length > 0)
    add(
      'craft-7/empty-at-rest',
      'P2',
      'content',
      'emptyAtRest',
      `The rest frame draws its empty phase: ${listed(resting)}. If data is loaded, \`empty\` was passed without the query (a Phase applies it always) or the query's data is no array (give \`empty.when\`).`,
    )
  if (small.length > 0)
    add(
      'craft-6/hit-floor',
      'P1',
      'layout',
      'small',
      `Controls under the 24 px hit floor: ${listed(small)}.`,
    )
  return out
}

function lintFindings(report: LintReport): Draft[] {
  return report.diagnostics.flatMap((d) => {
    const id = /^basalt\((.+)\)$/.exec(d.code ?? '')?.[1]
    if (!id) return []
    const span = d.labels?.[0]?.span
    const file = d.filename ?? '?'
    return [
      {
        rule: `lint/basalt/${id}`,
        severity: d.severity === 'error' ? 'P1' : 'P2',
        layer: 'style',
        anchor: file,
        where: '',
        cite: `${file}:${span?.line ?? 0}:${span?.column ?? 0}`,
        defect: d.message ?? `basalt/${id}`,
      } satisfies Draft,
    ]
  })
}

/**
 * Each anchor measured on both routes of a state pair (`m.pairs`) whose left, top or width differs by more than MOVE_PX.
 * Height is not compared: a state that adds rows grows its card on purpose. No `pairs` or no `at`: nothing to read.
 */
function moveFindings(m: ShotMetrics): Draft[] {
  const sat = new Map<string, AnchorMetrics>()
  for (const a of m.anchors) {
    const key = [a.route, a.name, a.scheme, a.viewport].join('|')
    if (a.at && !sat.has(key)) sat.set(key, a)
  }
  return (m.pairs ?? []).flatMap((pair) =>
    [...sat.values()].flatMap((to) => {
      const from = sat.get([pair.from, to.name, to.scheme, to.viewport].join('|'))
      if (to.route !== pair.route || !from?.at || !to.at) return []
      const moved = [
        ['left', to.at.left - from.at.left],
        ['top', to.at.top - from.at.top],
        ['width', to.box.width - from.box.width],
      ].flatMap(([axis, by]) =>
        Math.abs(by as number) > MOVE_PX
          ? [`${Math.round(Math.abs(by as number) * 100) / 100} px (${axis as string})`]
          : [],
      )
      if (moved.length === 0) return []
      return [
        {
          rule: 'craft-6/box-moved',
          severity: 'P2',
          layer: 'layout',
          anchor: to.name,
          route: pair.route,
          where: where(to),
          cite: `metrics.json anchors[${pair.route} ${to.name} ${where(to)}].at`,
          defect: `'${to.name}' moves ${moved.join(', ')} from ${pair.from} to the state '${pair.name}' (${pair.route}).`,
        } satisfies Draft,
      ]
    }),
  )
}

/** A list's repeated text is noted from this many rows, when those are over a third of the list. */
const REPEAT_ROWS = 5
/** Over this share of a list's names cut is noted. */
const CUT_SHARE = 0.2

/** The three readings of how much a page says (`PageDensity`): noted, never failing. */
function densityFindings(m: ShotMetrics): Draft[] {
  return (m.pages ?? []).flatMap((p) => {
    const { density } = p
    if (!density) return []
    const at = where(p)
    const found = (rule: string, anchor: string, field: string, defect: string): Draft => ({
      rule,
      severity: 'P2',
      layer: 'content',
      anchor,
      route: p.route,
      where: at,
      cite: `metrics.json pages[${p.route} ${at}].density.${field}`,
      defect,
    })
    const out: Draft[] = []
    const budget =
      m.wordBudgets?.[p.route] ?? m.wordBudgets?.[p.route.replace(/[?#].*$/, '')] ?? WORD_BUDGET
    if (p.viewport === WORD_VIEWPORT && density.words > budget)
      out.push(
        found(
          'density/words',
          PAGE_ANCHOR,
          'words',
          `${density.words} words in main in the first window at ${WORD_VIEWPORT}; the route's number is ${budget} (manifest \`words\`, ${WORD_BUDGET} when unnamed).`,
        ),
      )
    // A phone has no hover and cuts by design of its width: names are read where a pointer is.
    const phone = (parseViewport(p.viewport)?.width ?? 0) < 600
    density.lists.forEach((list, i) => {
      for (const { text, rows } of list.repeated)
        if (rows >= REPEAT_ROWS && rows > list.rows / 3)
          out.push(
            found(
              'density/same-words',
              list.list,
              `lists[${i}].repeated`,
              `'${text}' stands on ${rows} of ${list.rows} rows of '${list.list}': say it once, or mark the rows that differ.`,
            ),
          )
      if (phone || (list.cut <= list.rows * CUT_SHARE && list.bare.length === 0)) return
      const bare = list.bare.length > 0 ? `; no hover gives ${quoted(list.bare)}` : ''
      out.push(
        found(
          'density/cut-names',
          list.list,
          `lists[${i}].cut`,
          `${list.cut} of ${list.rows} names of '${list.list}' are cut (${quoted(list.names)})${bare}.`,
        ),
      )
    })
    return out
  })
}

const quoted = (names: readonly string[]): string =>
  names
    .slice(0, 3)
    .map((name) => `'${name}'`)
    .join(', ')

/** Whether an app's pages were read for words and none at the one window the number is held at. */
const wordsUnread = (m: ShotMetrics): boolean =>
  (m.pages ?? []).some((p) => p.density) &&
  !(m.pages ?? []).some((p) => p.density && p.viewport === WORD_VIEWPORT)

/** Every deterministic finding of one round, grouped across scheme × viewport, content → layout → style. */
export function detectFindings(m: ShotMetrics, lint?: LintReport): Finding[] {
  const drafts: Draft[] = []
  const scan = { layer: 'content', where: '' } as const
  if (m.anchors.length === 0)
    drafts.push({
      ...scan,
      rule: 'scan/no-anchors',
      severity: 'P0',
      anchor: '—',
      cite: 'metrics.json anchors',
      defect: 'The round measured no component: no anchor rendered.',
    })
  for (const s of m.shots) {
    const at = `${s.name} ${s.scheme}/${s.viewport}/${s.state}`
    if (s.status === 'error')
      drafts.push({
        ...scan,
        rule: 'scan/shot-error',
        severity: 'P0',
        anchor: s.name === PAGE_ANCHOR ? `${PAGE_ANCHOR} (full page)` : s.name,
        route: s.route,
        where: `${s.scheme}/${s.viewport}/${s.state}`,
        cite: `metrics.json shots[${at}]`,
        defect: `The shot failed${s.note ? `: ${s.note}` : ''}.`,
      })
    if (s.ignored)
      drafts.push({
        ...scan,
        rule: 'craft-7/states-ignored',
        severity: 'P1',
        anchor: s.name,
        route: s.route,
        where: `${s.scheme}/${s.viewport}`,
        cite: `metrics.json shots[${at}].ignored`,
        defect: `The ${s.state} crop is identical to the ready crop: the page ignored ?shot-state=${s.state}, so the state was never scored. A frame obeys by itself when its \`phase\` is the query; route the result through shotState() from basalt-ui/data for text drawn outside a frame.`,
      })
    // Every state, `empty` too: `empty-at-rest` reads only the anchor's own subtree, not a wrapper's phase.
    if (s.note?.includes(AT_REST_NOTE))
      drafts.push({
        ...scan,
        rule: 'craft-7/states-ignored',
        severity: 'P2',
        anchor: s.name,
        route: s.route,
        where: `${s.scheme}/${s.viewport}`,
        cite: `metrics.json shots[${at}].note`,
        defect: `The rest frame already draws ${s.state}, so ?shot-state=${s.state} scored nothing. Check why the live data sits there.`,
      })
  }
  for (const p of m.pages ?? []) {
    const page = { ...scan, layer: 'layout', route: p.route, where: where(p) } as const
    const cite = (field: string): string => `metrics.json pages[${p.route} ${where(p)}].${field}`
    if (p.overflowX > 0)
      drafts.push({
        ...page,
        rule: 'craft-6/document-overflow',
        severity: 'P1',
        anchor: PAGE_ANCHOR,
        cite: cite('overflowX'),
        defect: `The document is ${p.overflowX}px wider than the viewport.`,
      })
    for (const { anchor, name, text } of p.cutFigures ?? [])
      drafts.push({
        ...page,
        rule: 'craft-6/cut-figure',
        severity: 'P1',
        anchor,
        cite: cite('cutFigures'),
        defect: `The figure '${text}'${name ? ` of '${name}'` : ''} is cut to an ellipsis.`,
      })
  }
  // The live window of `--film`: real time, the picture's own box and the layout shifts of the same seconds.
  for (const f of m.film ?? []) {
    const live = f.live
    if (!live) continue
    // The film is 1440x900, light, one route per round.
    const screen = { ...scan, route: f.route, where: 'light/1440x900' } as const
    const hashes = new Set(live.frames.map((frame) => frame.hash))
    if (live.picture !== null && live.frames.length > 1 && hashes.size === 1)
      drafts.push({
        ...screen,
        rule: 'motion-1/still-picture',
        severity: 'P2',
        layer: 'content',
        anchor: live.picture,
        cite: `metrics.json film[${f.route}].live.frames`,
        defect: `The picture ${live.picture} is the same in all ${live.frames.length} live frames, 0 to 5 s from the load: nothing in it moves on its own.`,
      })
    for (const jump of live.jumps)
      if (jump.value >= JUMP_SCORE)
        drafts.push({
          ...screen,
          rule: 'motion-2/jump',
          severity: 'P1',
          layer: 'layout',
          anchor: jump.node,
          cite: `metrics.json film[${f.route}].live.jumps`,
          defect: `${jump.node} moved with no input at ${jump.at} ms: a layout shift of ${jump.value.toFixed(3)}, at or over ${JUMP_SCORE}.`,
        })
  }
  if (m.scaleError || m.scale.length === 0)
    drafts.push({
      ...scan,
      layer: 'layout',
      rule: 'craft-1/scale-error',
      severity: 'P1',
      anchor: '—',
      cite: 'metrics.json scale',
      defect: `The theme scale was not read${m.scaleError ? ` (${m.scaleError})` : ''}, so Craft 1 is unverified.`,
    })
  for (const a of m.anchors)
    drafts.push(
      ...anchorFindings(
        a,
        m.scale.find(
          (s) =>
            s.scheme === a.scheme && s.viewport === a.viewport && (s.route ?? a.route) === a.route,
        ),
        m.viewports,
        m.rubric === 'content',
      ),
    )
  drafts.push(...moveFindings(m))
  drafts.push(...densityFindings(m))
  if (lint) drafts.push(...lintFindings(lint))

  const grouped = new Map<string, Finding>()
  for (const d of drafts) {
    const key = [
      d.rule,
      d.route ?? '',
      d.anchor,
      d.cite.replace(/ (?:light|dark)\/[^\s\]]+/, ''),
      d.defect,
    ].join('|')
    const hit = grouped.get(key)
    if (hit) {
      if (d.where && !hit.where.includes(d.where)) hit.where.push(d.where)
    } else {
      grouped.set(key, { ...d, where: d.where ? [d.where] : [] })
    }
  }
  return sortFindings([...grouped.values()])
}

/** What a page declared away, one entry a route and name. */
function declaredOf(m: ShotMetrics, key: 'excluded' | 'short'): { route: string; name: string }[] {
  const entries = (m.pages ?? []).flatMap((page) =>
    (page[key] ?? []).map((name) => ({ route: page.route, name })),
  )
  return [...new Map(entries.map((e) => [`${e.route} ${e.name}`, e])).values()]
}

/** The subtrees `data-shot-exclude` left unmeasured. */
export const excludedOf = (m: ShotMetrics): { route: string; name: string }[] =>
  declaredOf(m, 'excluded')

/** Content, then layout, then style; within a layer the most severe first. */
function sortFindings(findings: Finding[]): Finding[] {
  return findings.toSorted(
    (x, y) =>
      LAYERS.indexOf(x.layer) - LAYERS.indexOf(y.layer) ||
      SEVERITIES.indexOf(x.severity) - SEVERITIES.indexOf(y.severity),
  )
}

function readJson(path: string, what: string): unknown {
  let text: string
  try {
    text = readFileSync(path, 'utf8')
  } catch (error) {
    throw new DetectError(`${what} ${path} is unreadable: ${(error as Error).message}`)
  }
  try {
    return JSON.parse(text)
  } catch {
    throw new DetectError(`${what} ${path} is not valid JSON`)
  }
}

function readMetrics(path: string): ShotMetrics {
  const m = readJson(path, SHOT_METRICS) as Partial<ShotMetrics> | null
  if (!m || m.version !== 1 || !Array.isArray(m.anchors) || !Array.isArray(m.shots))
    throw new DetectError(
      `metrics.json ${path} is not a shot output (version 1 with anchors and shots)`,
    )
  return { ...m, scale: Array.isArray(m.scale) ? m.scale : [] } as ShotMetrics
}

/** An oxlint report read for `root`: a file named as a `file:` URL reads as the same root-relative path a plain name does. */
function readLint(path: string, root: string): LintReport {
  const report = readJson(path, '--lint file') as Partial<LintReport> | null
  if (!report || !Array.isArray(report.diagnostics))
    throw new DetectError(
      `--lint file ${path} is not an oxlint JSON report (no "diagnostics" array)`,
    )
  return {
    ...report,
    diagnostics: report.diagnostics.map((d) =>
      typeof d.filename !== 'string' ? d : { ...d, filename: rootRelative(root, d.filename) },
    ),
  } as LintReport
}

/** The out dir to read: `--out`, else the last round's (`.basalt/last-shot.json`). */
function outDirOf(cwd: string, out: string | undefined): string {
  if (out) return resolve(cwd, out)
  const named = (readJson(join(cwd, LAST_SHOT), LAST_SHOT) as { out?: unknown } | null)?.out
  if (typeof named !== 'string' || !named) throw new DetectError(`${LAST_SHOT} names no out dir`)
  return resolve(cwd, named)
}

/**
 * The page's `.tsx` files, recursively and without the tests, in path order so every run counts the same text. A
 * file-routed page is one file among its siblings, so a `.tsx` path counts that file alone.
 */
function factFiles(dir: string, cwd: string): FactFile[] {
  if (dir.endsWith('.tsx') && existsSync(dir) && statSync(dir).isFile())
    return [{ path: relative(cwd, dir), text: readFileSync(dir, 'utf8') }]
  let names: string[]
  try {
    names = readdirSync(dir, { encoding: 'utf8', recursive: true })
  } catch (error) {
    throw new DetectError(`--facts ${dir} is unreadable: ${(error as Error).message}`)
  }
  return names
    .filter((name) => name.endsWith('.tsx') && !name.endsWith('.test.tsx'))
    .toSorted()
    .map((name) => {
      const path = join(dir, name)
      return { path: relative(cwd, path), text: readFileSync(path, 'utf8') }
    })
}

/** One P2 per fact the page says more than once, anchored at the page dir and cited to its files. */
function factFindings(
  facts: readonly FactCount[],
  anchor: string,
  files: readonly string[],
): Finding[] {
  return facts.map((fact): Finding => ({
    rule: `communication-5/repeated-${fact.kind}`,
    severity: 'P2',
    layer: 'content',
    anchor,
    where: [],
    cite: files.join(', '),
    defect: `${
      fact.kind === 'constant'
        ? `constant '${fact.text}' is read in ${fact.count} places`
        : `'${fact.text}' is said in ${fact.count} strings`
    }: cut it from all but one`,
  }))
}

/** The fact findings of the `.tsx` files under `dir`. */
function factsOf(dir: string, cwd: string): Finding[] {
  const files = factFiles(dir, cwd)
  return factFindings(
    countFacts(files),
    relative(cwd, dir) || '.',
    files.map((file) => file.path),
  )
}

/** The reviewer's result of the round, or undefined when it wrote none. */
function reviewerOf(outDir: string): RoundVerdict['reviewer'] {
  const path = join(outDir, 'last.json')
  if (!existsSync(path)) return undefined
  const last = readJson(path, 'last.json') as Partial<NonNullable<RoundVerdict['reviewer']>> | null
  if (typeof last?.counts?.P1 !== 'number')
    throw new DetectError(`last.json ${path} is not a reviewer result (counts.P1)`)
  return { counts: last.counts, degraded: last.degraded === true }
}

/** Records the round in the page plan, with the reviewer's result when it has written one. */
function recordVerdict(
  plan: string,
  outDir: string,
  round: Pick<RoundVerdict, 'at' | 'detect'>,
): void {
  const outName = basename(outDir)
  const line = verdictLine({ ...round, outName, reviewer: reviewerOf(outDir) })
  try {
    writeVerdict(plan, line, outName)
  } catch (error) {
    throw new DetectError(
      `--verdict ${plan} cannot be written: ${error instanceof Error ? error.message : String(error)}`,
    )
  }
}

/** A compact, plain-text table: severity, rule, component, where, defect. */
function table(findings: readonly Finding[], m: ShotMetrics | undefined): string[] {
  // Every render of the round; a state entry (`light/1440x900/empty`) matches none of them.
  const renders = (m?.schemes ?? []).flatMap((s) => (m?.viewports ?? []).map((v) => `${s}/${v}`))
  const all = (where: readonly string[]): boolean =>
    renders.length > 0 && renders.every((r) => where.includes(r))
  const rows = findings.map((f) => [
    f.severity,
    f.rule,
    f.route ? `${f.route} ${f.anchor}` : f.anchor,
    all(f.where) ? 'all' : f.where.join(','),
    f.defect,
  ])
  const widths = [0, 1, 2, 3].map((i) => Math.max(...rows.map((r) => (r[i] ?? '').length)))
  return rows.map((r) =>
    r
      .map((cell, i) => (i < 4 ? cell.padEnd(widths[i] ?? 0) : cell))
      .join('  ')
      .trimEnd(),
  )
}

/** `shot detect`: exit 0 (none, or only P2/P3), 2 on a P0/P1 finding, 1 scan failure. */
export async function detect(
  flags: readonly string[],
  cwd: string,
  deps: DetectDeps = {},
): Promise<number> {
  const log = deps.log ?? ((line: string) => console.log(line))
  try {
    let values: Partial<Record<'out' | 'lint' | 'facts' | 'verdict', string | undefined>>
    try {
      const parsed = parseArgs({
        args: [...flags],
        options: {
          out: { type: 'string' },
          lint: { type: 'string' },
          facts: { type: 'string' },
          verdict: { type: 'string' },
        },
        allowPositionals: true,
      })
      const [positional] = parsed.positionals
      if (positional !== undefined)
        throw new DetectError(
          `detect takes --out <dir>, not a positional ('${positional}'): basalt-ui shot detect --out ${positional}`,
        )
      values = parsed.values
    } catch (error) {
      throw new DetectError(
        `${error instanceof Error ? error.message : String(error)}\n${USAGE_LINE}`,
      )
    }
    // `--facts` without `--out` is the page's own count, run before any shot round: no out dir, no
    // detect.json. With `--out` the facts join that round's findings.
    const factsAlone = values.facts !== undefined && values.out === undefined
    if (factsAlone && values.lint !== undefined)
      throw new DetectError('--lint needs a shot round: pass --out <dir> with --facts')
    if (factsAlone && values.verdict !== undefined)
      throw new DetectError('--verdict needs a shot round: pass --out <dir> with --facts')
    const outDir = factsAlone ? undefined : outDirOf(cwd, values.out)
    const metricsPath = outDir === undefined ? undefined : join(outDir, SHOT_METRICS)
    if (metricsPath !== undefined && values.facts !== undefined && !existsSync(metricsPath))
      throw new DetectError(
        `--out with --facts needs ${metricsPath}; drop --out to count the facts alone`,
      )
    const metrics = metricsPath === undefined ? undefined : readMetrics(metricsPath)
    const facts = values.facts === undefined ? [] : factsOf(resolve(cwd, values.facts), cwd)
    const findings = metrics
      ? sortFindings([
          ...detectFindings(
            metrics,
            values.lint ? readLint(resolve(cwd, values.lint), cwd) : undefined,
          ),
          ...facts,
        ])
      : facts
    const counts = countsOf(findings)
    const excluded = metrics ? excludedOf(metrics) : []
    const short = metrics ? declaredOf(metrics, 'short') : []
    const kind = !metrics
      ? ' · facts only'
      : metrics.anchors.length === 0
        ? ' · nothing measured'
        : ''
    const at = (deps.now ?? (() => new Date()))().toISOString()
    const rel = outDir === undefined ? 'not written' : relative(cwd, join(outDir, 'detect.json'))
    if (outDir !== undefined) {
      try {
        mkdirSync(outDir, { recursive: true })
        writeFileSync(
          join(outDir, 'detect.json'),
          JSON.stringify(
            {
              version: 1,
              at,
              out: relative(cwd, outDir),
              counts,
              findings,
              ...(excluded.length > 0 && { excluded }),
              ...(short.length > 0 && { short }),
            },
            null,
            2,
          ) + '\n',
        )
      } catch (error) {
        throw new DetectError(
          `cannot write ${rel}: ${error instanceof Error ? error.message : String(error)}`,
        )
      }
      if (values.verdict !== undefined) {
        recordVerdict(resolve(cwd, values.verdict), outDir, { at, detect: { counts } })
        log(`[detect] verdict line -> ${values.verdict}`)
      }
    }
    const summary = SEVERITIES.filter((s) => counts[s] > 0)
      .map((s) => `${s} ${counts[s]}`)
      .join(', ')
    log(
      `[detect] ${findings.length === 0 ? 'no findings' : `${findings.length} findings (${summary})`}${kind} · ${rel}`,
    )
    for (const line of table(findings, metrics)) log(line)
    if (metrics && wordsUnread(metrics))
      log(`[detect] words not counted: no page was rendered at ${WORD_VIEWPORT}`)
    for (const { route, name } of excluded)
      log(`[detect] excluded from the measured checks: ${route} ${name}`)
    for (const { route, name } of short)
      log(`[detect] declared short, no empty region inside: ${route} ${name}`)
    return counts.P0 + counts.P1 > 0 ? 2 : 0
  } catch (error) {
    if (!(error instanceof DetectError)) throw error
    console.error(`basalt-ui shot detect: ${error.message}`)
    return 1
  }
}
