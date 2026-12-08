import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { IntlScope } from '../core/provider-props'
import { Skeleton, Spinner, skeletonParts, skeletonVariants } from './skeleton'

afterEach(cleanup)

describe('skeleton module', () => {
  test('every part carries data-slot and skeletonParts lists them', () => {
    const { container } = render(
      <>
        <Skeleton />
        <Spinner />
      </>,
    )
    const slots = [...container.querySelectorAll('[data-slot]')].map((el) =>
      el.getAttribute('data-slot'),
    )
    expect(slots).toEqual([...skeletonParts])
  })

  test('server render keeps the slots', () => {
    const html = renderToString(
      <>
        <Skeleton />
        <Spinner />
      </>,
    )
    expect(html).toContain('data-slot="skeleton"')
    expect(html).toContain('data-slot="spinner"')
  })
})

describe('skeleton floor', () => {
  test('a Skeleton is one line of the surrounding text: 1lh high, never a fixed height', () => {
    const classes = skeletonVariants().split(' ')
    expect(classes).toContain('h-lh')
    expect(classes.some((c) => /^(h|min-h|size)-(?!lh$)/.test(c))).toBe(false)
  })

  test('height is the final block height in px', () => {
    const { container } = render(<Skeleton height={240} />)
    expect(container.querySelector<HTMLElement>('[data-slot="skeleton"]')?.style.height).toBe(
      '240px',
    )
  })

  test('a percentage height fills a parent with a set height', () => {
    const { container } = render(
      <div style={{ height: '12rem' }}>
        <Skeleton height="100%" />
      </div>,
    )
    expect(container.querySelector<HTMLElement>('[data-slot="skeleton"]')?.style.height).toBe(
      '100%',
    )
  })

  test('a ratio shapes the block by its width: no line height, and a height wins over it', () => {
    const { container } = render(
      <>
        <Skeleton ratio={2 / 3} />
        <Skeleton ratio={1} height={40} />
      </>,
    )
    const [shaped, fixed] = [...container.querySelectorAll<HTMLElement>('[data-slot="skeleton"]')]
    expect(shaped!.style.aspectRatio).toStartWith('0.66')
    expect(shaped!.className.split(' ')).toContain('h-auto')
    expect(shaped!.className.split(' ')).not.toContain('h-lh')
    expect(fixed!.style.height).toBe('40px')
    expect(fixed!.style.aspectRatio).toBe('')
  })

  test('layout classes narrow it and the height stays', () => {
    const { container } = render(<Skeleton className="w-40 text-lg" />)
    const el = container.firstElementChild as HTMLElement
    expect(el.className).toContain('w-40')
    expect(el.className).toContain('h-lh')
  })

  test('the pulse is motion-safe only and the box is hidden from assistive tech', () => {
    const { container } = render(<Skeleton />)
    const el = container.firstElementChild as HTMLElement
    expect(el.className).toContain('motion-safe:animate-pulse')
    expect(el.className).not.toMatch(/(^| )animate-/)
    expect(el.getAttribute('aria-hidden')).toBe('true')
  })
})

describe('Spinner', () => {
  test('is a status named Loading with no provider', () => {
    const { getByRole } = render(<Spinner />)
    expect(getByRole('status').getAttribute('aria-label')).toBe('Loading')
  })

  test('the name follows the provider messages', () => {
    const { getByRole } = render(
      <IntlScope messages={{ 'base.spinner.loading': 'Lädt' }}>
        <Spinner />
      </IntlScope>,
    )
    expect(getByRole('status').getAttribute('aria-label')).toBe('Lädt')
  })

  test('is one line high and turns only when motion is allowed', () => {
    const { container } = render(<Spinner />)
    const el = container.firstElementChild as HTMLElement
    expect(el.className).toContain('aspect-square')
    expect(el.className).toContain('motion-safe:[&>svg]:animate-spin')
    expect(el.className).not.toMatch(/(^| )animate-/)
  })
})
