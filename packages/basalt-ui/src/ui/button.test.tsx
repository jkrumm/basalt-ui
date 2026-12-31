import { cleanup, fireEvent, render } from '@testing-library/react'
import { Glob } from 'bun'
import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToString } from 'react-dom/server'
import { Button, Pressable, buttonParts, buttonVariants } from './button'

afterEach(cleanup)

const slots = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot') ?? '')

describe('button module', () => {
  test('renders with no provider; every part carries data-slot and buttonParts lists them', () => {
    const { container } = render(
      <>
        <Button>Save</Button>
        <Pressable>Row</Pressable>
      </>,
    )
    expect(
      [...container.querySelectorAll('[data-name]')].map((el) => el.getAttribute('data-name')),
    ).toEqual(Object.keys(buttonParts))
    expect(new Set(slots(container))).toEqual(new Set(Object.values(buttonParts)))
  })

  test('server render keeps the slots', () => {
    const html = renderToString(
      <>
        <Button>Save</Button>
        <Pressable>Row</Pressable>
      </>,
    )
    for (const [part, slot] of Object.entries(buttonParts)) {
      expect(html).toContain(`data-name="${part}"`)
      expect(html).toContain(`data-slot="${slot}"`)
    }
  })

  test('className is merged after the variant classes and cannot replace the slot', () => {
    const { getByRole } = render(
      <Button className="w-full" data-slot="hijacked">
        Save
      </Button>,
    )
    const el = getByRole('button')
    expect(el.className).toContain('w-full')
    expect(el.className).toContain('h-ctl')
    expect(el.getAttribute('data-slot')).toBe('button')
  })

  test('icon sizes carry the name given by type', () => {
    const { getByRole } = render(<Button size="sm" shape="icon" aria-label="Close" />)
    expect(getByRole('button', { name: 'Close' })).toBeTruthy()
  })

  test('a small icon button reserves its coarse hit slop in its own margin box', () => {
    const { getByRole } = render(<Button size="sm" shape="icon" aria-label="Close" />)
    const { className } = getByRole('button', { name: 'Close' })
    expect(className).toContain('pointer-coarse:mx-2.5')
    expect(className).toContain('pointer-coarse:after:-inset-x-2.5')
  })

  test('a remote key is 56 px with the icon over the word and takes the round shape', () => {
    const { getByRole } = render(
      <>
        <Button size="key">Back</Button>
        <Button size="key" shape="round" aria-label="Power" />
        <Button size="pad" shape="icon" aria-label="Up" />
        <Button size="pad" shape="round">
          OK
        </Button>
      </>,
    )
    const key = getByRole('button', { name: 'Back' }).className
    for (const c of ['flex-col', 'h-14', 'w-full']) expect(key).toContain(c)
    const power = getByRole('button', { name: 'Power' }).className
    for (const c of ['rounded-full', 'size-14']) expect(power).toContain(c)
    expect(getByRole('button', { name: 'Up' }).className).toContain('size-16')
    const ok = getByRole('button', { name: 'OK' }).className
    for (const c of ['rounded-full', 'size-20']) expect(ok).toContain(c)
  })

  test('every size and shape pair is sized', () => {
    for (const size of ['md', 'sm', 'key', 'pad'] as const) {
      for (const shape of ['default', 'icon', 'round'] as const) {
        expect([size, shape, buttonVariants({ size, shape })].join(' ')).toMatch(
          /\b(?:size|h)-(?:ctl|6|14|16|20)\b/,
        )
      }
    }
  })

  test('loading disables the action, keeps focus and sets aria-busy', () => {
    let clicks = 0
    const { getByRole } = render(
      <Button loading onClick={() => clicks++}>
        Save
      </Button>,
    )
    const el = getByRole('button')
    expect(el.getAttribute('aria-busy')).toBe('true')
    expect(el.hasAttribute('data-loading')).toBe(true)
    expect(el.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(el)
    expect(clicks).toBe(0)
  })

  test('polymorphism goes through render', () => {
    const { container } = render(
      <Button render={<a href="/home" aria-label="Home" />}>Home</Button>,
    )
    const a = container.querySelector('a')
    expect(a?.getAttribute('data-slot')).toBe('button')
    expect(a?.getAttribute('href')).toBe('/home')
  })

  test('a render anchor with an href keeps the link role, with no warning', () => {
    const errors = spyOn(console, 'error').mockImplementation(() => {})
    try {
      const { getByRole } = render(<Button render={<a href="/home" />}>Home</Button>)
      expect(getByRole('link', { name: 'Home' }).getAttribute('data-slot')).toBe('button')
      expect(errors).not.toHaveBeenCalled()
    } finally {
      errors.mockRestore()
    }
  })

  test('a render label keeps the button role, a non-link element', () => {
    const { getByRole } = render(<Button render={<span />}>Pick</Button>)
    expect(getByRole('button', { name: 'Pick' }).tagName).toBe('SPAN')
  })

  test('a handler that returns a Promise starts no pending state', () => {
    let clicks = 0
    const { getByRole } = render(
      <Button onClick={() => (clicks++, new Promise<void>(() => {}))}>Save</Button>,
    )
    const el = getByRole('button')
    fireEvent.click(el)
    fireEvent.click(el)
    expect(clicks).toBe(2)
    expect(el.hasAttribute('data-pending')).toBe(false)
  })

  test('a handler that throws is reported, not swallowed', () => {
    const reported = spyOn(globalThis, 'reportError').mockImplementation(() => {})
    try {
      const thrown = new Error('save failed')
      const fail = (): void => {
        throw thrown
      }
      const { getByRole } = render(
        <>
          <Button onClick={fail}>Save</Button>
          <Pressable onClick={fail}>Row</Pressable>
        </>,
      )
      fireEvent.click(getByRole('button', { name: 'Save' }))
      fireEvent.click(getByRole('button', { name: 'Row' }))
      expect(reported.mock.calls).toEqual([[thrown], [thrown]])
    } finally {
      reported.mockRestore()
    }
  })

  test('a focusably disabled button holds back the press events a parent trigger passed', () => {
    const seen: string[] = []
    const events = {
      onMouseDown: () => seen.push('mousedown'),
      onPointerDown: () => seen.push('pointerdown'),
      onKeyDown: (event: { key: string }) => seen.push(event.key),
    }
    const { getByRole } = render(
      <>
        <Button loading {...events}>
          Busy
        </Button>
        <Pressable disabled focusableWhenDisabled {...events}>
          Row
        </Pressable>
        <Button {...events}>Live</Button>
      </>,
    )
    for (const name of [/Busy/, /Row/, /Live/]) {
      const el = getByRole('button', { name })
      fireEvent.mouseDown(el)
      fireEvent.pointerDown(el)
      fireEvent.keyDown(el, { key: 'ArrowDown' })
      fireEvent.keyDown(el, { key: 'Tab' })
    }
    expect(seen).toEqual(['Tab', 'Tab', 'mousedown', 'pointerdown', 'ArrowDown', 'Tab'])
  })

  test('the props type refuses nativeButton', () => {
    // @ts-expect-error a link or a label keeps its semantics by itself
    expect(<Button nativeButton={false}>Save</Button>).toBeTruthy()
  })

  test('Pressable has no color of its own', () => {
    const { getByRole } = render(<Pressable size="chip">Tag</Pressable>)
    expect(getByRole('button').className).not.toContain('bg-')
  })
})

/**
 * UI SDK gives a pressable and a copy button the slot `button` too, so a shipped selector on that
 * slot names which parts it means.
 */
test('no shipped stylesheet selects the button slot bare', () => {
  const src = join(import.meta.dir, '..')
  const sheets = [...new Glob('**/*.css').scanSync(src)]
  const reads = sheets.flatMap((sheet) =>
    [...readFileSync(join(src, sheet), 'utf8').matchAll(/\[data-slot=['"]?button['"]?\]/g)].map(
      (found) => ({ sheet, rest: found.input.slice(found.index + found[0].length) }),
    ),
  )
  expect(reads.length).toBeGreaterThan(0)
  expect(
    reads.filter(({ rest }) => !rest.startsWith(":where(:not([data-name]), [data-name='button'])")),
  ).toEqual([])
})

describe('button loading spinner', () => {
  test('loading draws an animated spinner and keeps the label', () => {
    const { getByRole } = render(<Button loading>Save</Button>)
    const el = getByRole('button')
    const svg = el.querySelector('svg')
    expect(svg?.getAttribute('class')).toContain('animate-spin')
    expect(svg?.getAttribute('class')).toContain('motion-reduce:animate-none')
    expect(el.textContent).toBe('Save')
    // The label stays in place, transparent, so the width holds and it still names the button.
    expect(getByRole('button', { name: 'Save' })).toBe(el)
    expect(el.querySelector('span')?.className).toContain('opacity-0')
  })

  test('no spinner when not loading', () => {
    const { getByRole } = render(<Button>Save</Button>)
    expect(getByRole('button').querySelector('svg')).toBeNull()
  })
})

test('the link variant has no box: no control height or padding, brand ink, a 24 px hit floor', () => {
  for (const size of ['md', 'sm'] as const) {
    const classes = buttonVariants({ variant: 'link', size })
    expect(classes).toContain('text-brand')
    expect(classes).toContain('after:min-h-6')
    expect(classes).not.toMatch(/(^|\s)(h-ctl|h-6|px-2|px-3)(\s|$)/)
  }
})

test('the quiet variant draws no frame at rest and one on hover and focus', () => {
  for (const size of ['md', 'sm'] as const) {
    const classes = buttonVariants({ variant: 'quiet', size }).split(' ')
    expect(classes).toContain('hover:inset-ring')
    expect(classes).toContain('focus-visible:inset-ring')
    expect(classes).toContain(size === 'md' ? 'h-ctl' : 'h-6')
    expect(
      classes.filter((c) => /^(border|inset-ring|ring|outline|shadow)(-\d+)?$/.test(c)),
    ).toEqual([])
  }
})

describe('button frame under forced colors', () => {
  test('primary and secondary draw a border in the system color', () => {
    for (const variant of ['primary', 'secondary'] as const) {
      expect(buttonVariants({ variant })).toContain('forced-colors:border-current')
    }
  })
})
