import { describe, expect, test } from 'bun:test'

import {
  TREE_ROOT,
  byLabel,
  descendantsOf,
  indexTree,
  isLoadingId,
  pathOf,
  viewOf,
} from './tree-model'

type N = { id: string; name: string; children?: readonly N[] | 'load' }
const tree: N[] = [
  {
    id: 'src',
    name: 'src',
    children: [
      {
        id: 'ui',
        name: 'ui',
        children: [
          { id: 'b', name: 'button.tsx' },
          { id: 'a', name: 'alert.tsx' },
        ],
      },
      { id: 'idx', name: 'index.ts' },
    ],
  },
  { id: 'readme', name: 'README.md' },
  { id: 'docs', name: 'docs', children: 'load' },
]
const index = (loaded = new Map<string, readonly N[]>()) =>
  indexTree(tree, (n) => n.children, loaded)
const base = {
  label: (n: N) => n.name,
  hidden: new Set<string>(),
  showHidden: false,
  query: '',
  loading: new Set<string>(),
}

describe('tree model', () => {
  test('indexes every node, parent and lazy folder', () => {
    const i = index()
    expect([...i.byId.keys()]).toEqual(['src', 'ui', 'b', 'a', 'idx', 'readme', 'docs'])
    expect(i.parent.get('b')).toBe('ui')
    expect(i.parent.get('src')).toBe(TREE_ROOT)
    expect([...i.lazy]).toEqual(['docs'])
  })

  test('loaded children join the index and leave the lazy set', () => {
    const i = index(new Map([['docs', [{ id: 'guide', name: 'guide.md' }]]]))
    expect(i.lazy.size).toBe(0)
    expect(i.kids.get('docs')).toEqual(['guide'])
  })

  test('path and descendants', () => {
    const i = index()
    expect(pathOf(i, 'a')).toEqual(['src', 'ui', 'a'])
    expect(pathOf(i, 'nope')).toEqual([])
    expect(descendantsOf(i, 'src')).toEqual(['ui', 'b', 'a', 'idx'])
  })

  test('a filter keeps the matches and opens their parents', () => {
    const v = viewOf(index(), { ...base, query: 'ALERT' })
    expect(v.kids(TREE_ROOT)).toEqual(['src'])
    expect(v.kids('src')).toEqual(['ui'])
    expect(v.kids('ui')).toEqual(['a'])
    expect([...(v.matches ?? [])]).toEqual(['a'])
    expect(v.opened.toSorted()).toEqual(['src', 'ui'])
  })

  test('the filter folds accents, in the query and in the name', () => {
    const named = indexTree<N>([{ id: 'u', name: 'Über.md' }], (n) => n.children, new Map())
    expect([...(viewOf(named, { ...base, query: 'uber' }).matches ?? [])]).toEqual(['u'])
    expect([...(viewOf(named, { ...base, query: 'Ü' }).matches ?? [])]).toEqual(['u'])
  })

  test('a hidden node takes its subtree, unless hidden nodes show', () => {
    const hidden = new Set(['ui'])
    expect(viewOf(index(), { ...base, hidden }).kids('src')).toEqual(['idx'])
    expect(viewOf(index(), { ...base, hidden, query: 'alert' }).kids(TREE_ROOT)).toEqual([])
    expect(viewOf(index(), { ...base, hidden, showHidden: true }).kids('src')).toEqual([
      'ui',
      'idx',
    ])
  })

  test('a compare sorts siblings with folders first', () => {
    const v = viewOf(index(), { ...base, compare: byLabel((n: N) => n.name) })
    expect(v.kids(TREE_ROOT)).toEqual(['docs', 'src', 'readme'])
    expect(v.kids('ui')).toEqual(['a', 'b'])
  })

  test('a loading folder shows one loading row', () => {
    const v = viewOf(index(), { ...base, loading: new Set(['docs']) })
    const kids = v.kids('docs')
    expect(kids).toHaveLength(1)
    expect(isLoadingId(kids[0] ?? '')).toBe(true)
  })

  test('natural label order', () => {
    const items = ['file-10', 'file-2', 'File-1'].map((name) => ({ name }))
    expect(items.toSorted(byLabel((n) => n.name)).map((n) => n.name)).toEqual([
      'File-1',
      'file-2',
      'file-10',
    ])
  })
})
