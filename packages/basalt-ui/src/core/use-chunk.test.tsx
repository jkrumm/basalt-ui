import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { lazyPart } from './use-chunk'

afterEach(cleanup)

const Menu = (): ReactElement => <button type="button">Menu</button>

describe('lazyPart', () => {
  test('a failed fetch holds the box instead of throwing, and the next mount asks again', async () => {
    const report = globalThis.reportError
    const reported: unknown[] = []
    globalThis.reportError = (error) => void reported.push(error)
    try {
      let calls = 0
      const Part = lazyPart(
        async () => {
          calls += 1
          if (calls === 1) throw new Error('offline')
          return Menu
        },
        <span>box</span>,
      )
      const first = render(<Part />)
      await Bun.sleep(10)
      expect(first.queryByRole('button')).toBeNull()
      expect(first.getByText('box')).toBeTruthy()
      cleanup()
      const second = render(<Part />)
      expect(await second.findByRole('button', { name: 'Menu' })).toBeTruthy()
      expect(reported).toHaveLength(1)
    } finally {
      globalThis.reportError = report
    }
  })
})
