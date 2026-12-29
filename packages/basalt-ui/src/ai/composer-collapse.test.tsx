/**
 * The collapsing box (`collapse`), its other pickers, the line over it and the model menu with an
 * effort.
 */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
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
    fireEvent.pointerUp(elsewhere)
    fireEvent.focusIn(elsewhere)
    expect(folded()).toBe(true)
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
    expect(menu.textContent).toContain('Plans and hard causesProposed')
    expect(menu.textContent).toContain('How long it thinks')
    expect(menu.textContent).toContain('From your next message on')
    fireEvent.click(getByRole('menuitemradio', { name: 'Low' }))
    await waitFor(() => expect(level).toBe('low'))
    expect(baseElement.textContent).toContain('Opus, low')
  })
})
