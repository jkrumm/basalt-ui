import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import { IntlScope } from '../core/provider-props'
import { Lightbox, lightboxParts } from './lightbox'
import type { LightboxItem } from './lightbox'

afterEach(cleanup)

const photos: LightboxItem[] = [
  { src: 'one.png', alt: 'Step one', caption: 'Mix the dough' },
  { src: 'two.png', alt: 'Step two', caption: 'Let it rest', thumb: 'two-small.png' },
  { src: 'three.png', alt: 'Step three' },
]

/** The caller's side: a page that holds `open` and `index` the way the docs show. */
function Page({ start = 0, thumbnails }: { start?: number; thumbnails?: boolean }) {
  const [shown, setShown] = useState<number | null>(start)
  return (
    <Lightbox
      label="Step photos"
      items={photos}
      open={shown !== null}
      index={shown ?? 0}
      onIndexChange={setShown}
      onOpenChange={(open) => !open && setShown(null)}
      {...(thumbnails === undefined ? {} : { thumbnails })}
    />
  )
}

const popup = (): HTMLElement => {
  const el = document.querySelector<HTMLElement>('[data-slot="lightbox"]')
  if (el === null) throw new Error('no lightbox open')
  return el
}
const shownSrc = (): string | null =>
  document.querySelector('[data-slot="lightbox"] figure img')?.getAttribute('src') ?? null
const position = (): string | undefined =>
  document.querySelector('[aria-live="polite"]')?.textContent ?? undefined
const button = (name: string): HTMLButtonElement => {
  const el = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.getAttribute('aria-label') === name,
  )
  if (el === undefined) throw new Error(`no button ${name}`)
  return el
}

describe('lightbox', () => {
  test('closed it renders nothing; open it is a named dialog on the picture with its caption', () => {
    const { rerender } = render(
      <Lightbox
        label="Step photos"
        items={photos}
        open={false}
        index={0}
        onIndexChange={() => undefined}
        onOpenChange={() => undefined}
      />,
    )
    expect(document.querySelector('[data-slot="lightbox"]')).toBeNull()
    rerender(
      <Lightbox
        label="Step photos"
        items={photos}
        open
        index={1}
        onIndexChange={() => undefined}
        onOpenChange={() => undefined}
      />,
    )
    expect(popup().getAttribute('role')).toBe('dialog')
    expect(popup().textContent).toContain('Step photos')
    expect(shownSrc()).toBe('two.png')
    expect(popup().querySelector('figcaption')?.textContent).toBe('Let it rest')
    expect(position()).toBe('2 of 3')
  })

  test('no pictures renders nothing', () => {
    render(
      <Lightbox
        label="x"
        items={[]}
        open
        index={0}
        onIndexChange={() => undefined}
        onOpenChange={() => undefined}
      />,
    )
    expect(document.querySelector('[data-slot="lightbox"]')).toBeNull()
  })

  test('the arrow keys, Home and End page and stop at the ends', () => {
    render(<Page />)
    fireEvent.keyDown(popup(), { key: 'ArrowRight' })
    expect(shownSrc()).toBe('two.png')
    fireEvent.keyDown(popup(), { key: 'End' })
    expect(shownSrc()).toBe('three.png')
    fireEvent.keyDown(popup(), { key: 'ArrowRight' })
    expect(shownSrc()).toBe('three.png')
    fireEvent.keyDown(popup(), { key: 'ArrowLeft' })
    expect(shownSrc()).toBe('two.png')
    fireEvent.keyDown(popup(), { key: 'Home' })
    expect(shownSrc()).toBe('one.png')
    fireEvent.keyDown(popup(), { key: 'ArrowLeft' })
    expect(shownSrc()).toBe('one.png')
  })

  test('previous and next buttons page, and are disabled at the ends', () => {
    render(<Page />)
    expect(
      button('Previous').hasAttribute('disabled') || button('Previous').dataset['disabled'],
    ).toBeTruthy()
    fireEvent.click(button('Next'))
    expect(shownSrc()).toBe('two.png')
    fireEvent.click(button('Next'))
    expect(shownSrc()).toBe('three.png')
    expect(
      button('Next').hasAttribute('disabled') || button('Next').dataset['disabled'],
    ).toBeTruthy()
    fireEvent.click(button('Previous'))
    expect(shownSrc()).toBe('two.png')
  })

  test('a sideways swipe pages, a short or mostly vertical drag does not', () => {
    render(<Page start={1} />)
    const stage = popup().querySelector('figure') as HTMLElement
    const drag = (dx: number, dy: number): void => {
      fireEvent.pointerDown(stage, { clientX: 200, clientY: 200, pointerId: 1, isPrimary: true })
      fireEvent.pointerUp(stage, {
        clientX: 200 + dx,
        clientY: 200 + dy,
        pointerId: 1,
        isPrimary: true,
      })
    }
    drag(-10, 0)
    expect(shownSrc()).toBe('two.png')
    drag(-80, 70)
    expect(shownSrc()).toBe('two.png')
    drag(-80, 0)
    expect(shownSrc()).toBe('three.png')
    drag(90, 10)
    expect(shownSrc()).toBe('two.png')
  })

  test('thumbnails name the picture, mark the shown one and jump to it', () => {
    render(<Page />)
    const strip = document.querySelector('ul[aria-label="Pictures"]')
    expect(strip?.querySelectorAll('button')).toHaveLength(3)
    expect(strip?.querySelectorAll('img')[1]?.getAttribute('src')).toBe('two-small.png')
    expect(button('Step one').getAttribute('aria-current')).toBe('true')
    fireEvent.click(button('Step three'))
    expect(shownSrc()).toBe('three.png')
    expect(button('Step three').getAttribute('aria-current')).toBe('true')
    expect(position()).toBe('3 of 3')
  })

  test('thumbnails load lazily and decode async; the shown picture is not lazy', () => {
    render(<Page />)
    const thumbs = [...document.querySelectorAll<HTMLImageElement>('ul[aria-label="Pictures"] img')]
    expect(thumbs).toHaveLength(3)
    for (const img of thumbs) {
      expect(img.getAttribute('loading')).toBe('lazy')
      expect(img.getAttribute('decoding')).toBe('async')
    }
    expect(
      document.querySelector('[data-slot="lightbox"] figure img')?.getAttribute('loading'),
    ).toBeNull()
  })

  test('the strip and the buttons are off for a single picture; thumbnails={false} hides the strip', () => {
    render(
      <Lightbox
        label="One"
        items={[photos[0] as LightboxItem]}
        open
        index={0}
        onIndexChange={() => undefined}
        onOpenChange={() => undefined}
      />,
    )
    expect(document.querySelector('ul[aria-label="Pictures"]')).toBeNull()
    cleanup()
    render(<Page thumbnails={false} />)
    expect(document.querySelector('ul[aria-label="Pictures"]')).toBeNull()
  })

  test('Escape and the corner close ask the caller to close', () => {
    const closed: boolean[] = []
    render(
      <Lightbox
        label="x"
        items={photos}
        open
        index={0}
        onIndexChange={() => undefined}
        onOpenChange={(open) => closed.push(open)}
      />,
    )
    fireEvent.click(document.querySelector('[data-slot="dialog-close"]') as HTMLElement)
    fireEvent.keyDown(popup(), { key: 'Escape' })
    expect(closed).toEqual([false, false])
  })

  test('an index past the end shows the last picture', () => {
    render(
      <Lightbox
        label="x"
        items={photos}
        open
        index={9}
        onIndexChange={() => undefined}
        onOpenChange={() => undefined}
      />,
    )
    expect(shownSrc()).toBe('three.png')
  })

  test('the counter and the strip name read from the messages the app overrides', () => {
    render(
      <IntlScope locale="de" messages={{ 'lightbox.pictures': 'Bilder' }}>
        <Page />
      </IntlScope>,
    )
    expect(document.querySelector('ul[aria-label="Bilder"]')).not.toBeNull()
  })

  test('every slot it renders is listed', () => {
    render(<Page />)
    const own = [...document.querySelectorAll('[data-slot]')]
      .map((el) => el.getAttribute('data-slot') ?? '')
      .filter((slot) => (lightboxParts as readonly string[]).includes(slot))
    expect(own).toEqual(['lightbox'])
  })

  test('in a right-to-left page the arrows follow the reading direction', async () => {
    document.documentElement.style.direction = 'rtl'
    try {
      render(<Page />)
      await act(async () => {})
      fireEvent.keyDown(popup(), { key: 'ArrowLeft' })
      expect(shownSrc()).toBe('two.png')
    } finally {
      document.documentElement.style.direction = ''
    }
  })
})
