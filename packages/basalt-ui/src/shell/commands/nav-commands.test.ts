import { describe, expect, test } from 'bun:test'
import { plainMessages } from '../../core/messages/use-messages'
import { shell } from '../../core/messages/shell'
import { navCommands } from './nav-commands'
import type { ReadNavConfig } from '../../router/nav/types'

const item = (id: string, extra: object = {}) => ({
  id,
  label: id.toUpperCase(),
  link: { to: `/${id}` },
  ...extra,
})

const NAV: ReadNavConfig = {
  sections: [
    {
      id: 's1',
      label: 'One',
      items: [
        item('a', { children: [{ id: 'a1', label: 'A1', link: { to: '/a/1' } }] }),
        item('b'),
      ],
    },
    { id: 's2', label: 'Two', items: [item('c')] },
  ],
  pinned: [item('settings')],
}

describe('navCommands', () => {
  test('Mod+N goes to the Nth top-level item in defineNav order, children after their parent', () => {
    const rows = navCommands(NAV, plainMessages(shell)).map((cmd) => [cmd.id, cmd.chord])
    expect(rows).toEqual([
      ['nav.a', 'Mod+1'],
      ['nav.a1', undefined],
      ['nav.b', 'Mod+2'],
      ['nav.c', 'Mod+3'],
      ['nav.settings', 'Mod+4'],
    ])
  })

  test('reordering the declaration renumbers the keys', () => {
    const reordered: ReadNavConfig = {
      sections: [{ ...NAV.sections[1]!, items: [...NAV.sections[1]!.items] }, NAV.sections[0]!],
    }
    const byId = Object.fromEntries(
      navCommands(reordered, plainMessages(shell)).map((cmd) => [cmd.id, cmd.chord]),
    )
    expect(byId['nav.c']).toBe('Mod+1')
    expect(byId['nav.a']).toBe('Mod+2')
    expect(byId['nav.b']).toBe('Mod+3')
  })

  test('only the first nine top-level items get a key and a child label carries its trail', () => {
    const many: ReadNavConfig = {
      sections: [
        { id: 's', label: 'S', items: Array.from({ length: 11 }, (_, i) => item(`i${i}`)) },
      ],
    }
    const chords = navCommands(many, plainMessages(shell)).map((cmd) => cmd.chord)
    expect(chords.slice(0, 9)).toEqual(Array.from({ length: 9 }, (_, i) => `Mod+${i + 1}`))
    expect(chords.slice(9)).toEqual([undefined, undefined])
    expect(navCommands(NAV, plainMessages(shell))[1]?.label).toBe('Go to A / A1')
  })

  test('a disabled item is not listed but keeps its number', () => {
    const nav: ReadNavConfig = {
      sections: [{ id: 's', label: 'S', items: [item('x', { disabled: true }), item('y')] }],
    }
    expect(navCommands(nav, plainMessages(shell)).map((cmd) => [cmd.id, cmd.chord])).toEqual([
      ['nav.y', 'Mod+2'],
    ])
  })

  test('two items of one label name their section; a unique label stays plain', () => {
    const nav: ReadNavConfig = {
      sections: [
        { id: 'fleet', label: 'Fleet', items: [item('f-services', { label: 'Services' })] },
        {
          id: 'billing',
          label: 'Billing',
          items: [item('b-services', { label: 'Services' }), item('plans')],
        },
      ],
    }
    const labels = navCommands(nav, plainMessages(shell)).map((cmd) => cmd.label)
    expect(labels).toEqual(['Go to Services · Fleet', 'Go to Services · Billing', 'Go to PLANS'])
  })
})
