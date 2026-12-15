/**
 * What a site's Astro config sets, read as data: the `site` key of the config object and the calls in its
 * `integrations` array, each under the name its import gives it. Comments and string text are blanked
 * first (`tokenize`), so a word in either is never code; bracket depth tells a key of the config object
 * from one nested in another value. A config this does not read (`integrations` not an array literal)
 * is `null`: callers treat it as "cannot tell", never as a pass.
 */
import { tokenize } from '../source-text'

export type IntegrationCall = { callee: string; args: string }
export type AstroConfigReading = {
  /** The config object sets a `site` key, shorthand included, that is not `undefined`. */
  site: boolean
  /** The local name `specifier` is imported under (default or named export), or null. */
  imports: (specifier: string, exportName: string) => string | null
  /** The object literal a `const`, `let` or `var` of this name holds, or null. */
  objectOf: (name: string) => string | null
  /** The calls in `integrations: [...]`, in order; a spread or a bare identifier is not a call. */
  integrations: IntegrationCall[]
}

const OPENERS = '([{'
const CLOSERS = ')]}'

/** The source with the text of every string blanked, its quotes kept: brackets in a string count for nothing. */
const maskStrings = (code: string): string =>
  code.replace(
    /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g,
    (m) => `${m[0]}${' '.repeat(m.length - 2)}${m[0]}`,
  )

/** The index of the bracket closing the one at `open`, or -1. */
function closeOf(code: string, open: number): number {
  let depth = 0
  for (let i = open; i < code.length; i++) {
    const ch = code.charAt(i)
    if (OPENERS.includes(ch)) depth++
    else if (CLOSERS.includes(ch) && --depth === 0) return i
  }
  return -1
}

/** The index of the `{` that encloses `at`, or -1. */
function enclosingBrace(code: string, at: number): number {
  let depth = 0
  for (let i = at - 1; i >= 0; i--) {
    const ch = code.charAt(i)
    if (CLOSERS.includes(ch)) depth++
    else if (OPENERS.includes(ch) && depth-- === 0) return ch === '{' ? i : -1
  }
  return -1
}

/** The comma-separated parts of `code` between two indexes, split at depth 0 only. */
function partsBetween(code: string, from: number, to: number): { text: string; at: number }[] {
  const parts: { text: string; at: number }[] = []
  let depth = 0
  let start = from
  for (let i = from; i <= to; i++) {
    const ch = i === to ? ',' : code.charAt(i)
    if (OPENERS.includes(ch)) depth++
    else if (CLOSERS.includes(ch)) depth--
    else if (ch === ',' && depth === 0) {
      parts.push({ text: code.slice(start, i), at: start })
      start = i + 1
    }
  }
  return parts.filter((p) => p.text.trim() !== '')
}

function namesImported(code: string, inLiteral: (at: number) => boolean) {
  return (specifier: string, exportName: string): string | null => {
    const spec = specifier.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
    const statements = code.matchAll(
      new RegExp(`\\bimport\\s+(?!type\\b)([^;'"]*?)\\s*from\\s*['"]${spec}['"]`, 'g'),
    )
    for (const m of statements) {
      if (inLiteral(m.index)) continue
      const clause = m[1] ?? ''
      const named = /\{([^}]*)\}/.exec(clause)?.[1]
      if (exportName === 'default') {
        const local = /^([\w$]+)\s*(?:,|$)/.exec(clause.trim())?.[1]
        if (local !== undefined) return local
        continue
      }
      for (const entry of (named ?? '').split(',')) {
        const [name, , local] = entry.trim().split(/\s+/)
        if (name === exportName) return local ?? name
      }
    }
    return null
  }
}

export function readAstroConfig(text: string): AstroConfigReading | null {
  const { code, inLiteral } = tokenize(text)
  const masked = maskStrings(code)
  const at = masked.search(/\bintegrations\s*:\s*\[/)
  if (at === -1 || inLiteral(at)) return null
  const open = masked.indexOf('[', at)
  const close = closeOf(masked, open)
  const brace = enclosingBrace(masked, at)
  if (close === -1 || brace === -1) return null
  const integrations = partsBetween(masked, open + 1, close).flatMap(({ text: part, at: from }) => {
    const call = /^\s*([\w$]+)\s*\(/.exec(part)
    if (call === null) return []
    const paren = from + call[0].length - 1
    const end = closeOf(masked, paren)
    return end === -1 ? [] : [{ callee: call[1] ?? '', args: masked.slice(paren + 1, end) }]
  })
  const objectEnd = closeOf(masked, brace)
  const site = partsBetween(masked, brace + 1, objectEnd === -1 ? masked.length : objectEnd).some(
    ({ text: part }) =>
      /^\s*site\s*(?:$|,)/.test(part) || /^\s*site\s*:\s*(?!undefined\s*$)\S/.test(part),
  )
  const objectOf = (name: string): string | null => {
    const decl = new RegExp(
      `\\b(?:const|let|var)\\s+${name.replace(/\W/g, '')}\\s*(?::[^=]+)?=\\s*\\{`,
    ).exec(masked)
    if (decl === null) return null
    const open = decl.index + decl[0].length - 1
    const close = closeOf(masked, open)
    return close === -1 ? null : masked.slice(open, close + 1)
  }
  return { site, imports: namesImported(code, inLiteral), objectOf, integrations }
}

/**
 * Whether `args` (the text inside a call's parentheses) sets `key` in its first object to something but
 * `undefined` or `false`. A bare name or a spread is read through `resolve` (the object a config
 * constant holds); one that does not resolve to an object literal sets nothing.
 */
export function setsOption(
  args: string,
  key: string,
  resolve: (name: string) => string | null,
  depth = 0,
): boolean {
  const bare = /^\s*([\w$]+)\s*$/.exec(args)?.[1]
  const literal = bare === undefined ? args : (resolve(bare) ?? '')
  const open = literal.indexOf('{')
  if (open === -1 || depth > 4) return false
  const end = closeOf(literal, open)
  return partsBetween(literal, open + 1, end === -1 ? literal.length : end).some(
    ({ text: part }) => {
      const spread = /^\s*\.\.\.\s*([\w$]+)\s*$/.exec(part)?.[1]
      if (spread !== undefined) return setsOption(spread, key, resolve, depth + 1)
      const m = /^\s*([\w$]+)\s*(?::\s*([\s\S]*))?$/.exec(part)
      if (m?.[1] !== key) return false
      const value = m[2]?.trim()
      return value === undefined || !/^(?:undefined|false)$/.test(value)
    },
  )
}
