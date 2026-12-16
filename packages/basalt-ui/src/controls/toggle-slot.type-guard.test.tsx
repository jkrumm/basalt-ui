import { describe, expect, test } from 'bun:test'
import type { ControlHandle } from '../core/ports'
import { spec } from './spec'
import { toggleSlot } from './toggle-slot'

declare const view: ControlHandle<'day' | 'week'> & { readonly scope: 'widget' }
declare const live: ControlHandle<boolean> & { readonly scope: 'widget' }
declare const count: ControlHandle<number> & { readonly scope: 'widget' }
declare const tags: ControlHandle<readonly string[]> & { readonly scope: 'widget' }

// Never called: the compiler alone reads it.
export function types(): void {
  const two = toggleSlot([spec(view, 'View', { as: 'segmented' }), spec(live, 'Live')])
  const length: 2 = two.count
  void length
  // @ts-expect-error a number has no segmented or switch form
  toggleSlot([spec(count, 'Count')])
  // @ts-expect-error a multi is not a single choice
  toggleSlot([spec(tags, 'Tags', { as: 'segmented' })])
}

describe('toggleSlot types', () => {
  test('are checked by tsc', () => {
    expect(types).toBeInstanceOf(Function)
  })
})
