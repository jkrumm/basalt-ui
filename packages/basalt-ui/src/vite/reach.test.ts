import { afterAll, describe, expect, it } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'

import { reachedModules, statements } from './reach'
import type { ModuleImport } from './reach'

const root = mkdtempSync(join(tmpdir(), 'basalt-reach-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const files: Record<string, string> = {
  'dist/page/index.js':
    'import { Facts } from "./facts.js";\nimport { Bar, Title } from "./bar.js";\nexport * from "./star.js";\nexport { Menu as PageMenu } from "../ui/menu.js";\nexport {\n  Bar,\n  Facts,\n  Title\n};\n',
  'dist/page/facts.js':
    'import { cn } from "../core/cn.js";\nimport "./facts.module.css";\nconst Lazy = () => import("./lazy.js");\nexport function Facts() {}\n',
  'dist/page/lazy.js': 'export const x = 1;\n',
  'dist/page/bar.js':
    'import { Sheet } from "basalt-ui/ui/sheet";\nexport const Bar = 1, Title = 2;\n',
  'dist/page/star.js': 'export const Starred = 1;\n',
  'dist/core/cn.js': 'import { clsx } from "clsx";\nexport const cn = clsx;\n',
  'dist/ui/menu.js': 'export const Menu = 1;\n',
  'dist/ui/sheet.js': 'export const Sheet = 1;\n',
  'dist/search/frame.astro': "import { open } from './open.js'\n",
  'dist/search/open.tsx': 'export const open = 1;\n',
  'dist/commented/index.js':
    'export * from "./star.js";\n// export const Ghost = 1;\n// export { Ghost };\n/* export { Ghost }; */\n/*\nexport { Ghost };\n*/\nconst Lazy = () => import("./heavy.js");\n',
  'dist/commented/star.js': 'export const Real = 1;\n',
  'dist/commented/heavy.js': 'export const Heavy = 1;\n',
  'dist/strings/index.js':
    'import { Foo } from "./foo.js";\nexport const SHEETS = "assets/*.css";\nexport { Foo };\n/** doc */\nexport const Bar = 1;\n',
  'dist/strings/foo.js': 'export const Foo = 1;\n',
  'dist/listing/index.js':
    'import { Bar } from "./bar.js";\nexport * from "./star.js";\nexport {\n  // retired, Ghost\n  // see {x}\n  Keep, // see {x}\n  Bar,\n};\n',
  'dist/listing/bar.js': 'export const Bar = 1;\n',
  'dist/listing/star.js': 'export const Real = 1;\n',
  'dist/tone/index.js':
    'import "./tone.css";\nexport * from "./star.js";\nexport const $tone = 1;\n',
  'dist/tone/star.js': 'export const Starred = 1;\n',
  'dist/quoted/index.js':
    'import { Bar } from "./bar.js";\nexport * from "./star.js";\nexport {\n  Bar as "b", // }\n  Bar as Baz, // see {x}\n  Bar\n};\n',
  'dist/quoted/bar.js': 'export const Bar = 1;\n',
  'dist/quoted/star.js': 'export const Real = 1;\n',
  'dist/accent/index.js': 'export * from "./star.js";\nexport const cafeñ = 1;\n',
  'dist/accent/star.js': 'export const cafe = 1;\n',
  'dist/unicode/index.js':
    'import Café from "../core/cn.js";\nimport * as Ñ from "../ui/menu.js";\nexport const Frame = 1;\n',
  'dist/ascii/index.js':
    'import Cafe from "../core/cn.js";\nimport * as N from "../ui/menu.js";\nexport const Frame = 1;\n',
}
for (const [path, text] of Object.entries(files)) {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), text)
}

const reached = (...imports: ModuleImport[]) =>
  reachedModules(root, imports).map((file) => relative(join(root, 'dist'), file))

describe('statements', () => {
  it('leaves out a type-only import whose name starts beyond ASCII', () => {
    expect(statements("import type Ñame from 'basalt-ui/page'\n")).toEqual([])
  })

  it('reads a multi-line import with comments in it, and leaves a type-only one out', () => {
    const text =
      "import type { BoxSlot } from 'basalt-ui'\nimport {\n  Facts, // the row\n  type Fact,\n  /* and */ Page as Frame,\n} from 'basalt-ui/page'\n"
    expect(statements(text).map(({ specifier, names }) => ({ specifier, names }))).toEqual([
      { specifier: 'basalt-ui/page', names: ['Facts', 'Page'] },
    ])
  })
})

describe('a non-ASCII name', () => {
  it('reads a default or namespace import name as an identifier', () => {
    const text =
      "import café from 'basalt-ui/page'\nimport * as ñ from 'basalt-ui/page'\nimport naïve, * as ns from 'basalt-ui/page'\nimport type ß from 'basalt-ui/types'\n"
    expect(statements(text).map(({ specifier, names }) => [specifier, names])).toEqual([
      ['basalt-ui/page', ['default']],
      ['basalt-ui/page', '*'],
      ['basalt-ui/page', '*'],
    ])
  })
})

describe('a comment', () => {
  it('names no import by a quoted specifier', () => {
    const text = [
      "// import 'basalt-ui/shell'",
      "const a = 1 // don't import { Facts } from 'basalt-ui/page'",
      "/**\n * import { Facts } from 'basalt-ui/page'\n */",
      "<div>{/* import('basalt-ui/shell') */}</div>",
      "  {/*\n  import 'basalt-ui/shell'\n  */}",
      "// see src/a */ import 'basalt-ui/shell'",
    ].join('\n')
    expect(statements(text)).toEqual([])
  })

  it('takes no import from the code around a // or /*', () => {
    const text = [
      "const url = 'https://x.dev', glob = 'src /*'; import 'x/after-string'",
      "<p>Don't edit src/* at https://x.dev</p>; import('x/after-prose')",
      "const re = /[ /*]+/g; import('x/after-regex')",
      '<p>Open a block with /* and</p>',
      '/* see the note',
      "import 'x/after-unclosed'",
      "/* c */ import 'x/after-closed'",
      "  *gen() { import('x/generator') }",
      '/**\n * done\n */ import "x/after-block"',
      "/* a\n * b */ import 'x/after-closer'",
      "/* a\n * https://x.dev */ import 'x/after-url-closer'",
      "/* a\n * use // b */ import 'x/after-slashes-closer'",
    ].join('\n')
    expect(
      statements(text)
        .map(({ specifier }) => specifier)
        .toSorted(),
    ).toEqual([
      'x/after-block',
      'x/after-closed',
      'x/after-closer',
      'x/after-prose',
      'x/after-regex',
      'x/after-slashes-closer',
      'x/after-string',
      'x/after-unclosed',
      'x/after-url-closer',
      'x/generator',
    ])
  })

  it('names no import by a template literal outside import()', () => {
    expect(statements('// A parts app that cannot import `basalt-ui/shell`.\n')).toEqual([])
  })
})

const read = (text: string) => statements(text).map(({ specifier, names }) => [specifier, names])

describe('a comment inside a statement', () => {
  // `^` marks a position: a list, or between two words of a statement.
  const shapes = [
    "import {^ A,^ B,^\n} from 'x'",
    "import D,^ {^ A } from 'x'",
    "import^ { A }^ from^ 'x'",
    "export {^ A,^ B^\n} from 'x'",
    "export *^ from^ 'x'",
    "const l = () => import(^\n  'x',\n)",
    // A quote earlier on the line makes the comment doubtful: read, and still no name is lost.
    "import { 'a' as b,^ C^\n} from 'x'",
    "export { A as 'b',^ C^\n} from 'x'",
    // A line that starts with `*` and is no comment.
    "import\n  * as N^ from^ 'x'",
    "export^\n  * from 'x'",
  ]
  const comments = [
    ' // }\n',
    ' // /*\n',
    ' // {\n',
    ' /* } */ ',
    ' /* /* */ ',
    ' /** } */ ',
    ' /* a */// }\n',
    ' /* a *//* } */ ',
    '\n/*\n}\n*/\n',
    '\n/** }\n * /*\n */\n',
  ]

  it('changes nothing about the modules it names', () => {
    for (const shape of shapes) {
      const parts = shape.split('^')
      const plain = read(parts.join(' '))
      expect(plain).toHaveLength(1)
      for (let at = 1; at < parts.length; at++)
        for (const comment of comments) {
          const text = parts.slice(0, at).join(' ') + comment + parts.slice(at).join(' ')
          expect({ text, found: read(text) }).toEqual({ text, found: plain })
        }
    }
  })

  it('reads past a doubtful comment in an export list', () => {
    expect(reached({ specifier: 'basalt-ui/quoted', names: ['Baz', 'Bar'] })).toEqual([
      'quoted/bar.js',
    ])
  })

  it('keeps the name behind a block comment that runs over lines inside a list', () => {
    for (const comment of ['/* see the\n  docs */', "/* don't {\n  */", '/* see\n  } */'])
      expect(read(`import {\n  'a' as b, ${comment} C,\n} from 'x'`)).toEqual([['x', ["'a'", 'C']]])
  })

  it('reads a comment that starts on the slash closing another', () => {
    for (const comment of ['/* x */// }\n', '/* x *//* } */'])
      expect(read(`export {\n  A, ${comment}  B,\n} from 'x'`)).toEqual([['x', ['A', 'B']]])
  })

  it('knows a list by names outside ASCII', () => {
    expect(read("import {\n  café, /* see\n  } */ Bar,\n} from 'x'")).toEqual([
      ['x', ['café', 'Bar']],
    ])
  })

  it('reads a long list of doubtful comments in one go', () => {
    const list = "  'a' as b, // note\n".repeat(2000)
    expect(read(`export {\n${list}  C,\n}`)).toEqual([])
    expect(read(`export {\n${list}  C,\n} from 'x'`)).toHaveLength(1)
  })

  it('keeps a comment out of an export list and a declaration', () => {
    expect(reached({ specifier: 'basalt-ui/listing', names: ['Keep'] })).toEqual(
      ['listing/index.js', 'listing/bar.js', 'listing/star.js'].toSorted(),
    )
  })
})

describe('minified statements', () => {
  it('reads each form with no space after the keyword', () => {
    const text =
      'import{a as e,b}from"x/named";import*as t from"x/space";import n,{c}from"x/both";import"x/bare";export*from"x/star";export{d as f}from"x/list";const l=()=>import(`x/lazy`),m=`y`;important from "x/prose"'
    expect(statements(text).map(({ specifier, names }) => [specifier, names])).toEqual([
      ['x/named', ['a', 'b']],
      ['x/space', '*'],
      ['x/both', ['c', 'default']],
      ['x/star', '*'],
      ['x/list', ['d']],
      ['x/bare', '*'],
      ['x/lazy', '*'],
    ])
  })
})

describe('reachedModules', () => {
  it('follows a named import through the barrel to its module, lazy imports included, and no sibling', () => {
    expect(reached({ specifier: 'basalt-ui/page', names: ['Facts'] })).toEqual([
      'core/cn.js',
      'page/facts.js',
      'page/lazy.js',
    ])
  })

  it('follows a renamed re-export and a star re-export', () => {
    expect(reached({ specifier: 'basalt-ui/page', names: ['PageMenu', 'Starred'] })).toEqual([
      'page/star.js',
      'ui/menu.js',
    ])
  })

  it('finds the source a .js specifier is built from', () => {
    expect(reached({ specifier: 'basalt-ui/search/frame.astro', names: ['default'] })).toEqual([
      'search/frame.astro',
      'search/open.tsx',
    ])
  })

  it('takes everything a namespace import reaches', () => {
    expect(reached({ specifier: 'basalt-ui/page', names: '*' })).toHaveLength(8)
  })

  it('reads a commented export in a barrel as no export, so the barrel does not run', () => {
    expect(reached({ specifier: 'basalt-ui/commented', names: ['Ghost'] })).toEqual([
      'commented/star.js',
    ])
  })

  it('keeps a /* in a string from hiding the exports after it', () => {
    expect(reached({ specifier: 'basalt-ui/strings', names: ['Foo'] })).toEqual(['strings/foo.js'])
  })

  it('reads no export from a comment inside a multi-line export list', () => {
    expect(reached({ specifier: 'basalt-ui/listing', names: ['Bar'] })).toEqual(['listing/bar.js'])
  })

  it('does not take a declaration of cafeñ for cafe', () => {
    expect(reached({ specifier: 'basalt-ui/accent', names: ['cafe'] })).toEqual(['accent/star.js'])
  })

  it('matches a declared name with a $ in it, in a barrel that also star-re-exports', () => {
    expect(reached({ specifier: 'basalt-ui/tone', names: ['$tone'] })).toEqual([
      'tone/index.js',
      'tone/star.js',
    ])
  })

  it('reaches the modules a non-ASCII default or namespace import runs, as an ASCII one does', () => {
    expect(reached({ specifier: 'basalt-ui/unicode', names: '*' })).toEqual([
      'core/cn.js',
      'ui/menu.js',
      'unicode/index.js',
    ])
    expect(reached({ specifier: 'basalt-ui/ascii', names: '*' })).toEqual([
      'ascii/index.js',
      'core/cn.js',
      'ui/menu.js',
    ])
  })
})
