/**
 * The collapsing box (`collapse`), its other pickers, the line over it and the model menu with an
 * effort.
 */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { Combobox } from '../ui/combobox'
import { Composer } from './composer'
import type { ComposerProps } from './composer'

afterEach(cleanup)

const noop = (): void => {}

function setup(props: Partial<ComposerProps> = {}) {
  const view = render(
    <div>
      <button type="button">Elsewhere</button>
      <Composer aria-label="Message" collapse onSend={noop} {...props} />
    </div>,
  )
  const box = view.getByRole('textbox', { name: 'Message' }) as HTMLTextAreaElement
  const folded = (): boolean =>
    view.container.querySelector('[data-slot="composer"]')!.hasAttribute('data-folded')
  const elsewhere = view.getByRole('button', { name: 'Elsewhere' })
  return { ...view, box, folded, elsewhere }
}

const MODEL = {
  'aria-label': 'Model',
  options: [
    { value: 'sonnet', label: 'Sonnet', description: 'Most changes' },
    { value: 'opus', label: 'Opus', description: 'Plans and hard causes' },
  ],
  defaultValue: 'opus',
  proposed: { value: 'opus', label: 'Proposed' },
  note: 'From your next message on',
  effort: {
    label: 'How long it thinks',
    options: [
      { value: 'low', label: 'Low' },
      { value: 'medium', label: 'Medium' },
    ],
    defaultValue: 'medium',
  },
} as const

describe('Composer — collapse', () => {
  test('rests folded, opens on focus and folds on a press elsewhere while empty', () => {
    const { box, folded, elsewhere } = setup()
    expect(folded()).toBe(true)
    fireEvent.focus(box)
    expect(folded()).toBe(false)
    fireEvent.click(elsewhere)
    expect(folded()).toBe(true)
  })

  test('text keeps it open, and nothing is lost', () => {
    const { box, folded, elsewhere } = setup()
    fireEvent.focus(box)
    fireEvent.change(box, { target: { value: 'half a sentence' } })
    fireEvent.click(elsewhere)
    fireEvent.focusIn(elsewhere)
    expect(folded()).toBe(false)
    expect(box.value).toBe('half a sentence')
  })

  test('a focus elsewhere folds it, one a press brings waits for the click', () => {
    const { box, folded, elsewhere } = setup()
    fireEvent.focus(box)
    fireEvent.pointerDown(elsewhere)
    fireEvent.focusIn(elsewhere)
    expect(folded()).toBe(false)
    // By touch the focus a tap brings comes after `pointerup`.
    fireEvent.pointerUp(elsewhere)
    fireEvent.focusIn(elsewhere)
    expect(folded()).toBe(false)
    fireEvent.click(elsewhere)
    expect(folded()).toBe(true)
  })

  test('a key ends a press no click followed', () => {
    const { box, folded, elsewhere } = setup()
    fireEvent.focus(box)
    fireEvent.pointerDown(elsewhere)
    fireEvent.keyDown(elsewhere, { key: 'Tab' })
    fireEvent.focusIn(elsewhere)
    expect(folded()).toBe(true)
  })

  test('a press that gets no click ends at a mouse release or a context menu', () => {
    for (const end of [
      new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }),
      new MouseEvent('contextmenu', { bubbles: true }),
    ]) {
      const { box, folded, elsewhere } = setup()
      fireEvent.focus(box)
      fireEvent.pointerDown(elsewhere)
      fireEvent(elsewhere, end)
      fireEvent.focusIn(elsewhere)
      expect([end.type, folded()]).toEqual([end.type, true])
      cleanup()
    }
  })

  test('a chip or a draft opens it at rest; without collapse it is never folded', () => {
    expect(setup({ defaultValue: 'kept' }).folded()).toBe(false)
    cleanup()
    expect(setup({ about: [{ id: '1', label: 'Revenue', onRemove: noop }] }).folded()).toBe(false)
    cleanup()
    expect(setup({ collapse: false }).folded()).toBe(false)
  })
})

describe('Composer — the foot and the line over it', () => {
  test('a picker names its choice beside the model', () => {
    const { getByRole } = setup({
      pickers: [
        {
          'aria-label': 'Product',
          prefix: 'For',
          options: [{ value: 'argo', label: 'Argo' }],
          defaultValue: 'argo',
        },
      ],
    })
    expect(getByRole('combobox', { name: 'Product' }).textContent).toBe('ForArgo')
  })

  test('an app control takes several at the foot, names them and keeps the box open', async () => {
    let chosen: string[] = ['argo', 'rb']
    const products = [
      { value: 'argo', label: 'Argo' },
      { value: 'rb', label: 'rb' },
      { value: 'blog', label: 'Blog' },
    ]
    const { getByRole, findByRole, box, folded, container } = setup({
      choices: (
        <Combobox
          aria-label="For"
          trigger="button"
          multiple
          options={products}
          defaultValue={chosen}
          onValueChange={(next) => (chosen = next)}
          renderValue={(selected) => selected.map((option) => option.label).join(', ')}
        />
      ),
    })
    const trigger = getByRole('combobox', { name: 'For' })
    expect(trigger.textContent).toBe('Argo, rb')
    // hidden at rest in a narrow box, as `pickers` are
    const slot = container.querySelector('[data-slot="composer-choices"]')!
    expect(slot.parentElement!.className).toContain('hidden @regular:contents')
    fireEvent.focus(box)
    expect(slot.parentElement!.className).toBe('contents')
    fireEvent.click(trigger)
    const list = await findByRole('listbox')
    expect(list.getAttribute('aria-multiselectable')).toBe('true')
    fireEvent.click(getByRole('option', { name: 'Blog' }))
    await waitFor(() => expect(chosen).toEqual(['argo', 'rb', 'blog']))
    expect(folded()).toBe(false)
  })

  test('the waiting line says what it waits for and runs its one act', () => {
    let stopped = 0
    const { getByRole, getByText, box } = setup({
      waiting: {
        label: 'Waits for 2 builds, 14 min',
        action: { label: 'Stop waiting', onSelect: () => stopped++ },
      },
    })
    getByText('Waits for 2 builds, 14 min')
    fireEvent.click(getByRole('button', { name: 'Stop waiting' }))
    expect(stopped).toBe(1)
    expect(box.isConnected).toBe(true)
  })

  test('the model menu lists both choices, marks the proposed one and names them in the trigger', async () => {
    let level = ''
    const { getByRole, findByRole, baseElement } = setup({
      model: {
        ...MODEL,
        effort: { ...MODEL.effort, onValueChange: (next) => (level = next) },
      },
    })
    const trigger = getByRole('button', { name: 'Model: Opus, medium' })
    fireEvent.click(trigger)
    const menu = await findByRole('menu')
    // the mark is on the name's line, so the description keeps the row's width
    expect(menu.textContent).toContain('OpusProposedPlans and hard causes')
    expect(menu.textContent).toContain('How long it thinks')
    expect(menu.textContent).toContain('From your next message on')
    fireEvent.click(getByRole('menuitemradio', { name: 'Low' }))
    await waitFor(() => expect(level).toBe('low'))
    expect(baseElement.textContent).toContain('Opus, low')
  })
})
