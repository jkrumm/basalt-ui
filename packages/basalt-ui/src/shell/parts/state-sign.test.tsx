import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { StateSign } from './state-sign'

afterEach(cleanup)

describe('StateSign', () => {
  test('draws a named sign per state, the work ring in the muted ink', () => {
    const { getByRole } = render(<StateSign state="work" />)
    const ring = getByRole('img', { name: 'at work' }).querySelector('circle')
    expect(ring?.getAttribute('class')).toBe('stroke-muted-foreground')
  })
})
