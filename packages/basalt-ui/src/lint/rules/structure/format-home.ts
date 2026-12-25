/**
 * `basalt/format-home`: a figure or a date a reader sees is formatted through the format door
 * (`useFormat` in a component, `createFormat` outside React), which follows the provider's locale and
 * time zone. A hand-written formatter prints the runtime's language, or none. Four forms, all off in
 * test files:
 *
 * - `intl-formatter`: `Intl.NumberFormat`, `DateTimeFormat`, `RelativeTimeFormat`, `ListFormat` and
 *   `DurationFormat` read as a value: constructed, called, aliased or destructured. `….resolvedOptions()` (reading the
 *   zone formats nothing), `supportedLocalesOf` and `instanceof` pass.
 * - `locale-string`: `toLocaleString`, `toLocaleDateString` and `toLocaleTimeString`, and the
 *   English-only `toDateString`, `toTimeString` and `toUTCString` where they render as a JSX child.
 * - `fixed-digits`: `toFixed` and `toPrecision`. It reports by default, so a helper cannot hide one,
 *   and passes a value that never reaches a reader: converted back to a number (`Number(…)`, unary
 *   `+`, arithmetic, a comparison), bound to a name that says key or id, written into a URL, a request or storage, or drawn as SVG or CSS
 *   geometry (a `d`, `points`, `transform` or size attribute or style key, a `translate(…)` or path
 *   string).
 * - `date-library`: a format call of date-fns, date-fns-tz, dayjs, moment, luxon, d3-format or
 *   d3-time-format. A year-first numeric pattern (`yyyy-MM-dd`, `%Y-%m-%d`, an ISO timestamp) is a
 *   machine date and passes, as does a dayjs `.format()` with no pattern.
 *
 * Syntactic and one file deep. Known limits: a formatter reached through a computed name
 * (`Intl[name]`), a library re-exported through the app's own module, a dayjs object held in a name
 * and formatted in a file that does not import dayjs, and `String(n)` or `Math.round` printed bare.
 */
import type { Node, Visitor } from '../../factory'
import { isTestFile } from '../../factory'
import type { AstForm } from '../../rule-table'
import { defineRules } from '../../rule-table'
import {
  child,
  children,
  isNode,
  nameOf,
  sameNode,
  stringOf,
  templateQuasis,
  WRAPPERS,
} from '../../ast'

const FORMATTERS: ReadonlySet<string> = new Set([
  'NumberFormat',
  'DateTimeFormat',
  'RelativeTimeFormat',
  'ListFormat',
  'DurationFormat',
])
const LOCALE_METHODS: ReadonlySet<string> = new Set([
  'toLocaleString',
  'toLocaleDateString',
  'toLocaleTimeString',
])
const DIGIT_METHODS: ReadonlySet<string> = new Set(['toFixed', 'toPrecision'])
/** English-only date text, read where it renders: `toUTCString` is also the HTTP date of a header. */
const ENGLISH_DATE_METHODS: ReadonlySet<string> = new Set([
  'toDateString',
  'toTimeString',
  'toUTCString',
])

const parentOf = (node: Node): Node | undefined => {
  const parent = node['parent']
  return isNode(parent) ? parent : undefined
}

const isIntl = (node: Node | undefined): boolean => {
  if (nameOf(node) === 'Intl') return true
  if (node?.type !== 'MemberExpression' || memberName(node) !== 'Intl') return false
  const object = nameOf(child(node, 'object'))
  return object === 'globalThis' || object === 'window'
}

/** `a.b` and `a['b']` name `b`; `a[b]` names nothing. */
function memberName(node: Node): string | undefined {
  const property = child(node, 'property')
  return node['computed'] === true ? stringOf(property) : nameOf(property)
}

/** `new Intl.DateTimeFormat().resolvedOptions()` reads the zone or the locale and formats nothing. */
function readsOnly(node: Node): boolean {
  const parent = parentOf(node)
  if (parent === undefined) return false
  if (parent.type === 'BinaryExpression') return parent['operator'] === 'instanceof'
  if (parent.type === 'MemberExpression') return memberName(parent) === 'supportedLocalesOf'
  if (parent.type !== 'CallExpression' && parent.type !== 'NewExpression') return false
  if (!sameNode(child(parent, 'callee'), node)) return false
  const next = parentOf(parent)
  return next?.type === 'MemberExpression' && memberName(next) === 'resolvedOptions'
}

// ── toFixed: the values that never reach a reader ────────────────────────────────────────────────

const NUMBER_CALLS: ReadonlySet<string> = new Set(['Number', 'parseFloat', 'parseInt'])
/**
 * Calls whose arguments leave the app, at any depth: a request (`axios.post(url, { lat })`), a mutation,
 * an address (`navigate`, `new URL`). A client's own key names do not matter.
 */
const SENDERS =
  /^(?:encodeURI|encodeURIComponent|fetch|\$fetch|ofetch|ky|axios|Request|URL|URLSearchParams|get|post|put|patch|delete|head|request|send|sendBeacon|postMessage|mutate|mutateAsync|navigate|redirect|linkOptions|navTarget|buildLocation|preloadRoute)$/
const WIRE_METHODS: ReadonlySet<string> = new Set(['set', 'append', 'setItem'])
const WIRE_RECEIVER = /(?:params|search|query|url|storage|headers|body|form|formData)$/i
/**
 * The keys of a link or a request built apart from its call, each with the sibling that says so: a
 * link's `search` sits beside `to`, a request's `body` beside `method`. A shown row with a `url` and a
 * `body` is neither.
 */
const SENT_BESIDE: Readonly<Record<string, readonly string[]>> = {
  search: ['to'],
  params: ['to', 'method'],
  query: ['method'],
  body: ['method'],
  headers: ['method'],
}
/** SVG and CSS names that hold geometry, as an attribute or a style key. */
const GEOMETRY: ReadonlySet<string> = new Set(
  (
    'd points transform viewBox x y x1 x2 y1 y2 cx cy r rx ry dx dy width height offset left top right ' +
    'bottom inset translate rotate scale strokeWidth strokeDasharray strokeDashoffset gradientTransform ' +
    'patternTransform transformOrigin gridTemplateColumns gridTemplateRows flexBasis flexGrow ' +
    'animationDelay animationDuration transitionDelay transitionDuration maxWidth maxHeight minWidth ' +
    'minHeight marginLeft marginTop paddingLeft opacity fillOpacity strokeOpacity backgroundSize ' +
    'backgroundPosition clipPath maskImage background backgroundImage boxShadow'
  ).split(' '),
)
/** Attributes that identify, never print. */
const IDENTITY: ReadonlySet<string> = new Set(['key', 'id', 'href', 'src', 'to', 'style'])

const CSS_CALL =
  /(?:translate(?:[XYZ]|3d)?|rotate|scale(?:[XY])?|skew[XY]?|matrix|calc|hsla?|oklch|rgba?|color-mix|cubic-bezier|path|inset|polygon)\($/
const CSS_UNIT = /^(?:px|rem|deg|fr|vh|vw|turn)(?![a-z])/i
/** A scheme, a query that starts the text or leads into a hole. */
const URL_PART = /^\?[\w.-]+=|[?&][\w.[\]-]+=$|:\/\//i
/** A template that starts as a path (`/tiles/…`, `./map`). */
const PATH_HEAD = /^(?:\.{1,2})?\/[a-z0-9_-]/i
/** A path piece that leads into a hole (`${base}/near/${x}`); a unit like `/s` ends the text. */
const PATH_PIECE = /^\/[a-z0-9_-][\w./-]*\/$/i
const PATH_START = /^\s*[Mm](?:\s*|\s+-?[\d.]+.*)$/
/** Nothing but SVG path commands, numbers and separators. */
const PATH_CHARS = /^[MmLlHhVvCcSsQqTtAaZz\d\s,.-]*$/
/** A segment command right before its first number: `L `, `C `. */
const SEGMENT_START = /^\s*(?:[LCQASTHV]|l)\s*$/

/** `i === 0 ? 'M' : 'L'`: a path command chosen at the head of a point. */
const choosesCommand = (node: Node | undefined): boolean =>
  node?.type === 'ConditionalExpression' &&
  [child(node, 'consequent'), child(node, 'alternate')].every((branch) =>
    /^\s*[MLmlCQ]\s*$/.test(stringOf(branch) ?? ''),
  )

/** SVG path text: it opens with a move, or with a segment or a chosen command and holds only path text. */
function isPathTemplate(node: Node, quasis: readonly string[]): boolean {
  if (quasis.length < 3) return false
  const head = quasis[0] ?? ''
  if (PATH_START.test(head) && head.trim() !== '') return true
  if (!quasis.every((quasi) => PATH_CHARS.test(quasi))) return false
  return (
    SEGMENT_START.test(head) || (head === '' && choosesCommand(children(node, 'expressions')[0]))
  )
}

/** Text around holes, a template's or a concatenation's, that spells a URL or a CSS value. */
function isAddressOrStyle(quasis: readonly string[]): boolean {
  if (quasis.some((q) => CSS_CALL.test(q.trimEnd()) || URL_PART.test(q))) return true
  if (PATH_HEAD.test(quasis[0] ?? '') || quasis.slice(1, -1).some((q) => PATH_PIECE.test(q))) {
    return true
  }
  return quasis.slice(1).some((q) => CSS_UNIT.test(q))
}

/** A template that spells a URL, a CSS value, an SVG path or a coordinate pair. */
function isMachineTemplate(node: Node): boolean {
  const quasis = templateQuasis(node)
  if (isAddressOrStyle(quasis) || isPathTemplate(node, quasis)) return true
  return quasis.length === 3 && quasis[0] === '' && quasis[1] === ',' && quasis[2] === ''
}

/** A `+` chain as a template's quasis: its string operands, cut at every other operand. */
function concatQuasis(node: Node, quasis: string[] = ['']): string[] {
  if (node.type === 'BinaryExpression' && node['operator'] === '+') {
    for (const side of ['left', 'right']) concatQuasis(child(node, side) as Node, quasis)
  } else {
    const text = stringOf(node)
    if (text === undefined) quasis.push('')
    else quasis[quasis.length - 1] += text
  }
  return quasis
}

const keyNameOf = (property: Node): string | undefined => {
  if (property['computed'] === true) return undefined
  const key = child(property, 'key')
  return nameOf(key) ?? stringOf(key)
}

const calleeName = (call: Node): string | undefined => {
  const callee = child(call, 'callee')
  return callee?.type === 'MemberExpression' ? memberName(callee) : nameOf(callee)
}

function sendsAway(call: Node): boolean {
  const callee = child(call, 'callee')
  const name = calleeName(call)
  if (name === undefined) return false
  if (SENDERS.test(name)) return true
  if (callee?.type !== 'MemberExpression') return false
  const object = child(callee, 'object')
  if (name === 'stringify') return nameOf(object) === 'JSON'
  const receiver = object?.type === 'MemberExpression' ? memberName(object) : nameOf(object)
  return WIRE_METHODS.has(name) && WIRE_RECEIVER.test(receiver ?? '')
}

const sentWith = (object: Node, wired: string): boolean =>
  children(object, 'properties').some(
    (property) =>
      property.type === 'Property' &&
      (SENT_BESIDE[wired]?.includes(keyNameOf(property) ?? '') ?? false),
  )

/** A `.map` or `.flatMap` callback: what it returns is a part of the list the call makes. */
const isListCallback = (fn: Node): boolean => {
  const call = parentOf(fn)
  return call?.type === 'CallExpression' && /^(?:map|flatMap)$/.test(calleeName(call) ?? '')
}

/** Nodes a formatted value passes through unchanged on its way to where it is used. */
const CARRIERS: ReadonlySet<string> = new Set([
  'TemplateLiteral',
  'ConditionalExpression',
  'LogicalExpression',
  'ChainExpression',
  'JSXExpressionContainer',
  ...WRAPPERS,
])
/** The way from a returned value up to its function. */
const RETURNS: ReadonlySet<string> = new Set(['ReturnStatement', 'BlockStatement', 'IfStatement'])
const KEY_NAME = /^(?:key|id)$|[a-z0-9](?:Key|Id)$/
const NUMERIC_OPERATORS: ReadonlySet<string> = new Set(['-', '*', '/', '%', '**'])
const COMPARISONS: ReadonlySet<string> = new Set(['===', '!==', '==', '!=', '<', '>', '<=', '>='])

/**
 * Whether the value of `start` never reaches a reader: walked upwards through the expression that
 * holds it. A name it is bound to or a function that returns it ends the walk, and the value counts
 * as read.
 */
function staysInMachine(start: Node): boolean {
  let at = start
  let parent = parentOf(at)
  /** False once the value is inside another call or object: an attribute no longer holds it. */
  let direct = true
  /** The key of a link or request object the value sits under, until the object shows which it is. */
  let wired: string | undefined
  while (parent !== undefined) {
    const type = parent.type
    if (type === 'UnaryExpression') {
      return parent['operator'] === '+' || parent['operator'] === '-'
    }
    if (type === 'BinaryExpression') {
      const operator = String(parent['operator'])
      if (NUMERIC_OPERATORS.has(operator) || COMPARISONS.has(operator)) return true
      if (operator === '+' && isAddressOrStyle(concatQuasis(parent))) return true
    } else if (type === 'TemplateLiteral') {
      if (isMachineTemplate(parent)) return true
    } else if (type === 'CallExpression' || type === 'NewExpression') {
      if (sameNode(child(parent, 'callee'), at)) {
        // `x.toFixed(1)` itself, or a method on the printed text: keep walking.
      } else if (NUMBER_CALLS.has(calleeName(parent) ?? '') || sendsAway(parent)) return true
      else direct = false
    } else if (type === 'Property') {
      const key = keyNameOf(parent)
      if (key !== undefined) {
        if (key in SENT_BESIDE) wired = key
        if (direct && (GEOMETRY.has(key) || key.startsWith('--'))) return true
      }
      direct = false
    } else if (type === 'JSXAttribute') {
      const name = nameOf(child(parent, 'name')) ?? ''
      // A link's `search` and `params` are its address.
      if (name === 'search' || name === 'params') return true
      return (direct && (GEOMETRY.has(name) || name.startsWith('data-'))) || IDENTITY.has(name)
    } else if (type === 'MemberExpression') {
      // `x.toFixed(2).replace(…)` is still the printed text; `map[x.toFixed(2)]` is a lookup key.
      if (parent['computed'] === true && sameNode(child(parent, 'property'), at)) return true
    } else if (type === 'VariableDeclarator') {
      // `const rowKey = \`${x.toFixed(2)}\``: a name that says it is a key or an id never prints.
      return KEY_NAME.test(nameOf(child(parent, 'id')) ?? '')
    } else if (type === 'ObjectExpression') {
      if (wired !== undefined && sentWith(parent, wired)) return true
    } else if (type === 'ArrowFunctionExpression' || type === 'FunctionExpression') {
      // Any other callback keeps its value: a toast in `onSuccess` is read, whatever sends around it.
      if (!isListCallback(parent)) return false
    } else if (!CARRIERS.has(type) && !RETURNS.has(type) && type !== 'ArrayExpression') {
      return false
    }
    at = parent
    parent = parentOf(at)
  }
  return false
}

// ── date and number libraries ────────────────────────────────────────────────────────────────────

const DATE_FNS_NAMES: ReadonlySet<string> = new Set([
  'format',
  'formatDate',
  'formatDistance',
  'formatDistanceStrict',
  'formatDistanceToNow',
  'formatDistanceToNowStrict',
  'formatDuration',
  'formatRelative',
  'formatInTimeZone',
  'intlFormat',
  'intlFormatDistance',
  'lightFormat',
])
const D3_NAMES: ReadonlySet<string> = new Set(['format', 'formatPrefix', 'timeFormat', 'utcFormat'])

/** The formatting names a module exports, or undefined for a module the rule does not read. */
function formattersOf(source: string): ReadonlySet<string> | undefined {
  if (/^date-fns(?:-tz)?(?:\/|$)/.test(source)) return DATE_FNS_NAMES
  return /^d3(?:-format|-time-format)?$/.test(source) ? D3_NAMES : undefined
}

/** The position of the pattern argument, per formatter name. */
const PATTERN_AT: Readonly<Record<string, number>> = {
  format: 1,
  formatDate: 1,
  lightFormat: 1,
  formatInTimeZone: 2,
}

const MACHINE_PATTERN =
  /^(?:yyyy|YYYY|uuuu|RRRR|%Y|%G)(?:[-/]?(?:MM|%m|II|'W'II|%V)(?:[-/]?(?:dd|DD|%d))?)?(?:(?:'T'|\[T\]|T|[ _-])(?:HH|%H)(?::?(?:mm|%M)(?::?(?:ss|%S)(?:\.SSS)?)?)?)?(?:'Z'|\[Z\]|%Z|Z{1,2}|X{1,3}|x{1,3})?$/

const isMachinePattern = (node: Node | undefined): boolean => {
  const pattern = stringOf(node) ?? (node ? templateQuasis(node)[0] : undefined)
  return pattern !== undefined && MACHINE_PATTERN.test(pattern)
}

type Chained = 'dayjs' | 'moment' | 'luxon'
const CHAINED: Readonly<Record<string, Chained>> = {
  dayjs: 'dayjs',
  moment: 'moment',
  'moment-timezone': 'moment',
  luxon: 'luxon',
}
const CHAIN_METHODS: Readonly<Record<Chained, ReadonlySet<string>>> = {
  dayjs: new Set(['format', 'fromNow', 'toNow', 'calendar']),
  moment: new Set(['format', 'fromNow', 'toNow', 'calendar']),
  luxon: new Set(['toFormat', 'toRelative', 'toRelativeCalendar']),
}

/**
 * A dayjs or moment pattern, its `[escaped]` words aside: every letter is a token. It tells
 * `x.format('D MMM')` from another object's `.format('hello {name}')`.
 */
const isDatePattern = (text: string): boolean => {
  const bare = text.replace(/\[[^\]]*\]/g, '')
  return /[YMDdHhms]/.test(bare) && /^(?:[YMDdHhmsAaZzSWwQkXxGgELTo]|[^a-zA-Z{}])*$/.test(bare)
}

/** The library a call chain starts from by name: `dayjs.utc(at)`, `DateTime.fromISO(at)`. */
const ROOTS: Readonly<Record<string, Chained>> = {
  dayjs: 'dayjs',
  moment: 'moment',
  DateTime: 'luxon',
}

function chainLibrary(call: Node): Chained | undefined {
  let at = child(child(call, 'callee'), 'object')
  let called = false
  while (at?.type === 'CallExpression' || at?.type === 'MemberExpression') {
    called ||= at.type === 'CallExpression'
    at = child(at, at.type === 'CallExpression' ? 'callee' : 'object')
  }
  return called ? ROOTS[nameOf(at) ?? ''] : undefined
}

const FIX =
  'Format through the door, which follows the provider locale: const f = useFormat() in a component (createFormat({ locale }) outside React), then'
const NEXT =
  "A date for a URL or a server is zonedDay() from basalt-ui/core/zoned or toISOString(); a shape the door lacks takes options on the same call (f.number(n, { notation: 'compact' }))"

export const intlFormatter: AstForm = {
  id: 'intl-formatter',
  detect: ({ context, report }): Visitor => {
    if (isTestFile(context)) return {}
    return {
      MemberExpression(node) {
        const member = memberName(node)
        if (member === undefined || !FORMATTERS.has(member)) return
        if (!isIntl(child(node, 'object')) || readsOnly(node)) return
        report(node, `Intl.${member}`)
      },
      VariableDeclarator(node) {
        const id = child(node, 'id')
        if (id?.type !== 'ObjectPattern' || !isIntl(child(node, 'init'))) return
        for (const property of children(id, 'properties')) {
          const key = keyNameOf(property)
          if (key !== undefined && FORMATTERS.has(key)) report(property, `Intl.${key}`)
        }
      },
    }
  },
  fix: `${FIX} f.number(n), f.date(day), f.dateTime(at), f.time(at) or f.relative(at, now)`,
  next: NEXT,
  fixture: 'format-home/intl-formatter.tsx',
}

/** True when the value is a child of a JSX element: `<p>Since {d.toUTCString()}</p>`. */
function rendersAsChild(node: Node): boolean {
  let at = parentOf(node)
  while (at && (CARRIERS.has(at.type) || at.type === 'BinaryExpression')) {
    if (at.type === 'JSXExpressionContainer') {
      const owner = parentOf(at)
      return owner?.type === 'JSXElement' || owner?.type === 'JSXFragment'
    }
    at = parentOf(at)
  }
  return false
}

export const localeString: AstForm = {
  id: 'locale-string',
  detect: ({ context, report }): Visitor => {
    if (isTestFile(context)) return {}
    return {
      MemberExpression(node) {
        const member = memberName(node)
        if (member !== undefined && LOCALE_METHODS.has(member)) report(node, `.${member}`)
      },
      CallExpression(node) {
        const callee = child(node, 'callee')
        if (callee?.type !== 'MemberExpression') return
        const member = memberName(callee)
        if (member !== undefined && ENGLISH_DATE_METHODS.has(member) && rendersAsChild(node)) {
          report(node, `.${member}()`)
        }
      },
    }
  },
  fix: `${FIX} f.number(n) for a figure, f.date(day), f.dateTime(at) or f.time(at) for a date`,
  next: NEXT,
  fixture: 'format-home/locale-string.tsx',
}

export const fixedDigits: AstForm = {
  id: 'fixed-digits',
  detect: ({ context, report }): Visitor => {
    if (isTestFile(context)) return {}
    return {
      CallExpression(node) {
        const callee = child(node, 'callee')
        if (callee?.type !== 'MemberExpression') return
        const member = memberName(callee)
        if (member === undefined || !DIGIT_METHODS.has(member)) return
        if (!staysInMachine(node)) report(node, `.${member}()`)
      },
    }
  },
  fix: `${FIX} f.number(n, { digits: 1 }), f.percent(fraction, { digits: 1 }) or f.money(n, currency, { digits: 2 }); signed: true writes + and a true minus`,
  next: 'A value read back as a number is Number(n.toFixed(2)) or Math.round; one written into a URL or a request is not reported',
  fixture: 'format-home/fixed-digits.tsx',
}

export const dateLibrary: AstForm = {
  id: 'date-library',
  detect: ({ context, report }): Visitor => {
    if (isTestFile(context)) return {}
    /** Local name to the formatter it imports, and namespace name to a module's formatters. */
    const locals = new Map<string, string>()
    const namespaces = new Map<string, ReadonlySet<string>>()
    const chained = new Set<Chained>()
    const methodCalls: { node: Node; method: string; pattern: Node | undefined }[] = []
    const check = (node: Node, name: string): void => {
      const args = children(node, 'arguments')
      const d3 = args.length === 1
      const pattern = args[PATTERN_AT[name] !== undefined && !d3 ? PATTERN_AT[name] : 0]
      if (!isMachinePattern(pattern)) report(node, `${name}()`)
    }
    return {
      ImportDeclaration(node) {
        if (node['importKind'] === 'type') return
        const source = stringOf(child(node, 'source')) ?? ''
        const library = CHAINED[source]
        if (library !== undefined) chained.add(library)
        const names = formattersOf(source)
        if (names === undefined) return
        const subpath = /^date-fns\/(\w+)$/.exec(source)?.[1]
        for (const specifier of children(node, 'specifiers')) {
          const local = nameOf(child(specifier, 'local'))
          if (local === undefined || specifier['importKind'] === 'type') continue
          if (specifier.type === 'ImportNamespaceSpecifier') namespaces.set(local, names)
          else if (specifier.type === 'ImportDefaultSpecifier') {
            if (subpath !== undefined && names.has(subpath)) locals.set(local, subpath)
          } else {
            const imported = nameOf(child(specifier, 'imported'))
            if (imported !== undefined && names.has(imported)) locals.set(local, imported)
          }
        }
      },
      CallExpression(node) {
        const callee = child(node, 'callee')
        const direct = locals.get(nameOf(callee) ?? '')
        if (direct !== undefined) return check(node, direct)
        if (callee?.type !== 'MemberExpression') return
        const method = memberName(callee)
        if (method === undefined) return
        const names = namespaces.get(nameOf(child(callee, 'object')) ?? '')
        if (names?.has(method)) return check(node, method)
        methodCalls.push({ node, method, pattern: children(node, 'arguments')[0] })
      },
      'Program:exit'() {
        for (const { node, method, pattern } of methodCalls) {
          const root = chainLibrary(node)
          const libraries = root === undefined ? [...chained] : [root]
          if (!libraries.some((library) => CHAIN_METHODS[library].has(method))) continue
          if (method === 'format' || method === 'toFormat') {
            const text = stringOf(pattern)
            if (isMachinePattern(pattern)) continue
            // Off a chain, only a date pattern tells the call from another object's `.format`.
            if (root === undefined && method === 'format') {
              if (text === undefined || !isDatePattern(text)) continue
            } else if (method === 'format' && pattern === undefined) continue
          }
          report(node, `.${method}()`)
        }
      },
    }
  },
  fix: `${FIX} f.date(day, style, options), f.dateTime(at), f.time(at), f.relative(at, now), f.duration(ms) or f.number(n)`,
  next: NEXT,
  fixture: 'format-home/date-library.tsx',
}

export const formatHomeRules = defineRules({
  'format-home': {
    family: 'structure',
    profiles: ['bridge', 'parts', 'app', 'site'],
    zonesOff: ['ejected', 'seed', 'vendored'],
    defect:
      "a figure formatted by hand ignores the reader's language: 5 of 7 apps pinned a locale, and this repo's three apps wrote 68 toFixed and Intl calls past the format door",
    forms: [intlFormatter, localeString, fixedDigits, dateLibrary],
  },
})
