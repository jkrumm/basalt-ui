/**
 * The class rules over `.astro`, `.mdx` and `.html` templates. oxlint parses none of them, so a `class="ml-4"` in a
 * site's page would pass every class rule it fails in a `.tsx` file. This scanner reads the class
 * attributes of a template (`class`, `className`, and the string literals of `class:list`) and runs
 * the same token patterns (`CLASS_RULES`), plus a hex or color function in a class (`color-literal`),
 * for the rules the root's shipped preset turns on. An AST-only form (a media query in script) has
 * no template form and is left to oxlint on the site's scripts.
 *
 * A finding is waived like any other: `oxlint-disable-next-line basalt/<id> -- <why>` on the line
 * above, inside an HTML or JSX comment. `templateWaivers` reads those lines for this scanner and for
 * the record, so a waiver honoured here is one the record lists. A waiver with no `-- <why>` is
 * itself a finding (`basalt/waiver-needs-reason`), as it is in a `.tsx` file.
 */
import { formMessage } from '../../lint/factory'
import { isClassForm, isEnabled } from '../../lint/rule-table'
import type { Form } from '../../lint/rule-table'
import { textGradient } from '../../lint/rules/class/gradient-text'
import { eyebrow } from '../../lint/rules/class/no-eyebrow'
import { CLASS_RULES } from '../../lint/rules/class/table'
import { PLACEHOLDER_REASON } from '../../lint/rules/structure/waiver-needs-reason'
import { lacksUpstreamId, UPSTREAM_FIX, UPSTREAM_SUBJECT } from '../../lint/upstream'

export type TemplateFinding = { line: number; id: string; message: string }

export const TEMPLATE_FILE = /\.(?:astro|mdx|html)$/

const ATTRIBUTE = /\b(?:class|className)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*`([^`]*)`\s*\})/g
const CLASS_LIST = /\bclass:list\s*=\s*\{([^}]*)\}/g
const STRING = /"([^"]*)"|'([^']*)'|`([^`]*)`/g
/** The class rules that read a whole element's classes, not one token. */
const ELEMENT_RULES = [
  ['gradient-text', textGradient],
  ['no-eyebrow', eyebrow],
] as const

const COLOR =
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])|(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i

/** Every class string in `text` with the offset it starts at. */
function classStrings(text: string): { value: string; at: number }[] {
  const out: { value: string; at: number }[] = []
  for (const match of text.matchAll(ATTRIBUTE)) {
    out.push({ value: match[1] ?? match[2] ?? match[3] ?? '', at: match.index ?? 0 })
  }
  for (const match of text.matchAll(CLASS_LIST)) {
    for (const literal of (match[1] ?? '').matchAll(STRING)) {
      out.push({
        value: literal[1] ?? literal[2] ?? literal[3] ?? '',
        at: (match.index ?? 0) + (literal.index ?? 0),
      })
    }
  }
  return out
}

const TAG_START = /<[A-Za-z][\w.:-]*/g

/**
 * Where the opening tag that starts at `from` closes, or undefined for a `<` that opens no tag. A
 * `>` inside braces or a quoted value is not the end; a quote in prose opens no value.
 */
function tagEnd(text: string, from: number): number | undefined {
  let depth = 0
  let quote = ''
  for (let i = from; i < text.length; i++) {
    const c = text.charAt(i)
    if (quote !== '') {
      if (c === quote) quote = ''
    } else if (c === '{') depth++
    else if (c === '}') depth--
    else if (c === '"' || c === "'" || c === '`') {
      if (depth > 0 || text.slice(from, i).trimEnd().endsWith('=')) quote = c
    } else if (depth === 0 && c === '>') return i
    else if (depth === 0 && c === '<') return undefined
  }
  return undefined
}

/** One string per element: its `class` and the entries of its `class:list` are the same classes. */
function elementClasses(text: string): { value: string; at: number }[] {
  return [...text.matchAll(TAG_START)].flatMap((start) => {
    const at = start.index ?? 0
    const end = tagEnd(text, at + start[0].length)
    if (end === undefined) return []
    const classes = classStrings(text.slice(at, end + 1))
    return [{ value: classes.map((entry) => entry.value).join(' '), at }]
  })
}

/** A fenced code block, blanked line by line so the lines after it keep their numbers. */
const FENCE = /^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1/gm
const withoutFences = (text: string): string =>
  text.replace(FENCE, (block) => block.replace(/[^\n]/g, ' '))

/** One template line that waives the ids it names on the line below. */
export type TemplateWaiver = { line: number; ids: string[]; reason: string }

const WAIVER = /oxlint-disable-next-line(?=\s)(.*)/
const COMMENT_END = /\*\/|-->/

/** The text after a directive that opens a comment on its line, or a line-leading one whose comment closes on it; prose is no waiver. */
function directiveTail(text: string): string | undefined {
  const at = text.indexOf('oxlint-disable-next-line')
  if (at < 0) return undefined
  const before = text.slice(0, at)
  const opened = /<!--|\{\/\*/.test(before) || (before.trim() === '' && COMMENT_END.test(text))
  return opened ? WAIVER.exec(text)?.[1] : undefined
}

/** The waivers of one template; an id counts before the `--` reason, and fenced code is an example. */
export function templateWaivers(source: string): TemplateWaiver[] {
  return withoutFences(source)
    .split('\n')
    .flatMap((text, index) => {
      const tail = directiveTail(text)?.split(COMMENT_END)[0] ?? ''
      const [head = '', ...why] = tail.split('--')
      const ids: string[] = head.match(/basalt\/[\w-]+/g) ?? []
      return ids.length === 0 ? [] : [{ line: index + 1, ids, reason: why.join('--').trim() }]
    })
}

/** The class-rule findings of one template, for the basalt rule ids in `enabled`; fenced code is an example, never a finding. */
export function templateClassFindings(
  source: string,
  enabled: ReadonlySet<string>,
): TemplateFinding[] {
  const text = withoutFences(source)
  const all = templateWaivers(source)
  const waivers = new Map(all.map((w) => [w.line, w.ids]))
  const lineOf = (at: number): number => text.slice(0, at).split('\n').length
  // The waived rules that held a finding back, by the waiver's line: the rest are stale.
  const used = new Set<string>()
  const waived = (line: number, id: string): boolean => {
    if (waivers.get(line - 1)?.includes(`basalt/${id}`) !== true) return false
    used.add(`${line - 1} basalt/${id}`)
    return true
  }
  const rules = Object.entries(CLASS_RULES).filter(([id]) => enabled.has(id))
  const findings: TemplateFinding[] = []
  if (enabled.has('waiver-needs-reason')) {
    for (const waiver of all) {
      if (lacksUpstreamId(waiver.reason)) {
        findings.push({
          line: waiver.line,
          id: 'basalt/waiver-needs-reason',
          message: `${UPSTREAM_SUBJECT}. ${UPSTREAM_FIX}.`,
        })
      }
      if (waiver.reason !== '' && !PLACEHOLDER_REASON.test(waiver.reason)) continue
      findings.push({
        line: waiver.line,
        id: 'basalt/waiver-needs-reason',
        message:
          'disable directive without a reason: end the waiver with `-- <why>`, e.g. <!-- oxlint-disable-next-line basalt/<id> -- <why> -->.',
      })
    }
  }
  const elements = elementClasses(text)
  for (const [id, subjectOf] of ELEMENT_RULES.filter(([name]) => enabled.has(name))) {
    for (const { value, at } of elements) {
      const line = lineOf(at)
      const subject = subjectOf(value.split(/\s+/))
      if (subject === undefined || waived(line, id)) continue
      findings.push({
        line,
        id: `basalt/${id}`,
        message: formMessage(CLASS_RULES[id].forms[0]).replace('{{subject}}', subject),
      })
    }
  }
  for (const { value, at } of classStrings(text)) {
    const line = lineOf(at)
    for (const token of value.split(/\s+/).filter(Boolean)) {
      for (const [id, rule] of rules) {
        const forms: readonly Form[] = rule.forms
        for (const form of forms.filter(isEnabled).filter(isClassForm)) {
          if (!form.pattern.test(token) || waived(line, id)) continue
          findings.push({
            line,
            id: `basalt/${id}`,
            message: formMessage(form).replace('{{subject}}', token),
          })
        }
      }
      if (enabled.has('color-literal') && COLOR.test(token) && !waived(line, 'color-literal')) {
        findings.push({
          line,
          id: 'basalt/color-literal',
          message: `\`${token}\`: a color literal in a class; use a token class (bg-card, text-muted-foreground) or a --basalt-* variable.`,
        })
      }
    }
  }
  // No preset, no enabled rule: nothing was scanned, so no waiver can be called stale.
  if (enabled.size === 0) return findings
  for (const { line, ids } of all) {
    for (const id of ids) {
      if (id === 'basalt/waiver-needs-reason' || used.has(`${line} ${id}`)) continue
      findings.push({
        line,
        id: 'oxlint/unused-directive',
        message: `Unused oxlint-disable directive (no problems were reported from ${id}).`,
      })
    }
  }
  return findings
}
