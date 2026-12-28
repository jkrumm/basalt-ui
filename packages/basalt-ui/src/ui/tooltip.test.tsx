import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { Tooltip, tooltipParts } from './tooltip'

afterEach(cleanup)

describe('tooltip module', () => {
  test('closed, the trigger is the child itself and no popup renders', () => {
    const { container } = render(
      <Tooltip label="Copy link">
        <button type="button">Copy</button>
      </Tooltip>,
    )
    expect(container.querySelectorAll('button')).toHaveLength(1)
    expect(document.querySelector('[data-slot="tooltip-content"]')).toBeNull()
  })

  test('open, the popup carries the string label in the top layer', () => {
    const { container } = render(
      <Tooltip label="Copy link" defaultOpen>
        <button type="button">Copy</button>
      </Tooltip>,
    )
    const popup = document.querySelector('[data-slot="tooltip-content"]')
    expect(popup?.textContent).toBe('Copy link')
    expect(popup?.getAttribute('popover')).not.toBeNull()
    expect(container.contains(popup)).toBe(true)
    expect(tooltipParts).toEqual({ tooltip: 'tooltip-content', 'rich-tooltip': 'rich-tooltip' })
  })

  test('a trigger named like the label is not described by it a second time', () => {
    const { getByRole } = render(
      <Tooltip label="Copy link" defaultOpen>
        <button type="button" aria-label="Copy link" />
      </Tooltip>,
    )
    expect(getByRole('button').getAttribute('aria-describedby')).toBeNull()
  })

  test('the trigger keeps its own name: the popup is a visual label, not the accessible name', () => {
    const { container } = render(
      <Tooltip label="Copy link" defaultOpen>
        <button type="button" aria-label="Copy link">
          <span aria-hidden="true">#</span>
        </button>
      </Tooltip>,
    )
    expect(container.querySelector('button')?.getAttribute('aria-label')).toBe('Copy link')
    expect(document.querySelector('[data-slot="tooltip-content"]')?.className).toContain(
      'pointer-events-none',
    )
  })
})
