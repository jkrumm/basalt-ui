/**
 * Compile-time proof of the `confirm-dialog` guard, checked by `tsc --noEmit`, and a runtime check
 * that the called props pass through.
 */
import { describe, expect, test } from 'bun:test'
import { requiresConfirmDialog } from './confirm-dialog.guard'

describe('confirm-dialog guard', () => {
  test('every called prop is accepted', () => {
    const onConfirm = (): void => undefined
    const called = requiresConfirmDialog({
      open: true,
      onOpenChange: () => undefined,
      title: 'Delete invoice 41?',
      description: 'This cannot be undone.',
      label: 'Delete',
      cancelLabel: 'Keep it',
      testIds: { panel: 'p', cancel: 'c', confirm: 'a' },
      onConfirm,
      destructive: true,
    })
    expect(called.onConfirm).toBe(onConfirm)
    expect(called.label).toBe('Delete')
  })
})
