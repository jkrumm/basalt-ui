import { describe, expect, it, spyOn } from 'bun:test'
import { resolve } from 'node:path'

import { findDoc, readDocs } from './catalog'
import { docs } from './index'
import { typeNamesIn } from './signature-names'
import { describeType, importSubpath, signatureOf } from './types'

const PKG = resolve(import.meta.dir, '..', '..', '..')

/** The type parameters a signature declares: a `<…>` list that a call's `(` follows, as in `link<TDatum, const TX extends Channel<TDatum>>(`. */
function typeParameters(signature: string): Set<string> {
  const names = new Set<string>()
  for (let open = signature.indexOf('<'); open !== -1; open = signature.indexOf('<', open + 1)) {
    let depth = 0
    let close = -1
    for (let at = open; at < signature.length; at++) {
      const ch = signature[at]!
      if (ch === '<' || ch === '(' || ch === '[' || ch === '{') depth++
      else if (ch === '>' && signature[at - 1] !== '=') depth--
      else if (ch === ')' || ch === ']' || ch === '}') depth--
      if (depth === 0) {
        close = at
        break
      }
    }
    if (close === -1 || signature[close + 1] !== '(') continue
    let level = 0
    let word = true
    for (let at = open; at < close; at++) {
      const ch = signature[at]!
      if ('<([{'.includes(ch)) level++
      else if ('>)]}'.includes(ch) && signature[at - 1] !== '=') level--
      else if (ch === ',' && level === 1) word = true
      else if (word && level === 1 && /[A-Za-z_$]/.test(ch)) {
        const name = /^[A-Za-z_$][\w$]*/.exec(signature.slice(at))![0]
        if (name !== 'const') {
          names.add(name)
          word = false
        }
        at += name.length - 1
      }
    }
  }
  return names
}

/**
 * Types a dependency owns that the checker prints into a signature without any source file of this
 * package writing the name: the `@tanstack/charts` mark types in `link` and `rect`, and the
 * `@tanstack/react-hotkeys` types of `useHotkey`. Read them in the dependency. The two DOM types are the browser's.
 */
const EXTERNAL_TYPES: ReadonlySet<string> = new Set([
  'DOMRect',
  'HTMLButtonElement',
  'LinkCallOptions',
  'CartesianChartMark',
  'ChannelOutput',
  'MarkScaleBindings',
  'RectCallOptions',
  'MarkChannelOutput',
  'RectPointYChannelOutput',
  'RectEndpointOutput',
  'AppHotkey',
  'HotkeyCallback',
  'UseAppHotkeyOptions',
])

function run(args: string[]): { code: number; out: string; err: string } {
  const out: string[] = []
  const err: string[] = []
  const log = spyOn(console, 'log').mockImplementation(
    (...a: unknown[]) => void out.push(a.join(' ')),
  )
  const error = spyOn(console, 'error').mockImplementation(
    (...a: unknown[]) => void err.push(a.join(' ')),
  )
  const code = docs(args, PKG)
  log.mockRestore()
  error.mockRestore()
  return { code, out: out.join('\n'), err: err.join('\n') }
}

describe('docs <Type>', () => {
  it('prints a type a signature names: definition, import and the parts that take it', () => {
    const { code, out } = run(['LinkHref'])
    expect(code).toBe(0)
    expect(out).toContain('type LinkHref =')
    expect(out).toContain("import type { LinkHref } from 'basalt-ui'")
    expect(out).toContain('Taken by:')
    expect(out).toContain('StatCard')
  })

  it('prints the fields of a type that is not exported and says so', () => {
    const { code, out } = run(['CommonOptions'])
    expect(code).toBe(0)
    expect(out).toContain('not exported')
    expect(out).toContain('headerIcon?:')
    expect(run(['MeterPartOption']).out).toContain('tone:')
    expect(run(['MeterSpec']).out).toContain('sentence: string')
  })

  it('lets a part win over a type of the same name, and names the type', () => {
    const { out } = run(['Delta'])
    expect(out).toContain('name: Delta')
    const forced = run(['type:Delta'])
    expect(forced.code).toBe(0)
    expect(forced.out).toContain('# Delta')
    expect(run(['StatCard']).out).not.toContain('type named')
  })

  it('finds a type by a case-insensitive name', () => {
    expect(run(['linkhref']).out).toContain('# LinkHref')
  })

  it('names the nearest types beside the nearest parts for a miss', () => {
    const { code, err } = run(['MeterSpek'])
    expect(code).toBe(1)
    expect(err).toContain('Nearest types:')
    expect(err).toContain('MeterSpec')
  })

  it('answers a query that is no identifier with exit 1, never a stack trace', () => {
    for (const query of ['[', '*', '(', '', 'a b']) expect(run([query]).code).toBe(1)
  })

  it('refuses a path', () => {
    expect(run(['../x']).code).toBe(1)
  })
})

describe('every signature in docs/', () => {
  const all = readDocs(PKG)

  it('names only types the command answers', () => {
    const unanswered: string[] = []
    for (const doc of all.filter((d) => !d.recipe)) {
      const signature = signatureOf(doc.text)
      const parameters = typeParameters(signature)
      for (const name of typeNamesIn(signature)) {
        if (parameters.has(name) || EXTERNAL_TYPES.has(name) || name === doc.name) continue
        if (findDoc(all, name) !== undefined) continue
        if (describeType(PKG, all, name) === undefined) unanswered.push(`${doc.stem}: ${name}`)
      }
    }
    expect(unanswered).toEqual([])
  }, 60_000)

  it('resolves the import of an exported type and none for an internal one', () => {
    expect(importSubpath(PKG, 'StatCard')).toBe('basalt-ui/cards')
    expect(importSubpath(PKG, 'CommonOptions')).toBeNull()
  })
})
