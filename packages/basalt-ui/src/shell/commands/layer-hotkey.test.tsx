/**
 * `restUnderLayers`: an app's own `useHotkey` key rests under an open layer it is not bound inside,
 * and on a held key's repeat. Without it the key fires as the engine fires it.
 */
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { useRef } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { settle } from '../../../tests/support/settle'
import { Dialog, DialogContent } from '../../ui/dialog'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '../../ui/menu'
import { Select } from '../../ui/select'
import { useHotkey } from '../index'

afterEach(cleanup)

/**
 * A press on the body, so a popup that stops its own keys (a menu) does not hide whether the layer
 * rests the key; focus stays where the layer put it.
 */
function press(key: string, repeat = false, node: Element = document.body): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true })
  act(() => {
    node.dispatchEvent(event)
  })
  act(() => {
    node.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }))
  })
  return event
}

function PageKey({ onKey, rest }: { onKey: () => void; rest: boolean }): null {
  // The engine keeps a letter from a focused control: `ignoreInputs: false` leaves the resting to the layer.
  useHotkey('E', onKey, { ignoreInputs: false, restUnderLayers: rest })
  return null
}

const options = [{ value: 'a', label: 'Alpha' }]

const layers: Record<string, ReactNode> = {
  dialog: (
    <Dialog open>
      <DialogContent title="Picture">
        <button type="button">inside</button>
      </DialogContent>
    </Dialog>
  ),
  menu: (
    <Menu open>
      <MenuTrigger>more</MenuTrigger>
      <MenuContent>
        <MenuItem>one</MenuItem>
      </MenuContent>
    </Menu>
  ),
  listbox: <Select aria-label="Stage" defaultOpen options={options} />,
  'searchable list': <Select aria-label="Stage" defaultOpen searchable options={options} />,
}

/** The layer mounted and open, its own focus move done. */
const opened = (): Promise<void> =>
  settle({ until: () => expect(document.querySelector('[data-open]')).not.toBeNull() })

describe('useHotkey under an open layer', () => {
  test('without the option a plain Dialog leaves a letter to run', async () => {
    const onKey = mock(() => {})
    function Plain(): null {
      useHotkey('E', onKey)
      return null
    }
    render(
      <>
        <Plain />
        {layers['dialog']}
      </>,
    )
    await opened()
    press('e', false, document.activeElement as Element)
    expect(onKey).toHaveBeenCalledTimes(1)
  })

  for (const [name, layer] of Object.entries(layers)) {
    test(`without the option a key runs under an open ${name}, on a repeat too`, async () => {
      const onKey = mock(() => {})
      render(
        <>
          <PageKey onKey={onKey} rest={false} />
          {layer}
        </>,
      )
      await opened()
      press('e')
      press('e', true)
      expect(onKey).toHaveBeenCalledTimes(2)
    })

    test(`with restUnderLayers a key rests under an open ${name}`, async () => {
      const onKey = mock(() => {})
      render(
        <>
          <PageKey onKey={onKey} rest />
          {layer}
        </>,
      )
      await opened()
      press('e')
      press('e', true)
      expect(onKey).toHaveBeenCalledTimes(0)
    })
  }

  test('with restUnderLayers a key runs with nothing open, once for a held key', () => {
    const onKey = mock(() => {})
    render(<PageKey onKey={onKey} rest />)
    expect(press('e').defaultPrevented).toBe(true)
    expect(press('e', true).defaultPrevented).toBe(false)
    expect(onKey).toHaveBeenCalledTimes(1)
  })

  test('with restUnderLayers a key runs when its target is inside the open layer', async () => {
    const onKey = mock(() => {})
    function Inside(): ReactElement {
      const home = useRef<HTMLSpanElement>(null)
      useHotkey('E', onKey, { target: home, restUnderLayers: true })
      return (
        <Dialog open>
          <DialogContent title="Picture">
            <span ref={home} tabIndex={-1} data-testid="home">
              home
            </span>
          </DialogContent>
        </Dialog>
      )
    }
    const view = render(<Inside />)
    const home = await view.findByTestId('home')
    await opened()
    act(() => home.focus())
    press('e', false, home)
    expect(onKey).toHaveBeenCalledTimes(1)
  })
})
