import { describe, expect, it, spyOn } from 'bun:test'
import { resolve } from 'node:path'

import { unknownFlag, USAGE } from '../help'
import { run } from '../index'
import type { DocFile } from './catalog'
import {
  findDoc,
  flowList,
  isPathQuery,
  nearNames,
  parseFrontmatter,
  partDocs,
  readDocs,
} from './catalog'
import { docs, parts } from './index'

/** The package root: src/cli/docs up three levels. */
const PKG = resolve(import.meta.dir, '..', '..', '..')

function fake(name: string | undefined, stem: string, recipe = false): DocFile {
  return {
    name,
    stem,
    doc: recipe ? `docs/recipes/${stem}.md` : `docs/${stem}.md`,
    recipe,
    text: '',
    front: new Map(),
  }
}

function capture(stream: 'log' | 'error'): { lines: string[]; restore: () => void } {
  const lines: string[] = []
  const spy = spyOn(console, stream).mockImplementation((...args: unknown[]) => {
    lines.push(args.map(String).join(' '))
  })
  return { lines, restore: () => spy.mockRestore() }
}

describe('frontmatter reading', () => {
  it('reads single-quoted scalars with their doubled quotes', () => {
    const front = parseFrontmatter("---\nname: X\nuse when: 'it''s the one'\n---\n# X\n")
    expect(front.get('use when')).toBe("it's the one")
    expect(front.get('name')).toBe('X')
  })

  it('reads nothing without a leading block', () => {
    expect(parseFrontmatter('# no frontmatter\nname: X\n').size).toBe(0)
  })

  it('reads a flow list as its items, and none for [] or an absent key', () => {
    expect(flowList('[A, B]')).toEqual(['A', 'B'])
    expect(flowList("['x', 'y']")).toEqual(['x', 'y'])
    expect(flowList('[]')).toEqual([])
    expect(flowList(undefined)).toEqual([])
  })
})

describe('the part docs', () => {
  const parts = partDocs(readDocs(PKG))

  it('lists every top-level doc with a name and a use when, sorted by name', () => {
    expect(parts.length).toBeGreaterThan(50)
    for (const part of parts) {
      expect(part.name.length).toBeGreaterThan(0)
      expect(part.useWhen.length).toBeGreaterThan(0)
    }
    const names = parts.map((p) => p.name)
    expect(names).toEqual(names.toSorted())
  })

  it('projects StatCard with its import and its doc path', () => {
    const card = parts.find((p) => p.name === 'StatCard')
    expect(card?.import).toBe('basalt-ui/cards')
    expect(card?.doc).toBe('docs/stat-card.md')
    expect(card?.neverWhen).toContain('chart')
    expect(Array.isArray(card?.instead)).toBe(true)
  })

  it('never lists a recipe', () => {
    expect(parts.some((p) => p.doc.startsWith('docs/recipes/'))).toBe(false)
  })
})

describe('findDoc', () => {
  const docs = [
    fake('Board', 'board'),
    fake('board', 'other'),
    fake(undefined, 'stat-card'),
    fake('add-page', 'add-page', true),
  ]

  it('takes an exact name before a case-insensitive one', () => {
    expect(findDoc(docs, 'Board')?.name).toBe('Board')
    expect(findDoc(docs, 'board')?.stem).toBe('other')
    expect(findDoc(docs, 'BOARD')?.name).toBe('Board')
  })

  it('takes a file stem when no name matches', () => {
    expect(findDoc(docs, 'stat-card')?.stem).toBe('stat-card')
  })

  it('finds a part that shares its module doc by its heading', () => {
    const shared = { ...fake('DatePicker', 'date-picker'), text: '# x\n\n### `DateRangePicker`\n' }
    expect(findDoc([shared], 'DateRangePicker')?.stem).toBe('date-picker')
    expect(findDoc([shared], 'DateRange')).toBeUndefined()
  })

  it('looks at recipes only under recipes/<stem>', () => {
    expect(findDoc(docs, 'recipes/add-page')?.recipe).toBe(true)
    expect(findDoc(docs, 'recipes/stat-card')).toBeUndefined()
  })

  it('finds nothing for an unknown name', () => {
    expect(findDoc(docs, 'NoSuchPart')).toBeUndefined()
  })

  it('names the nearest docs for a near miss, at most five', () => {
    const real = readDocs(PKG)
    const near = nearNames(real, 'StatCrd')
    expect(near).toContain('StatCard')
    expect(near.length).toBeLessThanOrEqual(5)
  })
})

describe('path queries are refused', () => {
  it('refuses traversal and any path outside recipes/<stem>', () => {
    expect(isPathQuery('../package.json')).toBe(true)
    expect(isPathQuery('docs/stat-card')).toBe(true)
    expect(isPathQuery('a\\b')).toBe(true)
  })

  it('accepts a bare name, a stem and recipes/<stem>', () => {
    expect(isPathQuery('StatCard')).toBe(false)
    expect(isPathQuery('stat-card')).toBe(false)
    expect(isPathQuery('recipes/add-page')).toBe(false)
  })

  it('exits 1 for traversal without reading outside docs/', () => {
    const err = capture('error')
    try {
      expect(docs(['../package.json'], PKG)).toBe(1)
    } finally {
      err.restore()
    }
    expect(err.lines.join('\n')).toContain('is a path')
  })
})

describe('the docs and parts verbs', () => {
  it('prints the StatCard doc with its frontmatter', () => {
    const out = capture('log')
    try {
      expect(docs(['StatCard'], PKG)).toBe(0)
    } finally {
      out.restore()
    }
    expect(out.lines.join('\n')).toContain('name: StatCard')
  })

  it('exits 1 for an unknown name and names the nearest', () => {
    const err = capture('error')
    try {
      expect(docs(['StatCrd'], PKG)).toBe(1)
    } finally {
      err.restore()
    }
    const text = err.lines.join('\n')
    expect(text).toContain("no doc or type named 'StatCrd'")
    expect(text).toContain('StatCard')
  })

  it('takes exactly one name', () => {
    const err = capture('error')
    try {
      expect(docs([], PKG)).toBe(1)
      expect(docs(['StatCard', 'Board'], PKG)).toBe(1)
    } finally {
      err.restore()
    }
  })

  it('parts --json prints an array of the six keys', () => {
    const out = capture('log')
    try {
      expect(parts(['--json'], PKG)).toBe(0)
    } finally {
      out.restore()
    }
    const list = JSON.parse(out.lines.join('\n')) as Record<string, unknown>[]
    expect(list.length).toBeGreaterThan(50)
    expect(Object.keys(list[0] ?? {})).toEqual([
      'name',
      'useWhen',
      'neverWhen',
      'instead',
      'import',
      'doc',
    ])
  })

  it('parts prints one tab-separated line per part', () => {
    const out = capture('log')
    try {
      expect(parts([], PKG)).toBe(0)
    } finally {
      out.restore()
    }
    expect(out.lines.length).toBeGreaterThan(50)
    for (const line of out.lines) expect(line.split('\t')).toHaveLength(3)
  })

  it('the dispatcher routes both verbs and accepts their flags', () => {
    const out = capture('log')
    try {
      expect(run(['docs', 'StatCard'])).toBe(0)
      expect(run(['parts', '--json'])).toBe(0)
    } finally {
      out.restore()
    }
    expect(unknownFlag('docs', ['StatCard'])).toBeNull()
    expect(unknownFlag('docs', ['--json'])).toBe('--json')
    expect(unknownFlag('parts', ['--json'])).toBeNull()
    expect(unknownFlag('parts', ['--nope'])).toBe('--nope')
  })
})

describe('the verbs are named in help', () => {
  it('lists docs and parts in the usage synopsis', () => {
    const synopsis = USAGE.slice(0, USAGE.indexOf('\n\n'))
    expect(synopsis).toContain('docs <name>')
    expect(synopsis).toContain('parts [--json]')
  })
})
