import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import { PhotoStrip } from './photo-strip'
import type { GridPhoto } from './layout'

afterEach(cleanup)

const many: GridPhoto[] = Array.from({ length: 50_000 }, (_, i) => ({
  id: String(i),
  ratio: i % 2 === 0 ? 1.5 : 2 / 3,
}))

function Strip({ start = null }: { start?: string | null }) {
  const [current, setCurrent] = useState(start)
  return (
    <PhotoStrip
      photos={many}
      current={current}
      onCurrentChange={setCurrent}
      src={(id, px) => `/t/${id}?px=${px}`}
      label={(i) => `Photo ${i + 1}`}
    />
  )
}

const strip = (): HTMLElement => document.querySelector('[data-slot="photo-strip"]')!
const thumbs = (): HTMLButtonElement[] => [...strip().querySelectorAll('button')]
const currentName = (): string | null | undefined =>
  strip().querySelector('[aria-current="true"]')?.getAttribute('aria-label')

const press = (key: string): void => {
  act(() => {
    fireEvent.keyDown(document.activeElement!, { key })
  })
}

describe('PhotoStrip', () => {
  test('mounts under 150 of 50,000, each as wide as its ratio', () => {
    render(<Strip />)
    expect(thumbs().length).toBeGreaterThan(0)
    expect(thumbs().length).toBeLessThan(150)
    const [first, second] = strip().querySelectorAll('li')
    expect(first!.style.width).toBe('108px')
    expect(second!.style.width).toBe('48px')
    expect(thumbs()[0]!.querySelector('img')!.getAttribute('src')).toBe('/t/0?px=108')
  })

  test('keeps the current photo in the middle', () => {
    render(<Strip start="25000" />)
    expect(currentName()).toBe('Photo 25001')
    expect(thumbs().length).toBeLessThan(150)
    // 12,500 pairs of 108 + 48 px thumbnails and their gaps, then half of one, less half the view.
    expect(strip().scrollLeft).toBe(12_500 * 164 + 54 - 512)
  })

  test('arrows, Home and End move the current photo and the focus', () => {
    render(<Strip start="10" />)
    thumbs()
      .find((b) => b.tabIndex === 0)!
      .focus()
    press('ArrowRight')
    expect(currentName()).toBe('Photo 12')
    press('ArrowLeft')
    expect(currentName()).toBe('Photo 11')
    press('End')
    expect(currentName()).toBe('Photo 50000')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Photo 50000')
    press('Home')
    expect(currentName()).toBe('Photo 1')
  })

  test('the current photo stays mounted when the strip is scrolled away', () => {
    render(<Strip start="0" />)
    act(() => {
      strip().scrollLeft = 1_000_000
      fireEvent.scroll(strip())
    })
    expect(currentName()).toBe('Photo 1')
    expect(thumbs().length).toBeLessThan(150)
  })

  test('the first arrow takes the first photo when none is current', () => {
    render(<Strip />)
    thumbs()[0]!.focus()
    press('ArrowLeft')
    expect(currentName()).toBe('Photo 1')
  })

  test('a click picks a photo', () => {
    render(<Strip />)
    act(() => {
      fireEvent.click(thumbs()[3]!)
    })
    expect(currentName()).toBe('Photo 4')
  })
})
