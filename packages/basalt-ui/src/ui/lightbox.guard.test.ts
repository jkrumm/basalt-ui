/**
 * Compile-time proof of the `lightbox` guard, checked by `tsc --noEmit`, and a runtime check that
 * the called props pass through and the cva table resolves.
 */
import { describe, expect, test } from 'bun:test'
import { requiresLightbox } from './lightbox.guard'
import { lightboxVariants } from './lightbox'

describe('lightbox guard', () => {
  test('every called prop is accepted and the table resolves', () => {
    const items = [{ src: 'a.png', alt: 'A', caption: 'First' }]
    expect(
      requiresLightbox({
        items,
        index: 0,
        onIndexChange: () => undefined,
        open: true,
        onOpenChange: () => undefined,
        label: 'Photos',
      }).items,
    ).toBe(items)
    expect(lightboxVariants()).toContain('fixed')
  })
})
