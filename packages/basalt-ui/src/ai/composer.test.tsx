/**
 * `Composer`: Enter and Shift+Enter, IME composition, the restore of a failed send, the stop button
 * while streaming, and mentions picked from a grouped async list and returned as data.
 */
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { useState } from 'react'
import type { ListItems } from '../core/list/options'
import { settle } from '../../tests/support/settle'
import { Composer } from './composer'
import type { ComposerAttachment, ComposerMessage, ComposerProps } from './composer'

afterEach(cleanup)

const noop = (): void => {}

function setup(props: Partial<ComposerProps<string>> = {}) {
  const sent: ComposerMessage<string>[] = []
  const view = render(
    <Composer<string>
      aria-label="Message"
      onSend={(m) => {
        sent.push(m)
      }}
      {...props}
    />,
  )
  const box = view.getByRole('textbox', { name: 'Message' }) as HTMLTextAreaElement
  const type = (value: string) => fireEvent.change(box, { target: { value } })
  return { ...view, box, sent, type }
}

describe('Composer — sending', () => {
  test('Enter sends the trimmed text and clears; Shift+Enter does not send', () => {
    const { box, sent, type } = setup()
    type('  hello  ')
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true })
    expect(sent).toHaveLength(0)
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(sent).toEqual([{ text: 'hello', mentions: [], files: [], about: [] }])
    expect(box.value).toBe('')
  })

  test('the Enter that confirms an IME candidate never sends', () => {
    const { box, sent, type } = setup()
    type('かな')
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true })
    fireEvent.keyDown(box, { key: 'Enter', keyCode: 229 })
    expect(sent).toHaveLength(0)
    expect(box.value).toBe('かな')
  })

  test('a rejected send gives the text back', async () => {
    const { box, type } = setup({ onSend: () => Promise.reject(new Error('offline')) })
    type('draft')
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(box.value).toBe('')
    await waitFor(() => expect(box.value).toBe('draft'))
  })

  test('a send that throws gives the text back; a newer edit beats a late restore', async () => {
    let fail: (reason: unknown) => void = noop
    const { box, type, rerender } = setup({
      onSend: () => {
        throw new Error('no')
      },
    })
    type('first')
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(box.value).toBe('first')
    rerender(
      <Composer<string>
        aria-label="Message"
        onSend={() => new Promise((_, reject) => (fail = reject))}
      />,
    )
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(box.value).toBe('')
    type('newer')
    await act(async () => fail(new Error('late')))
    expect(box.value).toBe('newer')
  })

  test('while streaming the send button is stop, and Enter sends nothing', () => {
    let stopped = 0
    const { box, sent, type, getByRole, queryByRole } = setup({
      status: 'streaming',
      onStop: () => (stopped += 1),
    })
    type('next')
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(sent).toHaveLength(0)
    expect(queryByRole('button', { name: 'Send' })).toBeNull()
    fireEvent.click(getByRole('button', { name: 'Stop' }))
    expect(stopped).toBe(1)
  })
})

describe('Composer — files', () => {
  test('the add menu counts and dedupes against the files already attached', async () => {
    const { getByRole, sent, box } = setup({ files: { maxFiles: 2 } })
    fireEvent.click(getByRole('button', { name: 'Add' }))
    const input = await waitFor(() => {
      const found = document.querySelector('input[type="file"]')
      expect(found).not.toBeNull()
      return found as HTMLInputElement
    })
    const file = (name: string) => new File(['x'], name, { type: 'text/plain' })
    fireEvent.change(input, { target: { files: [file('a.txt'), file('b.txt')] } })
    fireEvent.click(getByRole('button', { name: 'Add' }))
    const again = await waitFor(
      () => document.querySelector('input[type="file"]') as HTMLInputElement,
    )
    fireEvent.change(again, { target: { files: [file('c.txt')] } })
    fireEvent.change(box, { target: { value: 'see attached' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(sent[0]?.files.map((f) => f.name)).toEqual(['a.txt', 'b.txt'])
  })
})

const png = (name: string, size = 1): File =>
  new File(['x'.repeat(size)], name, { type: 'image/png', lastModified: size })

/** A paste as the browser gives it: the files and the plain text of one clipboard. */
const paste = (box: Element, files: File[], text = ''): boolean =>
  fireEvent.paste(box, { clipboardData: { files, getData: () => text } })

const chips = (slot: string): string[] =>
  [...document.querySelectorAll(`[data-slot="${slot}"] li`)].map((li) => li.textContent ?? '')

describe('Composer — the draft goes out', () => {
  const given = (out: string[], last: string) =>
    settle({ until: () => expect(out.at(-1)).toBe(last) })

  test('every change goes out at once, so a box that remounts reads the latest', () => {
    const out: string[] = []
    const { type, unmount } = setup({ onDraftChange: (text) => out.push(text) })
    type('a')
    type('ab')
    expect(out).toEqual(['a', 'ab'])
    unmount()
    expect(out).toEqual(['a', 'ab'])
  })

  test('nothing for an untouched start value', () => {
    const out: string[] = []
    setup({ defaultValue: 'kept', onDraftChange: (text) => out.push(text) }).unmount()
    expect(out).toEqual([])
  })

  test('out and in again over a remount', () => {
    let kept = ''
    const keep = (text: string) => void (kept = text)
    const first = setup({ onDraftChange: keep })
    first.type('half a tho')
    first.unmount()
    expect(setup({ defaultValue: kept }).box.value).toBe('half a tho')
  })

  test('a dead key gives the composed letter', () => {
    const out: string[] = []
    const { box, sent, type, unmount } = setup({ onDraftChange: (text) => out.push(text) })
    fireEvent.compositionStart(box)
    type('^')
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true })
    type('ê')
    fireEvent.compositionEnd(box)
    unmount()
    expect(sent).toHaveLength(0)
    expect(out.at(-1)).toBe('ê')
  })

  test('a send that unmounts the box gives an empty draft', () => {
    const out: string[] = []
    let close = noop
    const view = setup({ onDraftChange: (text) => out.push(text), onSend: () => close() })
    close = view.unmount
    view.type('gone')
    fireEvent.keyDown(view.box, { key: 'Enter' })
    expect(out.at(-1)).toBe('')
  })

  test('a failed send gives the text out again', async () => {
    const out: string[] = []
    const { box, type } = setup({
      onDraftChange: (text) => out.push(text),
      onSend: () => {
        throw new Error('no')
      },
    })
    type('again')
    fireEvent.keyDown(box, { key: 'Enter' })
    await given(out, 'again')
  })
})

describe('Composer — paste and drop', () => {
  test('a pasted picture is attached and sent', () => {
    const { box, sent } = setup({ files: {} })
    expect(paste(box, [png('shot.png')])).toBe(false)
    expect(chips('composer-files')).toEqual(['shot.png'])
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(sent[0]?.files.map((f) => f.name)).toEqual(['shot.png'])
  })

  test('a clipboard with text and picture pastes the text alone', () => {
    const { box } = setup({ files: {} })
    expect(paste(box, [png('cell.png')], 'A1')).toBe(true)
    expect(chips('composer-files')).toEqual([])
  })

  test('without files a paste stays the browser’s', () => {
    const { box } = setup()
    expect(paste(box, [png('shot.png')])).toBe(true)
  })

  test('a dropped picture is attached; a file over the limit is refused with the reason', () => {
    const { box, getByRole } = setup({ files: { maxSize: 4 } })
    const dataTransfer = { types: ['Files'], files: [png('ok.png', 2), png('big.png', 9)] }
    expect(fireEvent.dragOver(box, { dataTransfer })).toBe(false)
    expect(fireEvent.drop(box, { dataTransfer })).toBe(false)
    expect(chips('composer-files')).toEqual(['ok.png'])
    expect(getByRole('status').textContent).toBe('big.png is over 4 B.')
    fireEvent.click(getByRole('button', { name: 'Remove ok.png' }))
    expect(getByRole('status').textContent).toBe('')
  })

  test('the count limit holds across pastes, and dragged text is left to the box', () => {
    const { box } = setup({ files: { maxFiles: 1 } })
    paste(box, [png('a.png', 1)])
    paste(box, [png('b.png', 2)])
    expect(chips('composer-files')).toEqual(['a.png'])
    expect(fireEvent.dragOver(box, { dataTransfer: { types: ['text/plain'] } })).toBe(true)
  })
})

describe('Composer — a file list the app keeps', () => {
  const png = (name: string): File => new File(['x'], name, { type: 'image/png' })
  const list: ComposerAttachment[] = [
    { id: 'a', name: 'ready.png' },
    { id: 'b', name: 'going.png', status: 'uploading' },
    { id: 'c', name: 'broke.png', status: 'failed', error: 'Too slow' },
  ]
  const files = (value: readonly ComposerAttachment[], log: string[] = []) => ({
    value,
    maxFiles: 2,
    onFiles: (next: readonly File[]) => log.push(...next.map((f) => `add ${f.name}`)),
    onRemove: (id: string) => log.push(`remove ${id}`),
    onRetry: (id: string) => log.push(`retry ${id}`),
  })

  test('each state shows; retry and remove go to the app', () => {
    const log: string[] = []
    const { getByRole, box } = setup({ files: files(list, log) })
    const shown = chips('composer-files')
    expect(shown).toEqual(['ready.png', 'going.pngUploading…', 'broke.pngFailed'])
    expect(document.querySelector('[data-slot="composer-refused"]')?.textContent).toBe(
      'broke.png: Too slow',
    )
    fireEvent.click(getByRole('button', { name: 'Retry broke.png' }))
    fireEvent.click(getByRole('button', { name: 'Remove going.png' }))
    expect(log).toEqual(['retry c', 'remove b'])
    expect(document.activeElement).toBe(box)
  })

  test('an uploading or failed file holds the send and keeps the draft', () => {
    for (const held of [list[1]!, list[2]!]) {
      const { getByRole, sent, box, type, unmount } = setup({ files: files([held]) })
      type('look')
      fireEvent.keyDown(box, { key: 'Enter' })
      expect(sent).toEqual([])
      expect(box.value).toBe('look')
      expect((getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(true)
      unmount()
    }
  })

  test('ready files alone can be sent; the app keeps its list', () => {
    const log: string[] = []
    const { sent, box } = setup({ files: files([list[0]!], log) })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(sent).toEqual([{ text: '', mentions: [], files: [], about: [] }])
    expect(chips('composer-files')).toEqual(['ready.png'])
    expect(log).toEqual([])
  })

  test('a preview is drawn in its chip, and one that fails falls back and is reported', () => {
    // happy-dom loads nothing and calls every image complete; a real one is pending until it errors.
    const complete = spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(false)
    const log: string[] = []
    setup({
      files: {
        ...files([
          { id: 'p', name: 'shot.png', preview: 'https://example.com/shot.png' },
          list[0]!,
        ]),
        onPreviewError: (id: string) => log.push(`preview ${id}`),
      },
    })
    const pictures = document.querySelectorAll('[data-slot="composer-files"] img')
    expect(pictures.length).toBe(1)
    expect(pictures[0]?.getAttribute('src')).toBe('https://example.com/shot.png')
    fireEvent.error(pictures[0]!)
    expect(log).toEqual(['preview p'])
    expect(document.querySelector('[data-slot="composer-files"] img')).toBeNull()
    expect(chips('composer-files')).toEqual(['shot.png', 'ready.png'])
    complete.mockRestore()
  })

  test('a preview that had already failed when the box mounted is reported too', () => {
    const log: string[] = []
    // happy-dom calls every image complete with no width, as one that failed before hydration is.
    setup({
      files: {
        ...files([{ id: 'p', name: 'shot.png', preview: 'https://example.com/gone.png' }]),
        onPreviewError: (id: string) => log.push(`preview ${id}`),
      },
    })
    expect(log).toContain('preview p')
  })

  test('paste and drop reach onFiles, counted against the app’s list', () => {
    const log: string[] = []
    const { box } = setup({ files: files([list[0]!], log) })
    paste(box, [png('one.png'), png('two.png')])
    expect(log).toEqual(['add one.png'])
    expect(document.querySelector('[data-slot="composer-refused"]')?.textContent).toContain('2')
  })
})

describe('Composer — about', () => {
  function About({ onSend }: { onSend: ComposerProps['onSend'] }) {
    const [ids, setIds] = useState(['fig-1', 'fig-2'])
    const about = ids.map((id) => ({
      id,
      label: `Figure ${id}`,
      onRemove: () => setIds((now) => now.filter((other) => other !== id)),
    }))
    return <Composer aria-label="Message" about={about} onSend={onSend} />
  }

  test('the chips come back in onSend; an empty text does not send them alone', () => {
    const sent: ComposerMessage[] = []
    const view = render(<About onSend={(m) => void sent.push(m)} />)
    const box = view.getByRole('textbox')
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(sent).toHaveLength(0)
    fireEvent.change(box, { target: { value: 'why?' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(sent[0]?.about).toEqual([
      { id: 'fig-1', label: 'Figure fig-1' },
      { id: 'fig-2', label: 'Figure fig-2' },
    ])
  })

  test('Backspace in an empty box takes the last chip, a held one and one in text do not', () => {
    const view = render(<About onSend={noop} />)
    const box = view.getByRole('textbox')
    fireEvent.change(box, { target: { value: 'x' } })
    fireEvent.keyDown(box, { key: 'Backspace' })
    fireEvent.change(box, { target: { value: '' } })
    fireEvent.keyDown(box, { key: 'Backspace', repeat: true })
    expect(chips('composer-about')).toHaveLength(2)
    fireEvent.keyDown(box, { key: 'Backspace' })
    expect(chips('composer-about')).toEqual(['Figure fig-1'])
  })

  test('the chip’s button removes it and gives the box the focus', () => {
    const view = render(<About onSend={noop} />)
    fireEvent.click(view.getByRole('button', { name: 'Remove Figure fig-1' }))
    expect(chips('composer-about')).toEqual(['Figure fig-2'])
    expect(document.activeElement).toBe(view.getByRole('textbox'))
  })
})

describe('Composer — mentions', () => {
  const people: ListItems<string> = [
    {
      label: 'Suppliers',
      options: [
        { value: 's-1', label: 'Acme Bearings' },
        { value: 's-2', label: 'Nordseal' },
      ],
    },
    {
      label: 'Parts',
      options: [
        { value: 'p-7', label: 'Acme rotor seal' },
        { value: 'p-9', label: 'Hex bolt' },
      ],
    },
  ]
  const queries: string[] = []
  const loader = async (query: string): Promise<ListItems<string>> => {
    queries.push(query)
    const q = query.toLowerCase()
    return people
      .map((group) =>
        'options' in group
          ? {
              ...group,
              options: group.options.filter((o) => String(o.label).toLowerCase().includes(q)),
            }
          : group,
      )
      .filter((group) => !('options' in group) || group.options.length > 0)
  }

  test('@ opens a grouped async list filtered by the text after it', async () => {
    const { type } = setup({ mentions: { source: loader } })
    type('ask @acm')
    const list = await waitFor(() => {
      const found = document.querySelector('[role="listbox"]')
      expect(found?.querySelectorAll('[role="option"]')).toHaveLength(2)
      return found as HTMLElement
    })
    expect(queries.at(-1)).toBe('acm')
    expect(list.textContent).toContain('Suppliers')
    expect(list.textContent).toContain('Parts')
    expect(list.textContent).not.toContain('Hex bolt')
  })

  test('a pick inserts the label and the send returns the mention as data', async () => {
    const { box, sent, type } = setup({ mentions: { source: loader } })
    type('ask @acm')
    await waitFor(() => expect(document.querySelectorAll('[role="option"]')).toHaveLength(2))
    fireEvent.keyDown(box, { key: 'ArrowDown' })
    expect(box.getAttribute('aria-activedescendant')).toBe(
      document.querySelectorAll('[role="option"]')[1]?.id ?? 'missing',
    )
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(box.value).toBe('ask @Acme rotor seal ')
    expect(sent).toHaveLength(0)
    fireEvent.change(box, { target: { value: 'ask @Acme rotor seal stock?' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(sent).toEqual([
      {
        text: 'ask @Acme rotor seal stock?',
        mentions: [{ value: 'p-7', label: 'Acme rotor seal', start: 4, end: 20 }],
        files: [],
        about: [],
      },
    ])
  })

  test('Escape closes the list and keeps the draft; editing into a token drops it', async () => {
    const { box, sent, type } = setup({ mentions: { source: people } })
    type('@nor')
    await waitFor(() => expect(document.querySelector('[role="listbox"]')).not.toBeNull())
    fireEvent.keyDown(box, { key: 'Escape' })
    expect(box.getAttribute('aria-controls')).toBeNull()
    expect(box.value).toBe('@nor')
    type('')
    type('@')
    await waitFor(() => expect(document.querySelectorAll('[role="option"]')).toHaveLength(4))
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(box.value).toBe('@Acme Bearings ')
    type('@Acme Bxarings ')
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(sent[0]?.mentions).toEqual([])
  })

  test('Enter with no match sends; Tab keeps its default', async () => {
    const { box, sent, type } = setup({ mentions: { source: people } })
    type('ask @zzz')
    await waitFor(() => expect(box.getAttribute('aria-controls')).not.toBeNull())
    expect(fireEvent.keyDown(box, { key: 'Tab' })).toBe(true)
    expect(fireEvent.keyDown(box, { key: 'Enter' })).toBe(false)
    expect(sent.map((m) => m.text)).toEqual(['ask @zzz'])
  })

  test('Enter does nothing while the list still loads', async () => {
    const { box, sent, type } = setup({ mentions: { source: () => new Promise(noop) } })
    type('ask @ac')
    await waitFor(() => expect(box.getAttribute('aria-controls')).not.toBeNull())
    expect(fireEvent.keyDown(box, { key: 'Enter' })).toBe(false)
    expect(sent).toHaveLength(0)
    expect(box.value).toBe('ask @ac')
  })

  test('an @ typed before a mention keeps it', async () => {
    const { box, sent, type } = setup({ mentions: { source: people } })
    type('@')
    await waitFor(() => expect(document.querySelectorAll('[role="option"]')).toHaveLength(4))
    fireEvent.keyDown(box, { key: 'Enter' })
    fireEvent.change(box, {
      target: { value: '@@Acme Bearings ', selectionStart: 1, selectionEnd: 1 },
    })
    fireEvent.keyDown(box, { key: 'Escape' })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(sent[0]?.mentions.map((m) => [m.label, m.start, m.end])).toEqual([
      ['Acme Bearings', 1, 15],
    ])
  })

  test('a send forgets a dismissed list, so the next draft opens it at the same place', async () => {
    const { box, type } = setup({ mentions: { source: people } })
    type('@nor')
    await waitFor(() => expect(box.getAttribute('aria-controls')).not.toBeNull())
    fireEvent.keyDown(box, { key: 'Escape' })
    type('@nor x')
    fireEvent.keyDown(box, { key: 'Enter' })
    type('@')
    await waitFor(() => expect(box.getAttribute('aria-controls')).not.toBeNull())
  })
})
