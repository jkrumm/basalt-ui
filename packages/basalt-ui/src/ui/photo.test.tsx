import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { Photo, photoParts } from './photo'

afterEach(cleanup)

// happy-dom has no network: a relative src fails at once on the blank document, as in avatar.test.tsx.
const blankDocument = () =>
  (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL('about:blank')

describe('photo module', () => {
  test('renders a box with data-slot, and photoParts lists the slot', () => {
    const { container } = render(<Photo src={undefined} alt="Cover" className="aspect-2/3" />)
    const el = container.firstElementChild as HTMLElement
    expect(el.getAttribute('data-slot')).toBe('photo')
    expect(el.className).toContain('aspect-2/3')
    expect(photoParts).toEqual(['photo'])
  })

  test('a missing src draws the fallback box filling the picture, with no image', () => {
    const { container } = render(<Photo src={undefined} alt="" />)
    expect(container.querySelector('img')).toBeNull()
    const fallback = container.querySelector('[data-fallback]') as HTMLElement
    expect(fallback.className).toContain('absolute inset-0')
    expect(fallback.className).toContain('bg-muted')
  })

  test('an empty src is a missing src', () => {
    const { container } = render(<Photo src="" alt="Cover" />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('[data-fallback]')).not.toBeNull()
  })

  test('a failing src drops the image and keeps the fallback in the box', () => {
    blankDocument()
    const { container } = render(<Photo src="/missing.png" alt="" />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('[data-fallback]')).not.toBeNull()
    expect((container.firstElementChild as HTMLElement).hasAttribute('data-image')).toBe(false)
  })

  test('fallback="none" renders nothing for a missing or failing src', () => {
    blankDocument()
    expect(render(<Photo src={undefined} alt="Cover" fallback="none" />).container.innerHTML).toBe(
      '',
    )
    cleanup()
    const failing = render(<Photo src="/missing.png" alt="Cover" fallback="none" />)
    expect(failing.container.innerHTML).toBe('')
  })

  test('a caller node fills the fallback', () => {
    const { container } = render(<Photo src={undefined} alt="Cover" fallback={<b>no cover</b>} />)
    const fallback = container.querySelector('[data-fallback]') as HTMLElement
    expect(fallback.textContent).toBe('no cover')
  })

  test('a decorative picture has a silent fallback; a named one keeps its name', () => {
    const decorative = render(<Photo src={undefined} alt="" />)
    const silent = decorative.container.querySelector('[data-fallback]') as HTMLElement
    expect(silent.getAttribute('aria-hidden')).toBe('true')
    expect(silent.getAttribute('role')).toBeNull()
    cleanup()
    const named = render(<Photo src={undefined} alt="Ada's cover" />)
    const labelled = named.container.querySelector('[data-fallback]') as HTMLElement
    expect(labelled.getAttribute('role')).toBe('img')
    expect(labelled.getAttribute('aria-label')).toBe("Ada's cover")
    expect(labelled.getAttribute('aria-hidden')).toBeNull()
  })
})
