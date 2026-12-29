import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test'
import { useContextTrigger } from '../core/context-trigger'
import { Tooltip } from './tooltip'

beforeEach(() => void jest.useFakeTimers())
afterEach(() => {
  cleanup()
  jest.useRealTimers()
})

const pass = (ms: number): void => act(() => void jest.advanceTimersByTime(ms))
const popup = (): Element | null => document.querySelector('[data-slot="tooltip-content"]')

function Mark({ open }: { open?: boolean }) {
  const context = useContextTrigger({ onOpen: () => {} })
  return (
    <Tooltip label="A change" delay={100} {...(open === true && { defaultOpen: true })}>
      <button type="button" {...context}>
        x
      </button>
    </Tooltip>
  )
}

describe('tooltip under a context menu', () => {
  test('an open tooltip closes as the menu opens', () => {
    const { getByRole } = render(<Mark open />)
    expect(popup()).not.toBeNull()
    fireEvent.contextMenu(getByRole('button'))
    pass(1000)
    expect(popup()).toBeNull()
  })

  test('a hover delay still running does not open over the menu', () => {
    const { getByRole } = render(<Mark />)
    const button = getByRole('button')
    fireEvent.pointerEnter(button, { pointerType: 'mouse' })
    fireEvent.mouseEnter(button)
    fireEvent.mouseMove(button)
    fireEvent.contextMenu(button)
    pass(1000)
    expect(popup()).toBeNull()
  })
})
