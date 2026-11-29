/**
 * `externalHref`: the one door from a runtime string to a link prop. A literal external URL
 * (`'https://…'`, `'mailto:…'`, `'#row'`) already is an `ExternalHref`; a string the app only
 * knows at runtime (a record's homepage, a CMS link) passes through here, and an in-app path is
 * refused: a route opens through `navTarget(...)`, which checks it against the route tree.
 */
import type { ExternalUrl } from './ports'
import { isInAppPath } from './url'

/**
 * Brands a runtime URL as one that leaves the app, for any link prop (`LinkHref`). Throws on a
 * root-relative path (`'/runs'`), which the route tree must check instead.
 *
 * @useWhen a link's URL is data known only at runtime and points outside the app
 * @neverWhen the destination is a route of this app (use `navTarget(linkOptions({ ... }))`) or a literal URL (pass it as it is)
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
  return url as ExternalUrl
}
