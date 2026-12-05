/**
 * A key of the app's own inside a `Dialog`: Base UI's popup stops the composite keys (arrows, Home,
 * End, Page Up and Down) in a React handler, and `useHotkey` listens after React's delegated
 * handlers, so a plain element target never sees them. `capture: true` listens on the target before
 * React runs: the one way to bind those keys in a dialog.
 */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { useRef } from 'react'
import type { ReactElement } from 'react'
import { Dialog, DialogContent } from '../../ui/dialog'
import { useHotkey } from './bindings'

afterEach(cleanup)

function Lightbox({ onKey, capture }: { onKey: () => void; capture: boolean }): ReactElement {
  const popup = useRef<HTMLDivElement>(null)
  useHotkey('ArrowRight', onKey, { target: popup, enabled: true, capture })
  return (
    <Dialog open>
      <DialogContent ref={popup} initialFocus={popup} title="Picture">
        body
      </DialogContent>
    </Dialog>
  )
}

async function pressInDialog(key: string): Promise<void> {
  const popup = await waitFor(() => screen.getByRole('dialog'))
  act(() => {
    popup.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })
}

describe('useHotkey inside a Dialog', () => {
  test('capture: true on the popup target receives an arrow key', async () => {
    const onKey = mock(() => {})
    render(<Lightbox onKey={onKey} capture />)
    await pressInDialog('ArrowRight')
    expect(onKey).toHaveBeenCalledTimes(1)
  })

  test('without capture the popup swallows the arrow key before the engine sees it', async () => {
    const onKey = mock(() => {})
    render(<Lightbox onKey={onKey} capture={false} />)
    await pressInDialog('ArrowRight')
    expect(onKey).toHaveBeenCalledTimes(0)
  })
})
