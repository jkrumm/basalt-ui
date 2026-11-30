/**
 * Compile-time proof of the `tree` guard, checked by `tsc --noEmit`: a props type that stops
 * accepting a prop composites call fails, one that accepts more passes.
 */
import { describe, expect, test } from 'bun:test'
import { TREE_DEFAULTS, treeParts } from './tree'
import { requiresTree } from './tree.guard'

type CalledTree = Parameters<typeof requiresTree>[0]
type Accepts<P> = (c: CalledTree) => P

type WithoutActive = {
  label: string
  items: readonly { id: string; name: string }[]
  itemLabel: (item: { id: string; name: string }) => string
  itemChildren: (item: { id: string; name: string }) => undefined
  active?: null | undefined
}

// @ts-expect-error active is called but no longer accepted
export const removed: Accepts<WithoutActive> = requiresTree

describe('tree guard', () => {
  test('the requires function passes through and the tables resolve', () => {
    const props = {
      label: 'Files',
      items: [{ id: 'a', name: 'a.ts' }],
      itemLabel: (n: { name: string }) => n.name,
      itemChildren: () => undefined,
      active: 'a',
    }
    expect(requiresTree(props)).toBe(props)
    expect(treeParts).toContain('tree-item')
    expect(TREE_DEFAULTS).toContain('rename')
  })
})
