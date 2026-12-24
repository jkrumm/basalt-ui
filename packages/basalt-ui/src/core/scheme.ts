/** Scheme state: `data-theme` on `<html>` plus the raw-string `basalt:scheme` device key. Imports nothing. */

export const SCHEME_KEY = 'basalt:scheme'
export const SCHEME_ATTRIBUTE = 'data-theme'

export type Scheme = 'light' | 'dark' | 'auto'

const COOKIE_MAX_AGE = 31536000

let declaredCookie: string | undefined
let declaredKey = SCHEME_KEY

export function parseScheme(raw: unknown): Scheme | undefined {
  return raw === 'light' || raw === 'dark' || raw === 'auto' ? raw : undefined
}

function readStorage(key: string): Scheme | undefined {
  try {
    return parseScheme(localStorage.getItem(key))
  } catch {
    return undefined
  }
}

function readCookie(name: string): Scheme | undefined {
  try {
    for (const part of document.cookie.split(/;\s*/)) {
      const raw = part.startsWith(`${name}=`) ? part.slice(name.length + 1) : ''
      if (raw) return parseScheme(raw) // first non-empty match, as the boot script reads it
    }
  } catch {
    return undefined
  }
  return undefined
}

/** First valid value of the key, then the cookie (only when named). */
export function readScheme(
  options: { key?: string; cookie?: string | undefined } = {},
): Scheme | undefined {
  const { key = SCHEME_KEY, cookie } = options
  return readStorage(key) ?? (cookie ? readCookie(cookie) : undefined)
}

/**
 * The browser bar takes the canvas of a picked scheme: both `theme-color` metas of the head's media
 * pair get that scheme's color, and each its own again on `auto`. The colors are read from the metas,
 * so an app's own stay its own and a page without them gets nothing.
 */
export function syncThemeColor(): void {
  const scheme = document.documentElement.getAttribute(SCHEME_ATTRIBUTE)
  const metas = [
    ...document.querySelectorAll<HTMLMetaElement>(
      'meta[name="theme-color"][media^="(prefers-color-scheme"]',
    ),
  ]
  // The first write keeps each meta's own color beside it; `siteScript()` reads the same attribute.
  for (const meta of metas) meta.dataset['own'] ??= meta.content
  const picked = metas.find(
    (meta) => meta.getAttribute('media') === `(prefers-color-scheme: ${scheme})`,
  )
  for (const meta of metas) meta.content = (picked ?? meta).dataset['own'] ?? meta.content
}

function apply(value: Scheme): void {
  const root = document.documentElement
  if (value === 'auto') root.removeAttribute(SCHEME_ATTRIBUTE)
  else root.setAttribute(SCHEME_ATTRIBUTE, value)
  syncThemeColor()
}

/**
 * `setScheme('dark' | 'light' | 'auto')` applies, stores the declared key (default `basalt:scheme`)
 * and mirrors the declared cookie. `{ persist: false }` applies without either write, for an app that keeps its own preference. `setScheme()` re-reads storage and applies, overriding any attribute: call it after an
 * async restore (same-tab localStorage writes fire no storage event).
 *
 * @useWhen a control or a command switches the color scheme, or an async restore must re-apply the stored one
 * @neverWhen the app picks the first scheme at mount (pass `BasaltProvider` `scheme`), or code writes `data-theme` or `basalt:scheme` by hand
 * @instead BasaltProvider
 */
export function setScheme(
  value?: Scheme,
  options: { cookie?: string; key?: string; persist?: boolean } = {},
): void {
  if (typeof document === 'undefined') return
  if (options.cookie) declaredCookie = options.cookie
  if (options.key) declaredKey = options.key
  if (value === undefined) {
    const stored = readScheme({ key: declaredKey, cookie: declaredCookie })
    if (stored) apply(stored)
    else syncThemeColor()
    return
  }
  apply(value)
  if (options.persist === false) return
  try {
    localStorage.setItem(declaredKey, value)
  } catch {
    // storage unavailable: the attribute is still applied for this page
  }
  if (!declaredCookie) return
  try {
    document.cookie = `${declaredCookie}=${value}; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax`
  } catch {
    // cookies unavailable
  }
}
