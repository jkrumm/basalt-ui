/**
 * The one reading of a waiver that blames basalt-ui: such a reason names the factory Issue that
 * reports the gap as `upstream:<id>`, which a release note carries once the Issue is fixed and
 * `doctor` matches. Pure strings: the oxlint rule, the template and stylesheet scans and `doctor`
 * share it.
 */

const MARKER = /\bupstream:(?:issue_)?(\d+)\b/g

/** How a reason says the gap is basalt-ui's. "no basalt-ui gap" says it is not, and matches none. */
const BLAMES: readonly RegExp[] = [
  /\b(?:filed|reported)\s+(?:it\s+)?upstream\b/i,
  /\bupstream\s+gap\b/i,
  /\bbasalt(?:-ui)?(?:'s)?\s+(?:[\w`<>.]+\s+){0,3}?(?:lacks?|has no|have no|does not|do not|doesn't|don't|cannot|can't|ships no|offers no|is missing|ends in|truncates)(?![\w-])/i,
  /\bno\s+basalt(?:-ui)?\s+(?!gap\b)[\w-]+/i,
  /(?<!\bno\s)\bbasalt(?:-ui)?\s+(?:gap\b|issue[\s_#]*\d+)/i,
  /\b(?:until|waiting (?:for|on)|pending)\s+(?:a\s+)?basalt(?:-ui)?(?![\w-])/i,
]

/** What every finding of it is about, in each scanner that reports one. */
export const UPSTREAM_SUBJECT = 'waiver that blames basalt-ui with no Issue id'

/** What the finding says to do. */
export const UPSTREAM_FIX =
  'Name the Issue that reports the gap, `upstream:<id>`, in the reason (report it first if none does): doctor then says when a release fixed it'

/** Every Issue id `text` names as `upstream:<id>` or `upstream:issue_<id>`. */
export const upstreamIds = (text: string): number[] =>
  [...text.matchAll(MARKER)].map((m) => Number(m[1]))

/** True for a reason that blames basalt-ui and names no Issue. */
export const lacksUpstreamId = (reason: string): boolean =>
  upstreamIds(reason).length === 0 && BLAMES.some((pattern) => pattern.test(reason))

const STYLE_DIRECTIVE = /\/\*\s*stylelint-disable(?:-next-line|-line)?(?=\s)([\s\S]*?)\*\//g

/** The lines of the stylelint directives in `text` whose reason lacks an id: stylelint reads no reason. */
export function styleReasonLines(text: string): number[] {
  return [...text.matchAll(STYLE_DIRECTIVE)].flatMap((m) => {
    const reason = (m[1] ?? '')
      .split(/\s--\s/)
      .slice(1)
      .join(' ')
    return lacksUpstreamId(reason) ? [text.slice(0, m.index).split('\n').length] : []
  })
}
