import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'bun:test'
import { buttonVariants } from 'basalt-ui/ui/button'
import { BasaltMark, siteAction } from './brand-link'

afterEach(cleanup)

test('the header action links back to basalt-ui.com under its name', () => {
  if (siteAction.kind !== 'custom') throw new Error('siteAction draws its own anchor')
  render(<>{siteAction.render({ height: 32, sizeClass: 'compact' })}</>)
  const link = screen.getByRole('link', { name: 'basalt-ui.com' })
  expect(link.getAttribute('href')).toBe('https://basalt-ui.com/')
})

test('the back control is the primary button with an arrow where there is room', () => {
  if (siteAction.kind !== 'custom') throw new Error('siteAction draws its own anchor')
  render(<>{siteAction.render({ height: 32, sizeClass: 'medium' })}</>)
  const link = screen.getByRole('link', { name: 'basalt-ui.com' })
  expect(link.getAttribute('href')).toBe('https://basalt-ui.com/')
  expect(link.className).toBe(buttonVariants({ variant: 'primary', size: 'sm' }))
  expect(link.querySelector('svg')).not.toBeNull()
})

test('the mark is a square with no text', () => {
  const { container } = render(<BasaltMark />)
  expect(container.textContent).toBe('')
  expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true')
})
