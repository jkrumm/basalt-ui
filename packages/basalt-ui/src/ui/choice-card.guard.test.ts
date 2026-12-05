/**
 * Compile-time proof of the `choice-card` guard, checked by `tsc --noEmit`, and a runtime check that the
 * called props pass through and the cva tables resolve.
 */
import { describe, expect, test } from 'bun:test'
import { requiresChoiceCard } from './choice-card.guard'
import { choiceCardVariants } from './choice-card'
import { createElement } from 'react'

describe('choice-card guard', () => {
  test('every called prop is accepted and the table resolves', () => {
    const control = createElement('span')
    expect(requiresChoiceCard({ control, label: 'Pro', trailing: '€12' }).label).toBe('Pro')
    const classes = choiceCardVariants()
    expect(classes).toContain('has-data-checked:border-brand')
    expect(classes).toContain('has-data-checked:ring-brand')
    expect(classes).toContain('has-data-invalid:border-bad')
    expect(classes).toContain('has-data-invalid:has-data-checked:ring-bad')
    expect(classes).toContain('has-focus-visible:outline-offset-2')
    expect(classes).toContain('has-focus-visible:outline-brand')
  })
})
