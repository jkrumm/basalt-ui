import { describe, expect, test } from 'bun:test'
import type { NavState } from '../../../core/nav-runtime'
import type { CoreNavConfig } from '../../../core/types'
import { barModel } from './model'

const state: NavState = { activeId: 'b', ancestorIds: new Set() }
const input = (nav: CoreNavConfig) => ({ nav, state })
const item = (id: string) => ({ id, label: id.toUpperCase() })

describe('barModel', () => {
  test('one section of several pages draws its pages, not a slot that names the section', () => {
    const nav: CoreNavConfig = {
      sections: [{ id: 'main', label: 'Main', items: [item('a'), item('b'), item('c')] }],
    }
    const model = barModel(input(nav), nav.sections)
    expect(model.sections.map((s) => s.label)).toEqual(['A', 'B', 'C'])
    expect(model.sections.map((s) => s.only?.id)).toEqual(['a', 'b', 'c'])
    expect(model.sections.map((s) => s.active)).toEqual([false, true, false])
  })

  test('pages past the slots go behind More', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f'].map(item)
    const nav: CoreNavConfig = { sections: [{ id: 'main', label: 'Main', items }] }
    const model = barModel(input({ ...nav }), nav.sections, 4)
    expect(model.sections.map((s) => s.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(model.more.active).toBe(false)
  })

  test('a page with children opens them as its tray', () => {
    const nav: CoreNavConfig = {
      sections: [
        {
          id: 'main',
          label: 'Main',
          items: [{ ...item('a'), children: [item('a1'), item('a2')] }, item('b')],
        },
      ],
    }
    const [first] = barModel(input(nav), nav.sections).sections
    expect(first?.only).toBeUndefined()
    expect(first?.rows[0]?.children.map((r) => r.id)).toEqual(['a1', 'a2'])
  })

  test('two sections keep one slot per section', () => {
    const nav: CoreNavConfig = {
      sections: [
        { id: 's1', label: 'One', items: [item('a'), item('b')] },
        { id: 's2', label: 'Two', items: [item('c'), item('d')] },
      ],
    }
    expect(barModel(input(nav), nav.sections).sections.map((s) => s.label)).toEqual(['One', 'Two'])
  })

  test('a page the phone hides lights More while it is the open page', () => {
    const nav: CoreNavConfig = {
      sections: [
        { id: 'main', label: 'Main', items: [item('a'), { ...item('b'), mobile: false }] },
      ],
    }
    const model = barModel(input(nav), nav.sections)
    expect(model.sections.map((s) => s.active)).toEqual([false])
    expect(model.more.active).toBe(true)
  })

  test('More stays unlit while a bar destination is the open page', () => {
    const nav: CoreNavConfig = {
      sections: [
        { id: 'main', label: 'Main', items: [item('a'), { ...item('b'), mobile: false }] },
      ],
    }
    const model = barModel({ nav, state: { activeId: 'a', ancestorIds: new Set() } }, nav.sections)
    expect(model.more.active).toBe(false)
  })
})
