/**
 * The class names an app writes that the 3.x theme does not emit: `tailwind.css` clears the color,
 * shadow, radius, text and breakpoint namespaces, so a dead class builds green and draws nothing.
 * Read by regex from string literals and `@apply` lines, so it reports and never fails a gate.
 */
import {
  BRIDGE_BREAKPOINTS,
  BRIDGE_COLORS,
  BRIDGE_RADII,
  BRIDGE_SHADOWS,
  BRIDGE_TYPE_STEPS,
} from '../../tokens/bridge-sheet'
import type { Census } from './census'

export const BRIDGE_IMPORT = 'basalt-ui/bridge.css'

export interface ClassUse {
  /** The utility without variants (`rounded-lg`), or the variant (`sm:`). */
  name: string
  count: number
  /** `file:line` places. */
  at: string[]
}

export interface LostClass extends ClassUse {
  /** Whether `@import '${BRIDGE_IMPORT}'` makes it emit again. */
  bridge: boolean
}

export interface ClassReport {
  lost: LostClass[]
  /** `md:` and `xl:` uses: they emit, at the size classes instead of Tailwind's widths. */
  moved: ClassUse[]
}

type Theme = 'breakpoint' | 'radius' | 'shadow' | 'text' | 'color' | 'font'

const PALETTE =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|mauve|olive|mist|taupe'
const COLOR_HEAD =
  '(?:bg|text|border(?:-[trblxyse])?|ring-offset|ring|outline|fill|stroke|from|via|to|divide|placeholder|decoration|accent|caret|inset-ring|inset-shadow|drop-shadow|shadow)'
const PALETTE_CLASS = new RegExp(`^${COLOR_HEAD}-((?:${PALETTE})-(?:50|[1-9]00|950)|white|black)$`)
/** `primary` and `primary-foreground` emit without the bridge (as ink and canvas). */
const SHADCN_NAMES = Object.keys(BRIDGE_COLORS).filter((n) => !/^primary(?:-foreground)?$/.test(n))
const SHADCN_CLASS = new RegExp(`^${COLOR_HEAD}-(${SHADCN_NAMES.join('|')})$`)
const RADIUS_CLASS =
  /^rounded(?:-(?:t|r|b|l|s|e|tl|tr|br|bl|ss|se|ee|es))?(?:-(xs|sm|md|lg|xl|[234]xl))?$/
const SHADOW_CLASS = /^shadow(?:-(2xs|xs|sm|md|lg|xl|2xl))?$/
const TEXT_CLASS = /^text-(xl|[2-9]xl)$/
const SCREEN_CLASS = /^(?:min-|max-)?w-screen-(sm|lg|2xl)$/
const BREAKPOINT_VARIANT = /^(?:max-|min-)?(sm|md|lg|xl|2xl)$/

/** The theme variable a utility reads, and whether the bridge defines it; undefined when it emits. */
function deadUtility(base: string): { theme: Theme; step: string; bridge: boolean } | undefined {
  const radius = RADIUS_CLASS.exec(base)
  if (radius !== null) {
    const step = radius[1] ?? ''
    return { theme: 'radius', step, bridge: step in BRIDGE_RADII }
  }
  const shadow = SHADOW_CLASS.exec(base)
  if (shadow !== null) {
    const step = shadow[1] ?? ''
    return { theme: 'shadow', step, bridge: step in BRIDGE_SHADOWS }
  }
  const text = TEXT_CLASS.exec(base)?.[1]
  if (text !== undefined) return { theme: 'text', step: text, bridge: text in BRIDGE_TYPE_STEPS }
  const screen = SCREEN_CLASS.exec(base)?.[1]
  if (screen !== undefined) {
    return { theme: 'breakpoint', step: screen, bridge: screen in BRIDGE_BREAKPOINTS }
  }
  const palette = PALETTE_CLASS.exec(base)?.[1]
  if (palette !== undefined) return { theme: 'color', step: palette, bridge: false }
  const shadcn = SHADCN_CLASS.exec(base)?.[1]
  if (shadcn !== undefined) return { theme: 'color', step: shadcn, bridge: true }
  if (base === 'font-heading') return { theme: 'font', step: 'heading', bridge: true }
  return undefined
}

/** `a:b:c` split at the top level only: a colon inside `[...]` or `(...)` belongs to its segment. */
function segments(token: string): string[] {
  const out: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < token.length; i++) {
    const c = token[i]
    if (c === '[' || c === '(') depth++
    else if (c === ']' || c === ')') depth--
    else if (c === ':' && depth === 0) {
      out.push(token.slice(start, i))
      start = i + 1
    }
  }
  out.push(token.slice(start))
  return out
}

const STRING = /"([^"\\\n]*)"|'([^'\\\n]*)'|`([^`\\]*)`/g
const APPLY = /@apply\s+([^;{}]+)/g
const CLASS_CONTEXT = /class|\bcn\(|clsx|cva\(|\btv\(|@apply/
/** `rounded` and `shadow` are also English words: alone they count only where a class list is written. */
const BARE_WORD = /^(?:rounded|shadow)$/

/** A token only code holds (`?`, `&&` and `||` are conditional-class idioms): a template literal with one is an injected script. */
const CODE_TOKEN = /^(?:\+|[=!]==?|=>)$|;$/

interface List {
  tokens: string[]
  index: number
}

function classLists(file: string, text: string): List[] {
  const css = file.endsWith('.css')
  return [...text.matchAll(css ? APPLY : STRING)].map((m) => ({
    // A template literal holds its branches' own quotes, so quotes split too.
    tokens: (m[1] ?? m[2] ?? m[3] ?? '')
      .split(m[3] === undefined ? /\s+/ : /[\s'"]+/)
      .filter(Boolean),
    index: m.index,
  }))
}

const DECLARED = /--(breakpoint|radius|shadow|text|color|font)(?:-([\w-]+))?\s*:/g
const THEME_BLOCK = /@theme\b[^{;]*\{/g

/** The bodies of a sheet's `@theme` blocks: a `--radius` on `:root` is no theme key. */
function themeBodies(css: string): string[] {
  return [...css.matchAll(THEME_BLOCK)].map((m) => {
    const start = m.index + m[0].length
    let end = start
    for (let depth = 1; end < css.length; end++) {
      if (css[end] === '{') depth++
      else if (css[end] === '}' && --depth === 0) break
    }
    return css.slice(start, end)
  })
}

/** The theme variables the app's own `@theme` blocks declare, as `namespace-step`: those classes emit. */
function declared(census: Census): Set<string> {
  const names = new Set<string>()
  for (const [file, text] of census.text) {
    if (!file.endsWith('.css')) continue
    for (const body of themeBodies(text)) {
      for (const m of body.matchAll(DECLARED)) names.add(`${m[1]}-${m[2] ?? ''}`)
    }
  }
  return names
}

function add(into: Map<string, ClassUse>, name: string, place: string): ClassUse {
  const use = into.get(name) ?? { name, count: 0, at: [] }
  use.count++
  if (!use.at.includes(place)) use.at.push(place)
  into.set(name, use)
  return use
}

const byCount = (a: ClassUse, b: ClassUse): number =>
  b.count - a.count || a.name.localeCompare(b.name)

export function lostClasses(census: Census): ClassReport {
  const own = declared(census)
  const bridged = census.modules.has(BRIDGE_IMPORT)
  const lost = new Map<string, ClassUse>()
  const restorable = new Set<string>()
  const moved = new Map<string, ClassUse>()
  for (const [file, text] of census.text) {
    const lines = text.split('\n')
    let line = 1
    let seen = 0
    for (const { tokens, index } of classLists(file, text)) {
      for (; seen < index; seen++) if (text[seen] === '\n') line++
      const place = `${file}:${line}`
      const listLike =
        (tokens.some((t) => /[-:]/.test(t)) && !tokens.some((t) => CODE_TOKEN.test(t))) ||
        CLASS_CONTEXT.test(lines[line - 1] ?? '')
      const report = (name: string, theme: Theme, step: string, bridge: boolean): void => {
        if (own.has(`${theme}-${step}`) || (bridge && bridged)) return
        add(lost, name, place)
        if (bridge) restorable.add(name)
      }
      for (const token of tokens) {
        const parts = segments(token)
        const base = (parts.pop() ?? '')
          .replace(/^!|!$/g, '')
          .replace(/^-/, '')
          .replace(/\/[^\]]*$/, '')
        if (base === '' || (BARE_WORD.test(base) && !listLike)) continue
        for (const variant of parts) {
          const step = BREAKPOINT_VARIANT.exec(variant)?.[1]
          if (step === undefined) continue
          if (step !== 'md' && step !== 'xl') {
            report(`${variant}:`, 'breakpoint', step, step in BRIDGE_BREAKPOINTS)
          } else if (!own.has(`breakpoint-${step}`)) add(moved, `${variant}:`, place)
        }
        const dead = deadUtility(base)
        if (dead !== undefined) report(base, dead.theme, dead.step, dead.bridge)
      }
    }
  }
  return {
    lost: [...lost.values()]
      .map((u) => ({ ...u, bridge: restorable.has(u.name) }))
      .toSorted(byCount),
    moved: [...moved.values()].toSorted(byCount),
  }
}
