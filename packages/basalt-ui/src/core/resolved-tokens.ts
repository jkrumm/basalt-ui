/**
 * Resolved token colors: the browser's computed color for each `BASALT` role and each chart series,
 * for the scheme and accent on `<html>` now. Framework-free. A canvas, WebGL or map renderer reads it
 * through `useResolvedTokens`; CSS and SVG marks take the `var()` themselves.
 */
import { BASALT } from '../tokens'
import { isAccentName } from '../tokens/accents'
import type { AccentName } from '../tokens/accents'
import { SCHEME_ATTRIBUTE } from './scheme'

/** The color roles of `BASALT`: each one is a `var()` string that resolves per scheme and accent. */
export const TOKEN_ROLES = [
  'canvas',
  'card',
  'raised',
  'hover',
  'selected',
  'hairline',
  'surface',
  'ink',
  'inkMuted',
  'inkFaint',
  'brand',
  'brandFill',
  'onBrand',
  'good',
  'warn',
  'bad',
  'line',
  'grid',
  'crosshair',
] as const

export type TokenRole = (typeof TOKEN_ROLES)[number]

/** The five categorical chart series, `--basalt-chart-1` to `--basalt-chart-5`. */
const SERIES_VARS = [
  'var(--basalt-chart-1)',
  'var(--basalt-chart-2)',
  'var(--basalt-chart-3)',
  'var(--basalt-chart-4)',
  'var(--basalt-chart-5)',
] as const

/** A color as CSS writes it, or a series pair: the side for the current scheme is read. */
export type TokenPaint = string | { light: string; dark: string }

export type ResolvedTokens = {
  readonly scheme: 'light' | 'dark'
  readonly accent: AccentName | undefined
  readonly roles: Readonly<Record<TokenRole, string>>
  readonly series: readonly string[]
  resolve(paint: TokenPaint): string
}

const DARK_QUERY = '(prefers-color-scheme: dark)'
const ACCENT_ATTRIBUTE = 'data-accent'
const CONTRAST_QUERY = '(prefers-contrast: more)'
const CONTRAST_ATTRIBUTE = 'data-contrast'
const WATCHED_ATTRIBUTES = [
  SCHEME_ATTRIBUTE,
  ACCENT_ATTRIBUTE,
  CONTRAST_ATTRIBUTE,
  'class',
  'style',
] as const

const query = (media: string): MediaQueryList | undefined =>
  typeof matchMedia === 'function' ? matchMedia(media) : undefined

function currentScheme(): 'light' | 'dark' {
  const theme = document.documentElement.getAttribute(SCHEME_ATTRIBUTE)
  if (theme === 'light' || theme === 'dark') return theme
  return query(DARK_QUERY)?.matches ? 'dark' : 'light'
}

function currentAccent(): AccentName | undefined {
  const accent = document.documentElement.getAttribute(ACCENT_ATTRIBUTE)
  return isAccentName(accent) ? accent : undefined
}

/**
 * Reads the computed color of every role and series from one hidden probe under `root` (default
 * `document.body`). `null` when there is no document.
 */
export function resolveTokens(root?: Element): ResolvedTokens | null {
  if (typeof document === 'undefined') return null
  const parent = root ?? document.body ?? document.documentElement
  const scheme = currentScheme()
  const probe = document.createElement('span')
  probe.setAttribute('aria-hidden', 'true')
  Object.assign(probe.style, {
    position: 'absolute',
    visibility: 'hidden',
    pointerEvents: 'none',
    width: '0',
    height: '0',
  })
  const cache = new Map<string, string>()
  const computed = (value: string): string => {
    const hit = cache.get(value)
    if (hit !== undefined) return hit
    probe.style.color = ''
    probe.style.color = value
    if (probe.style.color === '') return value
    parent.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    cache.set(value, color)
    return color
  }
  const roles = Object.fromEntries(
    TOKEN_ROLES.map((role) => [role, computed(BASALT[role])]),
  ) as Record<TokenRole, string>
  return {
    scheme,
    accent: currentAccent(),
    roles,
    series: SERIES_VARS.map((value) => computed(value)),
    resolve: (paint) => computed(typeof paint === 'string' ? paint : paint[scheme]),
  }
}

const listeners = new Set<() => void>()
let observer: MutationObserver | undefined
let queries: MediaQueryList[] = []

const notify = (): void => {
  for (const listener of listeners) listener()
}

function start(): void {
  observer = new MutationObserver(notify)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [...WATCHED_ATTRIBUTES],
  })
  queries = [DARK_QUERY, CONTRAST_QUERY].flatMap((media) => query(media) ?? [])
  for (const q of queries) q.addEventListener('change', notify)
}

function stop(): void {
  observer?.disconnect()
  observer = undefined
  for (const q of queries) q.removeEventListener('change', notify)
  queries = []
}

/**
 * Calls `onChange` when the scheme, the accent, the contrast or `<html>`'s class or style changes. One
 * observer and one listener per media query serve every subscriber; the last unsubscribe tears them down.
 */
export function subscribeResolvedTokens(onChange: () => void): () => void {
  if (typeof document === 'undefined') return () => {}
  listeners.add(onChange)
  if (listeners.size === 1) start()
  return () => {
    listeners.delete(onChange)
    if (listeners.size === 0) stop()
  }
}

let last: ResolvedTokens | null = null
let lastKey = ''

/**
 * What the page resolves to now, the same object while nothing that decides a color changed (a
 * `useSyncExternalStore` snapshot); a fresh resolution after a change.
 */
export function resolvedTokensSnapshot(): ResolvedTokens | null {
  if (typeof document === 'undefined') return null
  const root = document.documentElement
  const key = JSON.stringify([
    currentScheme(),
    currentAccent() ?? '',
    query(CONTRAST_QUERY)?.matches ?? false,
    ...WATCHED_ATTRIBUTES.map((name) => root.getAttribute(name) ?? ''),
  ])
  if (last !== null && key === lastKey) return last
  lastKey = key
  last = resolveTokens()
  return last
}
