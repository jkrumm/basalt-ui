/**
 * Compile-time proof of the `document-tabs` guard, checked by `tsc --noEmit`, and a runtime check
 * that the called props pass through.
 */
import { describe, expect, test } from 'bun:test'
import { requiresDocumentTabs } from './document-tabs.guard'

describe('document-tabs guard', () => {
  test('every called prop is accepted', () => {
    const tabs = [{ id: 'a', label: 'A' }]
    expect(
      requiresDocumentTabs({
        label: 'Open files',
        tabs,
        activeId: 'a',
        onSelect: () => undefined,
        onClose: () => undefined,
        onMove: () => undefined,
        onPin: () => undefined,
      }).tabs,
    ).toBe(tabs)
  })
})
