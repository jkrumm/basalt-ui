/**
 * The two doors from a runtime string to a link prop. A literal external URL
 * (`'https://…'`, `'mailto:…'`, `'#row'`) already is an `ExternalHref`; a string the app only
 * knows at runtime (a record's homepage, a CMS link) passes through `externalHref`, which refuses
 * an in-app path: a route opens through `navTarget(...)`, which checks it against the route tree.
 * Code with no router passes such a path through `inAppHref`.
 */
import type { ExternalUrl, InAppUrl } from './ports'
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
 * @neverWhen the destination is a route of this app (use `navTarget(linkOptions({ ... }))`, or `inAppHref` with no router) or a literal URL (pass it as it is)
 * @instead navTarget, inAppHref
 *
 * @example
 * <StatCard label="Homepage" value={site.name} href={externalHref(site.url)} />
 */
export function externalHref(url: string): ExternalUrl {
  if (isInAppPath(url)) {
    throw new Error(
      `basalt-ui: externalHref("${url}") is a path inside the app; open a route with navTarget(linkOptions({ to: ... })), or with inAppHref where there is no router`,
    )
  }
  if (!isExternal(url)) {
    throw new Error(
      `basalt-ui: externalHref("${url}") is not an https:, http:, mailto: or tel: URL or a #fragment`,
    )
  }
  return url as ExternalUrl
}

/**
 * Brands a root-relative path known only at runtime, for any link prop (`LinkHref`), where no
 * route tree can check it: a package with no router dependency. The installed `LinkComponent`
 * opens it in place (`routerDefaults().link`); without one it is a plain anchor. Throws on
 * anything that is not one leading slash (`//host`, a scheme, a relative path, a backslash).
 *
 * @useWhen a package or app with no router names a route of the host app from data
 * @neverWhen the code has the route tree (use `navTarget(linkOptions({ ... }))`) or the URL leaves the app (use `externalHref`)
 * @instead navTarget, externalHref
 *
 * @example
 * <Tree label="Notes" items={notes} itemHref={(n) => inAppHref(`/notes/${n.path}`)} ... />
 */
export function inAppHref(path: string): InAppUrl {
  if (!isInAppPath(path)) {
    throw new Error(`basalt-ui: inAppHref("${path}") is not a root-relative path inside the app`)
  }
  return path as InAppUrl
}
