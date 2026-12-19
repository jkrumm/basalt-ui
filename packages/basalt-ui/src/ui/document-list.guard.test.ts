/**
 * Compile-time proof of the `document-list` guard, checked by `tsc --noEmit`, and a runtime check
 * that the called props pass through.
 */
import { describe, expect, test } from 'bun:test'
import { requiresRecentList, requiresRevisionList } from './document-list.guard'

describe('document-list guard', () => {
  test('every called prop is accepted', () => {
    const items = [{ id: 'a', label: 'A' }]
    const revisions = [{ id: 'r', at: 1 }]
    expect(requiresRecentList({ label: 'Recent', items }).items).toBe(items)
    expect(
      requiresRevisionList({
        label: 'Revisions',
        revisions,
        selectedId: null,
        onSelect: () => undefined,
        onRestore: () => undefined,
      }).revisions,
    ).toBe(revisions)
  })
})
