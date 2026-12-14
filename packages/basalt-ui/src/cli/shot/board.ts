/** `board.html`: one self-contained page (inline CSS, relative image paths) over a metrics.json. */
import { FILM_ANCHOR, FOLD_ANCHOR, PAGE_ANCHOR } from './types'
import type { AnchorMetrics, ShotMetrics, ShotRecord, ShotState, Viewport } from './types'

type Sheet = Pick<ShotMetrics, 'viewports' | 'states' | 'shots'>

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const CSS = `
:root{color-scheme:light dark;--bg:#fff;--fg:#18181b;--mut:#71717a;--line:#d4d4d8;--bad:#b91c1c}
@media(prefers-color-scheme:dark){:root{--bg:#09090b;--fg:#fafafa;--mut:#a1a1aa;--line:#3f3f46;--bad:#f87171}}
body{margin:0;padding:24px;background:var(--bg);color:var(--fg);font:13px/1.45 system-ui,sans-serif}
h1,h2,h3,h4{margin:0 0 8px}h2{margin-top:40px;border-bottom:1px solid var(--line)}section{margin:24px 0}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:16px}
figure{margin:0;border:1px solid var(--line);padding:6px;min-width:0}
figcaption,.mut{color:var(--mut);font-size:11px}img{max-width:100%;height:auto;display:block}
.empty{display:flex;align-items:center;justify-content:center;min-height:60px;color:var(--mut);border:1px dashed var(--line);text-align:center;padding:6px}
.empty.error,.bad{color:var(--bad);border-color:var(--bad)}
`

/** The keyboard frame's reading: per press, the live text and the focused element. */
const keysNote = (shot: ShotRecord): string =>
  shot.keys
    ? `${shot.keys.key} on ${shot.keys.host}: ` +
      shot.keys.presses
        .map((p, i) => `press ${i + 1} → focus ${p.focused}, live "${p.live}"`)
        .join('; ')
    : ''

/** A sheet's cell; `offset` shows one sheet's worth of a crop taller than a sheet, from that px down. */
const cell = (shot: ShotRecord | undefined, label: string, offset?: number): string => {
  const caption = (extra = ''): string => `<figcaption>${esc(label)}${extra}</figcaption>`
  if (!shot) return `<figure><div class="empty">not captured</div>${caption()}</figure>`
  const note = [shot.note, shot.ignored && 'ignored the state', keysNote(shot)]
    .filter(Boolean)
    .join(' · ')
  if (shot.status === 'ok' && shot.file) {
    const alt = esc(`${shot.name} ${label}`)
    const shift = offset === undefined ? '' : ` style="margin-top:-${offset}px"`
    const img = `<img src="${esc(shot.file)}" loading="lazy" alt="${alt}"${shift}>`
    const shown =
      offset === undefined
        ? img
        : `<div style="max-height:${SHEET_MAX_HEIGHT}px;overflow:hidden">${img}</div>`
    return `<figure>${shown}${caption(note && ` · ${esc(note)}`)}</figure>`
  }
  const why = note ? `: ${esc(note)}` : ''
  return `<figure><div class="empty ${shot.status}">${shot.status}${why}</div>${caption()}</figure>`
}

/** Every state of one anchor: a grid of scheme × viewport per state. */
const grid = (m: Sheet, route: string, name: string, state: string, offset?: number): string => {
  const at = (s: ShotRecord, scheme: string, viewport: string): boolean =>
    s.route === route &&
    s.name === name &&
    s.state === state &&
    s.scheme === scheme &&
    s.viewport === viewport
  const cells = m.viewports.flatMap((viewport) =>
    ['light', 'dark'].map((scheme) =>
      cell(
        m.shots.find((s) => at(s, scheme, viewport)),
        `${scheme} · ${viewport}`,
        offset,
      ),
    ),
  )
  return `<h4>${state}</h4><div class="grid">${cells.join('')}</div>`
}

/** A sheet's page width in px, and what a crop gets of it: one of two columns, inside the body's padding and the figure's frame. */
export const SHEET_WIDTH = 2000
export const SHEET_CELL_WIDTH = (SHEET_WIDTH - 2 * 24 - 8) / 2 - 14

/**
 * The px of rows planned per sheet (headings add about a hundred): one sheet's screenshot sets
 * the run's peak memory, and a taller image is unreadable once an image reader scales it down.
 */
export const SHEET_MAX_HEIGHT = 6000

/** A state's heading and the margin under its grid; a cell's frame and caption; a cell with no image. */
const STATE_HEAD = 40
const CELL_FRAME = 32
const EMPTY_CELL = 63

/** `slice`: one sheet's worth of a single row that is taller than a sheet. */
export type SheetPart = {
  states: ShotState[]
  viewports: Viewport[]
  slice?: { index: number; count: number }
}

/**
 * Splits an anchor's sheet so that none is taller than `SHEET_MAX_HEIGHT`: whole states share a
 * sheet while they fit, a state taller than one sheet splits by viewport, and a crop taller than
 * one sheet continues on the next. `imageHeight` is a row's image as the sheet draws it, 0 for none.
 */
export function planSheets(
  states: readonly ShotState[],
  viewports: readonly Viewport[],
  imageHeight: (state: ShotState, viewport: Viewport) => number,
): SheetPart[] {
  const image = (state: ShotState, viewport: Viewport): number =>
    imageHeight(state, viewport) || EMPTY_CELL
  const height = (state: ShotState, rows: readonly Viewport[]): number =>
    rows.reduce((sum, viewport) => sum + image(state, viewport) + CELL_FRAME, STATE_HEAD)
  const parts: SheetPart[] = []
  let used = Number.POSITIVE_INFINITY
  for (const state of states) {
    const whole = height(state, viewports)
    if (whole <= SHEET_MAX_HEIGHT) {
      if (used + whole > SHEET_MAX_HEIGHT) {
        parts.push({ states: [], viewports: [...viewports] })
        used = 0
      }
      parts.at(-1)?.states.push(state)
      used += whole
      continue
    }
    used = Number.POSITIVE_INFINITY
    let rows: Viewport[] = []
    const flush = (): void => {
      if (rows.length > 0) parts.push({ states: [state], viewports: rows })
      rows = []
    }
    for (const viewport of viewports) {
      const count = Math.ceil(image(state, viewport) / SHEET_MAX_HEIGHT)
      if (count > 1) {
        flush()
        for (let index = 0; index < count; index++)
          parts.push({ states: [state], viewports: [viewport], slice: { index, count } })
        continue
      }
      if (height(state, [...rows, viewport]) > SHEET_MAX_HEIGHT) flush()
      rows.push(viewport)
    }
    flush()
  }
  return parts
}

/** One contact sheet of an anchor: its states × scheme × viewports, labelled, on one standalone page. */
export function buildSheet(
  route: string,
  name: string,
  m: Sheet & Pick<SheetPart, 'slice'>,
): string {
  const { slice } = m
  const offset = slice && slice.index * SHEET_MAX_HEIGHT
  const body = m.states.map((state) => grid(m, route, name, state, offset)).join('')
  const part = slice ? ` · slice ${slice.index + 1} of ${slice.count}` : ''
  // Lazy images never load in a screenshot taken straight after `load`.
  return (
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${CSS}</style></head><body>` +
    `<h3>${esc(name)} <span class="mut">${esc(route)}${part}</span></h3>${body}</body></html>`
  ).replaceAll(' loading="lazy"', '')
}

const metricsLine = (a: AnchorMetrics): string =>
  `${a.scheme}/${a.viewport} ${a.box.width}×${a.box.height} · radius ${a.radius} · font ${a.fontSizes.join(', ')}${a.figureSizes?.length ? ` · figure ${a.figureSizes.join(', ')}` : ''} · empty ${a.emptyRatio}`

export function buildBoard(m: ShotMetrics): string {
  const sections = m.routes.map((route) => {
    const names = [
      ...new Set(
        m.shots
          .filter(
            (s) => s.route === route && ![PAGE_ANCHOR, FOLD_ANCHOR, FILM_ANCHOR].includes(s.name),
          )
          .map((s) => s.name),
      ),
    ]
    // The first screen has its own two sizes, whatever the round's viewports are.
    const folds = m.shots.filter((s) => s.route === route && s.name === FOLD_ANCHOR)
    const fold = folds.length
      ? `<h3>first screen</h3>${grid({ ...m, viewports: [...new Set(folds.map((s) => s.viewport))] }, route, FOLD_ANCHOR, 'rest')}`
      : ''
    const film = m.shots
      .filter((s) => s.route === route && s.name === FILM_ANCHOR)
      .map((s) => `<p class="bad">${esc(s.note ?? 'film failed')}</p>`)
    const anchors = names.map((name) => {
      const metrics = m.anchors.filter((a) => a.route === route && a.name === name).map(metricsLine)
      const states = m.states.map((state) => grid(m, route, name, state)).join('')
      return `<section><h3>${esc(name)}</h3>${states}<p class="mut">${metrics.map(esc).join('<br>') || 'no metrics (the anchor never rendered)'}</p></section>`
    })
    const wide = (m.pages ?? []).filter((p) => p.route === route && p.overflowX > 0)
    const overflow = wide.map(
      (p) =>
        `<p class="bad">${p.scheme}/${p.viewport}: document ${p.overflowX}px wider than the viewport</p>`,
    )
    const body = anchors.join('') || '<p class="mut">no anchors on this route</p>'
    const pages = m.states
      .filter(
        (state) =>
          state === 'rest' ||
          m.shots.some((s) => s.route === route && s.name === PAGE_ANCHOR && s.state === state),
      )
      .map((state) => grid(m, route, PAGE_ANCHOR, state))
    return `<h2>${esc(route)}</h2>${film.join('')}${fold}<h3>full page</h3>${pages.join('')}${overflow.join('')}${body}`
  })
  const scale = m.scale[0]
  const steps = scale
    ? `<p class="mut">scale: spacing ${Object.values(scale.spacing).join(' ')} · radius ${Object.values(scale.radius).join(' ')} · font ${Object.values(scale.fontSizes).join(' ')}</p>`
    : ''
  const scaleError = m.scaleError
    ? `<p class="bad">scale unavailable: ${esc(m.scaleError)}</p>`
    : ''
  return (
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>basalt-ui shot</title><style>${CSS}</style></head><body>` +
    `<h1>basalt-ui shot</h1><p class="mut">${esc(m.base)} · ${esc(m.generatedAt)} · states: ${m.states.join(', ')}</p>${scaleError}${steps}${sections.join('')}</body></html>\n`
  )
}
