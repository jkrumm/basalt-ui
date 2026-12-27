import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, render } from '@testing-library/react'
import { IconBadge } from './parts'

afterEach(cleanup)

const drawn = (attention: boolean): string => {
  const { container } = render(<IconBadge badge={{ count: 3, attention }} />)
  return container.querySelector('[data-slot="count-badge"]')!.className
}

describe('IconBadge', () => {
  test('a count with attention is drawn differently from one without', () => {
    const plain = drawn(false)
    cleanup()
    const hot = drawn(true)
    expect(plain).toContain('bg-brand-fill')
    expect(hot).toContain('bg-warn')
    expect(hot).not.toContain('bg-brand-fill')
  })
})
