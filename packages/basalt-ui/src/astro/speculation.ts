/**
 * The speculation rules `basaltAstro({ speculation: 'prefetch' })` writes into the built site. Same-origin
 * document links are prefetched at moderate eagerness, so a click lands on a page the browser already has.
 * Prefetch, never prerender: a prerender runs a page the visitor did not open and counts it as a visit.
 *
 * The browser reads the rules through a `Speculation-Rules` response header the host sends on each
 * document; the file itself must be served as application/speculationrules+json.
 */

/** The rules file, at the root of the built site. */
export const SPECULATION_RULES_FILE = 'speculationrules.json'

/** The header value that points at the rules file: a structured string, so the quotes are part of it. */
export const SPECULATION_HEADER = `Speculation-Rules: "/${SPECULATION_RULES_FILE}"`

/**
 * The rules as the file holds them: same-origin links, minus /demo, the `exclude` patterns and files, at
 * moderate eagerness. Use `exclude` for paths other apps serve behind the same origin.
 */
export function speculationRules(exclude: readonly string[] = []): string {
  const rules = {
    prefetch: [
      {
        where: {
          and: [
            { href_matches: '/*' },
            { not: { href_matches: '/demo*' } },
            ...exclude.map((pattern) => ({ not: { href_matches: pattern } })),
            { not: { href_matches: '/*.*' } },
          ],
        },
        eagerness: 'moderate',
      },
    ],
  }
  return `${JSON.stringify(rules, null, 2)}\n`
}
