import { describe, expect, test } from 'bun:test'
import { flattenNavEntries, resolveActive } from '../router/nav/resolve-active'
import type { ReadNavConfig } from '../router/nav/types'
import { columnItem, projectColumn } from './core/column'
import { phoneGroups } from './core/phone-groups'
import { projectRail } from './core/projector'

const NAV: ReadNavConfig = {
  sections: [
    {
      id: 'main',
      label: 'Main',
      items: [
        { id: 'home', label: 'Home', link: { to: '/' } },
        {
          id: 'files',
          label: 'Files',
          link: { to: '/files' },
          sections: [
            {
              id: 'library',
              label: 'Library',
              items: [
                { id: 'recent', label: 'Recent', link: { to: '/files/recent' } },
                { id: 'shared', label: 'Shared', link: { to: '/files/shared' } },
              ],
            },
            {
              id: 'places',
              label: 'Places',
              items: [{ id: 'trash', label: 'Trash', link: { to: '/files/trash' } }],
            },
          ],
        },
      ],
    },
  ],
}

describe('a section column', () => {
  test('its items are the item’s descendants for the resolver and the crumbs', () => {
    const active = resolveActive(NAV, '/files/shared')
    expect(active.activeId).toBe('shared')
    expect([...active.ancestorIds]).toEqual(['files'])
    const entry = flattenNavEntries(NAV).find((e) => e.item.id === 'trash')
    expect(entry?.ancestors.map((a) => a.id)).toEqual(['files'])
    expect(entry?.section).toBe('Main')
  })

  test('opens for the item itself and for any of its items, and for nothing else', () => {
    expect(columnItem(NAV, resolveActive(NAV, '/files'))?.id).toBe('files')
    expect(columnItem(NAV, resolveActive(NAV, '/files/trash'))?.id).toBe('files')
    expect(columnItem(NAV, resolveActive(NAV, '/'))).toBeUndefined()
  })

  test('projects its groups as rail rows, lit and badged like the rail', () => {
    const state = resolveActive(NAV, '/files/recent')
    const model = projectColumn({ nav: NAV, state, badges: { shared: { count: 3 } } })
    expect(model?.id).toBe('files')
    expect(model?.label).toBe('Files')
    expect(model?.groups.map((g) => [g.id, g.rows.map((r) => r.id)])).toEqual([
      ['library', ['recent', 'shared']],
      ['places', ['trash']],
    ])
    const recent = model?.groups[0]?.rows[0]
    expect(recent?.active).toBe(true)
    expect(model?.groups[0]?.rows[1]?.badge).toEqual({ count: 3 })
  })

  test('the rail draws the item as a leaf on the path, carrying its column’s badges', () => {
    const state = resolveActive(NAV, '/files/recent')
    const rail = projectRail({ nav: NAV, state, badges: { shared: { count: 3 } } })
    const files = rail.sections[0]?.rows[1]
    expect(files?.children).toEqual([])
    expect(files?.ancestor).toBe(true)
    expect(files?.active).toBe(false)
    expect(files?.rollup).toEqual({ count: 3 })
  })

  test('columnInline draws the column as the item’s children, badges rolled up once', () => {
    const state = resolveActive(NAV, '/')
    const badges = { shared: { count: 3 } }
    const rail = projectRail({ nav: NAV, state, badges, columnInline: true })
    const files = rail.sections[0]?.rows[1]
    expect(files?.children.map((row) => [row.id, row.depth])).toEqual([
      ['recent', 1],
      ['shared', 1],
      ['trash', 1],
    ])
    expect(files?.rollup).toEqual({ count: 3 })
    expect(projectRail({ nav: NAV, state, badges }).sections[0]?.rows[1]?.children).toEqual([])
  })

  test('on the phone the column’s items are the item’s rows', () => {
    const state = resolveActive(NAV, '/files/trash')
    const rows = phoneGroups({ nav: NAV, state }).flatMap((group) => group.rows)
    const files = rows.find((row) => row.id === 'files')
    expect(files?.children.map((row) => row.id)).toEqual(['recent', 'shared', 'trash'])
    expect(files?.children.find((row) => row.id === 'trash')?.active).toBe(true)
  })
})
