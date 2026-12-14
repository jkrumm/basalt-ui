/**
 * No shipped site part draws an eyebrow: no class string pairs `uppercase` with a `tracking-*`
 * class, no CSS block pairs `text-transform: uppercase` with `letter-spacing`, and no props type
 * has an eyebrow member. It reads the `basalt-ui/static` parts and the CSS generator. The
 * Starlight bridge (`starlight.css`, a template) styles Starlight's own labels and is not read.
 */
import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { generateCss } from '../css/generate'
import { classTokens } from '../lint/factory'

const SRC = join(import.meta.dirname, '..')

const sources = [
  ...readdirSync(join(SRC, 'static'), { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.tsx') && !name.endsWith('.test.tsx'))
    .map((name) => join(SRC, 'static', name)),
  join(SRC, 'css', 'generate.ts'),
]

const utility = (token: string): string =>
  token.slice(token.lastIndexOf(':') + 1).replace(/^!|!$/g, '')

function trackedUppercase(text: string): boolean {
  const names = classTokens(text).map(utility)
  return names.includes('uppercase') && names.some((name) => /^-?tracking-/.test(name))
}

const textOf = (node: ts.Node): string | undefined =>
  ts.isStringLiteralLike(node) ||
  ts.isTemplateHead(node) ||
  ts.isTemplateMiddle(node) ||
  ts.isTemplateTail(node)
    ? node.text
    : undefined

/** Every string under a node, joined: `cn('uppercase', on && 'tracking-wide')` is one class list. */
function joined(node: ts.Node): string {
  const own = textOf(node)
  if (own !== undefined) return own
  const parts: string[] = []
  ts.forEachChild(node, (child) => void parts.push(joined(child)))
  return parts.join(' ')
}

function sourceOffences(path: string, text: string): string[] {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
  const found: string[] = []
  const report = (node: ts.Node, what: string): void => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart())
    found.push(`${relative(SRC, path)}:${line + 1} ${what}`)
  }
  const visit = (node: ts.Node): void => {
    const literal = textOf(node)
    const isClassList = ts.isCallExpression(node) && node.expression.getText() === 'cn'
    const classes = isClassList ? joined(node) : literal
    if (classes !== undefined && trackedUppercase(classes)) report(node, 'tracked uppercase class')
    if (ts.isPropertySignature(node) && /eyebrow/i.test(node.name.getText())) {
      report(node, 'eyebrow prop')
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

/** The innermost blocks of a stylesheet: the ones that hold declarations. */
function cssOffences(name: string, css: string): string[] {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]*)\{([^{}]*)\}/g)]
    .filter(
      ([, , body = '']) => /text-transform:\s*uppercase/.test(body) && /letter-spacing:/.test(body),
    )
    .map(([, selector = '']) => `${name} ${selector.trim()}`)
}

describe('no eyebrow labels', () => {
  test('no site part or generator string draws a tracked uppercase label or takes an eyebrow', () => {
    expect(sources.length).toBeGreaterThan(10)
    expect(sources.flatMap((path) => sourceOffences(path, readFileSync(path, 'utf8')))).toEqual([])
  })

  test('no block of a generated stylesheet tracks an uppercase label', () => {
    const sheets = Object.entries(generateCss()).filter(([name]) => name !== 'starlight.css')
    expect(sheets.flatMap(([name, css]) => cssOffences(name, css))).toEqual([])
  })

  test('the check reports each form of the label', () => {
    const fixture = join(SRC, 'static', 'fixture.tsx')
    expect(sourceOffences(fixture, "const a = 'font-mono uppercase tracking-wider'")).toHaveLength(
      1,
    )
    expect(
      sourceOffences(fixture, "const a = cn('font-mono md:uppercase', on && 'tracking-wide')"),
    ).toHaveLength(1)
    expect(sourceOffences(fixture, 'type P = { eyebrow?: string }')).toHaveLength(1)
    expect(
      cssOffences('x.css', '.a {\n  letter-spacing: 0.05em;\n  text-transform: uppercase;\n}\n'),
    ).toHaveLength(1)
  })
})
