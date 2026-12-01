/**
 * `externalHref`: the one door from a runtime string to a link prop. A literal external URL
 * (`'https://…'`, `'mailto:…'`, `'#row'`) already is an `ExternalHref`; a string the app only
 * knows at runtime (a record's homepage, a CMS link) passes through here, and an in-app path is
 * refused: a route opens through `navTarget(...)`, which checks it against the route tree.
 */
import type { ExternalUrl } from './ports'
import { classifyUrl, isInAppPath } from './url'

/** The schemes an `ExternalHref` names; `classifyUrl` refuses `http:`, so it is read as `https:` there. */
const SCHEMES: ReadonlySet<string> = new Set(['https:', 'http:', 'mailto:', 'tel:'])
const HTTP = /^http:/i

/** A fragment, or an absolute URL on one of the schemes, with no control character or backslash. */
function isExternal(url: string): boolean {
  const verdict = classifyUrl(url.replace(HTTP, 'https:'), 'untrusted')
  if (verdict !== 'ok') return false
  if (url.startsWith('#')) return true
  try {
    return SCHEMES.has(new URL(url).protocol)
  } catch {
    return false
  }
}

/**
 * Brands a runtime URL as one that leaves the app, for any link prop (`LinkHref`). Throws on a
 * root-relative path (`'/runs'`), which the route tree must check instead, and on anything that is
 * not a fragment or an `https:`, `http:`, `mailto:` or `tel:` URL (`data:`, `javascript:`, a
 * relative path, a backslash), so a URL from a record or a CMS cannot open a script.
 *
 * @useWhen a link's URL is data known only at runtime and points outside the app
 * @neverWhen the destination is a route of this app (use `navTarget(linkOptions({ ... }))`) or a literal URL (pass it as it is)
 * @instead navTarget
 *
 * @example
 * <StatCard label="Homepage" value={site.name} href={externalHref(site.url)} />
 */
export function externalHref(url: string): ExternalUrl {
  if (isInAppPath(url)) {
    throw new Error(
      `basalt-ui: externalHref("${url}") is a path inside the app; open a route with navTarget(linkOptions({ to: ... }))`,
    )
  }
  if (!isExternal(url)) {
    throw new Error(
      `basalt-ui: externalHref("${url}") is not an https:, http:, mailto: or tel: URL or a #fragment`,
    )
  }
  return url as ExternalUrl
}
