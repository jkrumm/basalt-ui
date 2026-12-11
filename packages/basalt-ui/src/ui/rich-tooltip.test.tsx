import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { Button } from './button'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { RichTooltip } from './tooltip'

afterEach(cleanup)

const tip = (): Element | null => document.querySelector('[data-slot="tooltip"]')
const wait = async (): Promise<void> => {
  await act(() => new Promise((done) => setTimeout(done, 20)))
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

async function hover(el: Element): Promise<void> {
  fireEvent.pointerOver(el, { pointerType: 'mouse' })
  await wait()
}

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
    await hover(trigger)
    await wait()
    expect(tip()).not.toBeNull()
    expect(document.querySelector('[data-slot="rich-tooltip"]')).toBe(wrapper)
    expect(document.querySelector('[data-slot="rich-tooltip"] button')).toBe(trigger)
  })

  test('hover shows title, line and key; leaving closes it', async () => {
    const { container, trigger } = room()
    await hover(trigger)
    expect(tip()?.textContent).toBe('InviteIShare this room')
    expect(tip()?.querySelectorAll('kbd')).toHaveLength(1)
    expect(container.querySelectorAll('button')).toHaveLength(1)
    fireEvent.pointerOut(trigger, { pointerType: 'mouse' })
    await wait()
    expect(tip()).toBeNull()
  })

  test('a press closes it, and it stays closed while the panel is open', async () => {
    const { trigger } = room()
    await hover(trigger)
    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    fireEvent.click(trigger)
    await wait()
    expect(document.querySelector('[data-slot="popover-content"]')).not.toBeNull()
    expect(tip()).toBeNull()
    fireEvent.pointerOut(trigger, { pointerType: 'mouse' })
    await hover(trigger)
    expect(tip()).toBeNull()
  })

  test('the panel hearing a pointer does not open it', async () => {
    const { trigger } = room()
    fireEvent.click(trigger)
    await wait()
    await hover(document.querySelector('[data-slot="popover-content"] button') as Element)
    expect(tip()).toBeNull()
  })

  test('Tab onto it opens it at once; Escape and blur close it', async () => {
    const { trigger } = room()
    tabTo(trigger)
    await wait()
    expect(tip()).not.toBeNull()
    fireEvent.keyDown(trigger, { key: 'Escape' })
    await wait()
    expect(tip()).toBeNull()
    act(() => trigger.blur())
    tabTo(trigger)
    await wait()
    expect(tip()).not.toBeNull()
    act(() => trigger.blur())
    await wait()
    expect(tip()).toBeNull()
  })

  test('focus handed back after Escape or Enter stays quiet', async () => {
    const { trigger } = room()
    tabTo(trigger)
    act(() => trigger.blur())
    for (const key of ['Escape', 'Enter']) {
      fireEvent.keyDown(document.body, { key })
      act(() => trigger.focus())
      await wait()
      expect(tip()).toBeNull()
      act(() => trigger.blur())
    }
  })

  test('a pointer press ends keyboard navigation', async () => {
    const { trigger } = room()
    tabTo(trigger)
    act(() => trigger.blur())
    fireEvent.pointerDown(document.body)
    act(() => trigger.focus())
    await wait()
    expect(tip()).toBeNull()
  })

  test('a press does not silence a later Tab onto it', async () => {
    const { trigger } = room()
    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    tabTo(trigger)
    await wait()
    expect(tip()).not.toBeNull()
  })

  test('a panel opening under a resting pointer closes it', async () => {
    const { trigger } = room()
    await hover(trigger)
    act(() => trigger.setAttribute('aria-expanded', 'true'))
    await wait()
    expect(tip()).toBeNull()
  })

  test('a touch shows nothing', async () => {
    const { trigger } = room()
    fireEvent.pointerOver(trigger, { pointerType: 'touch' })
    await wait()
    expect(tip()).toBeNull()
  })
})
