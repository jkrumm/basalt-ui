import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test, beforeAll, beforeEach, jest } from 'bun:test'
import { settle } from '../../tests/support/settle'
import { Button } from './button'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { RichTooltip, preloadRichTooltip } from './tooltip'

afterEach(() => {
  cleanup()
  jest.useRealTimers()
})

const tip = (): Element | null => document.querySelector('[data-slot="tooltip"]')
/** Moves the faked clock past a `delay={0}` open: only for the cases behind the preload. */
const pass = (): void => act(() => void jest.advanceTimersByTime(20))
/** An open tip leaves a frame after its close: Base UI waits for the exit transition. */
const gone = async (): Promise<void> => {
  await act(async () => void jest.advanceTimersByTime(20))
  await act(async () => void jest.advanceTimersByTime(20))
  expect(tip()).toBeNull()
}
function room() {
  const { container } = render(
    <RichTooltip title="Invite" description="Share this room" shortcut="I" delay={0}>
      <Popover>
        <PopoverTrigger render={<Button />}>Share</PopoverTrigger>
        <PopoverContent aria-label="Invite">
          <button type="button">Copy link</button>
        </PopoverContent>
      </Popover>
    </RichTooltip>,
  )
  return { container, trigger: container.querySelector('button') as HTMLButtonElement }
}

/** Focus as a keyboard reader brings it: Tab pressed elsewhere, then a visible focus. */
function tabTo(el: HTMLElement): void {
  Object.defineProperty(el, 'matches', {
    configurable: true,
    value: (selector: string) => selector === ':focus-visible',
  })
  fireEvent.keyDown(document.body, { key: 'Tab' })
  act(() => el.focus())
}

function hover(el: Element): void {
  fireEvent.pointerOver(el, { pointerType: 'mouse' })
  pass()
}

function facts(description?: string, withBody = true) {
  const { container } = render(
    <RichTooltip
      title="Code 4711"
      {...(description !== undefined && { description })}
      {...(withBody && { body: <span>Owner: Ada</span> })}
      delay={0}
    >
      <button type="button">4711</button>
    </RichTooltip>,
  )
  return container.querySelector('button') as HTMLElement
}

const slots = (): string[] =>
  [...document.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot') ?? '')

describe('RichTooltip', () => {
  test('closed, the child keeps its one button and no popup renders', () => {
    const { container } = room()
    expect(container.querySelectorAll('button')).toHaveLength(1)
    expect(tip()).toBeNull()
  })

  // Keep first among the hovering cases: the chunk is shared, so only the first one sees it arrive.
  test('the first hover brings the popup without remounting the control', async () => {
    const { trigger } = room()
    const wrapper = trigger.closest('[data-slot="rich-tooltip"]')
    fireEvent.pointerOver(trigger, { pointerType: 'mouse' })
    await settle({ until: () => expect(tip()).not.toBeNull() })
    expect(document.querySelector('[data-slot="rich-tooltip"]')).toBe(wrapper)
    expect(document.querySelector('[data-slot="rich-tooltip"] button')).toBe(trigger)
  })

  // Runs after the first-hover test on purpose: that one must see the chunk arrive. So this proves
  // the popup mounts on a hover after the preload resolves, not that the preload itself is what loaded it.
  test('preloadRichTooltip resolves, and a hover after it shows the popup', async () => {
    await preloadRichTooltip()
    const { trigger } = room()
    jest.useFakeTimers()
    hover(trigger)
    expect(tip()).not.toBeNull()
  })

  describe('with the popup chunk loaded', () => {
    beforeAll(() => preloadRichTooltip())
    beforeEach(() => void jest.useFakeTimers())

    test('hover shows title, line and key; leaving closes it', async () => {
      const { container, trigger } = room()
      hover(trigger)
      expect(tip()?.textContent).toBe('InviteIShare this room')
      expect(tip()?.closest('[role="region"]')?.getAttribute('aria-label')).toBe('Tooltip')
      expect(tip()?.querySelectorAll('kbd')).toHaveLength(1)
      expect(container.querySelectorAll('button')).toHaveLength(1)
      fireEvent.pointerOut(trigger, { pointerType: 'mouse' })
      await gone()
    })

    test('a press closes it, and it stays closed while the panel is open', async () => {
      const { trigger } = room()
      hover(trigger)
      fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
      fireEvent.click(trigger)
      pass()
      expect(document.querySelector('[data-slot="popover-content"]')).not.toBeNull()
      await gone()
      fireEvent.pointerOut(trigger, { pointerType: 'mouse' })
      hover(trigger)
      expect(tip()).toBeNull()
    })

    test('the panel hearing a pointer does not open it', () => {
      const { trigger } = room()
      fireEvent.click(trigger)
      pass()
      hover(document.querySelector('[data-slot="popover-content"] button') as Element)
      expect(tip()).toBeNull()
    })

    test('Tab onto it opens it at once; Escape and blur close it', async () => {
      const { trigger } = room()
      tabTo(trigger)
      pass()
      expect(tip()).not.toBeNull()
      fireEvent.keyDown(trigger, { key: 'Escape' })
      await gone()
      act(() => trigger.blur())
      tabTo(trigger)
      pass()
      expect(tip()).not.toBeNull()
      act(() => trigger.blur())
      await gone()
    })

    test('focus handed back after Escape or Enter stays quiet', async () => {
      const { trigger } = room()
      tabTo(trigger)
      act(() => trigger.blur())
      for (const key of ['Escape', 'Enter']) {
        fireEvent.keyDown(document.body, { key })
        act(() => trigger.focus())
        await gone()
        act(() => trigger.blur())
      }
    })

    test('a pointer press ends keyboard navigation', async () => {
      const { trigger } = room()
      tabTo(trigger)
      act(() => trigger.blur())
      fireEvent.pointerDown(document.body)
      act(() => trigger.focus())
      await gone()
    })

    test('a press does not silence a later Tab onto it', () => {
      const { trigger } = room()
      fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
      tabTo(trigger)
      pass()
      expect(tip()).not.toBeNull()
    })

    test('a panel opening under a resting pointer closes it', async () => {
      const { trigger } = room()
      hover(trigger)
      act(() => trigger.setAttribute('aria-expanded', 'true'))
      await gone()
    })

    test('a touch shows nothing', async () => {
      const { trigger } = room()
      fireEvent.pointerOver(trigger, { pointerType: 'touch' })
      await gone()
    })

    test('no body in the DOM before a hover', () => {
      facts('120 records affected')
      expect(document.body.textContent).not.toContain('Owner: Ada')
      expect(tip()).toBeNull()
    })

    test('body shows under the title on hover', () => {
      const trigger = facts('120 records affected')
      hover(trigger)
      const text = tip()?.textContent ?? ''
      const [title, description, body] = ['Code 4711', '120 records affected', 'Owner: Ada'].map(
        (s) => text.indexOf(s),
      )
      expect(title).toBeGreaterThanOrEqual(0)
      expect(description).toBeGreaterThan(title as number)
      expect(body).toBeGreaterThan(description as number)
    })

    test('body shows on keyboard focus', () => {
      const trigger = facts('120 records affected')
      tabTo(trigger)
      pass()
      expect(tip()?.textContent).toContain('Owner: Ada')
    })

    test('a body of false or null draws no divider', () => {
      for (const empty of [false, null]) {
        render(
          <RichTooltip title="Code 4711" body={empty} delay={0}>
            <button type="button">4711</button>
          </RichTooltip>,
        )
        const trigger = document.querySelector('button') as HTMLElement
        hover(trigger)
        expect(tip()?.textContent).toBe('Code 4711')
        expect(tip()?.querySelector('.border-t')).toBeNull()
        cleanup()
      }
    })

    test('body alone, no description, still draws', () => {
      const trigger = facts()
      hover(trigger)
      expect(tip()?.textContent).toBe('Code 4711Owner: Ada')
    })

    test('leaving closes it and the body goes', async () => {
      const trigger = facts('120 records affected')
      hover(trigger)
      expect(tip()?.textContent).toContain('Owner: Ada')
      fireEvent.pointerOut(trigger, { pointerType: 'mouse' })
      await gone()
      expect(document.body.textContent).not.toContain('Owner: Ada')
    })

    test('a body does not add a data-slot', () => {
      const plain = facts('120 records affected', false)
      hover(plain)
      expect(tip()?.textContent).not.toContain('Owner')
      const without = [...new Set(slots())].toSorted()
      cleanup()
      const trigger = facts('120 records affected')
      hover(trigger)
      expect([...new Set(slots())].toSorted()).toEqual(without)
    })
  })
})
