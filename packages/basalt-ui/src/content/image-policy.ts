/**
 * What an untrusted image may load: the allowed-hosts arm of `Markdown`'s `images` prop. The hosts
 * are the app's own list, never derived from the content.
 */
import { safeUrl } from '../core/url'

const HTTPS_URL = /^https:\/\//i

// `*.example.com` covers every subdomain and not the apex, as a CSP source does; the suffix needs a
// dot of its own, so `*` and `*.com` match nothing.
function hostMatches(host: string, allowed: string): boolean {
  const entry = allowed.toLowerCase()
  if (!entry.startsWith('*.')) return host === entry
  const suffix = entry.slice(1)
  return suffix.indexOf('.', 1) > 0 && host.endsWith(suffix)
}

/** True for an `https://` URL on a listed host, on the default port and without credentials. */
export function isAllowedImageUrl(url: string, hosts: readonly string[]): boolean {
  if (!HTTPS_URL.test(url) || safeUrl(url, 'untrusted') === null) return false
  const { hostname, port, username, password } = new URL(url)
  if (port !== '' || username !== '' || password !== '') return false
  return hosts.some((allowed) => hostMatches(hostname, allowed))
}
