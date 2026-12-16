import { describe, expect, test } from 'bun:test'
import { withoutHidden } from './without-hidden'
import type { ReadNavConfig, ReadNavItem } from './types'

const item = (id: string, extra: Partial<ReadNavItem> = {}): ReadNavItem => ({
  id,
  label: id,
  link: { to: `/${id}` },
  ...extra,
})

const home = item('home')
const runs = item('runs')
const admin = item('admin', { children: [item('users'), item('roles')] })
const files = item('files', {
  sections: [
    { id: 'recent', label: 'Recent', items: [item('latest')] },
    { id: 'shared', label: 'Shared', items: [item('mine'), item('theirs')] },
  ],
})
const pinned = item('settings')

const NAV: ReadNavConfig = {
  sections: [
    { id: 'main', label: 'Main', items: [home, runs, files] },
    { id: 'ops', label: 'Ops', items: [admin] },
  ],
  pinned: [pinned],
}

const ids = (items: ReadonlyArray<ReadNavItem>): string[] => items.map((entry) => entry.id)

describe('withoutHidden', () => {
  test('nothing hidden returns the same object', () => {
    expect(withoutHidden(NAV, new Set())).toBe(NAV)
    expect(withoutHidden(NAV, new Set(['nowhere']))).toBe(NAV)
  })

  test('a hidden leaf leaves its section', () => {
    const shown = withoutHidden(NAV, new Set(['runs']))
    expect(ids(shown.sections[0]!.items)).toEqual(['home', 'files'])
    expect(shown.sections[1]).toBe(NAV.sections[1]!)
  })

  test('a hidden parent takes its children and column sections', () => {
    const shown = withoutHidden(NAV, new Set(['admin', 'files']))
    expect(ids(shown.sections[0]!.items)).toEqual(['home', 'runs'])
    expect(shown.sections.map((section) => section.id)).toEqual(['main'])
    expect(JSON.stringify(shown)).not.toContain('users')
    expect(JSON.stringify(shown)).not.toContain('latest')
  })

  test('a section with no item left is dropped', () => {
    const shown = withoutHidden(NAV, new Set(['latest']))
    const column = shown.sections[0]!.items[2]!.sections!
    expect(column.map((group) => group.id)).toEqual(['shared'])
    expect(column[0]).toBe(files.sections![1]!)
  })

  test('a top-level section with every item hidden is dropped', () => {
    const shown = withoutHidden(NAV, new Set(['admin']))
    expect(shown.sections.map((section) => section.id)).toEqual(['main'])
    expect(shown.sections[0]).toBe(NAV.sections[0]!)
  })

  test('an untouched item stays the declared object', () => {
    const shown = withoutHidden(NAV, new Set(['users', 'mine']))
    const [shownHome, shownRuns, shownFiles] = shown.sections[0]!.items
    expect(shownHome).toBe(home)
    expect(shownRuns).toBe(runs)
    expect(shownFiles).not.toBe(files)
    expect(shownFiles!.sections![0]).toBe(files.sections![0]!)
    expect(ids(shown.sections[1]!.items[0]!.children!)).toEqual(['roles'])
    expect(shown.pinned![0]).toBe(pinned)
  })

  test('a hidden pinned item leaves the pinned list', () => {
    expect(withoutHidden(NAV, new Set(['settings'])).pinned).toEqual([])
  })
})
