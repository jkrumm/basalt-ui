/**
 * The assistant block's approval: an `ApprovalCard` with the call's arguments, answered only by a
 * click, and the answer read back from the part's `approval` record.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { createElement, useState } from 'react'
import { Assistant } from '../../../../packages/basalt-ui/blocks/assistant/Assistant'
import type { Decision, TurnPart } from '../../../../packages/basalt-ui/blocks/assistant/model'

afterEach(cleanup)

const input = { supplier: 'sup-1', lines: [{ sku: 'BRG-1', qty: 4 }] }
const asked: TurnPart = {
  type: 'tool-place_order',
  toolCallId: 'c1',
  state: 'approval-requested',
  input,
  approval: { id: 'a1' },
}

function mount(part: TurnPart, onDecide: (decision: Decision) => void = () => undefined) {
  return render(
    createElement(Assistant, {
      turns: [{ id: 't1', from: 'assistant', parts: [part] }],
      status: 'ready',
      mentions: [],
      models: [],
      selectedModels: [],
      onModelChange: () => undefined,
      feedback: {},
      onFeedback: () => undefined,
      onDecide,
      onSend: () => undefined,
      onStop: () => undefined,
      onNew: () => undefined,
      onRegenerate: () => undefined,
      onAdd: () => undefined,
    }),
  )
}

describe('the assistant model pick', () => {
  test('an own list shows no model chosen until the reader picks one', async () => {
    const picks: string[][] = []
    function Own() {
      const [selected, setSelected] = useState<readonly string[]>([])
      return createElement(Assistant, {
        turns: [],
        status: 'ready',
        mentions: [],
        models: [{ value: 'own-1', label: 'Own One' }],
        selectedModels: selected,
        onModelChange: (models: string[]) => {
          picks.push(models)
          setSelected(models)
        },
        feedback: {},
        onFeedback: () => undefined,
        onDecide: () => undefined,
        onSend: () => undefined,
        onStop: () => undefined,
        onNew: () => undefined,
        onRegenerate: () => undefined,
        onAdd: () => undefined,
      })
    }
    render(createElement(Own))
    const trigger = screen.getByRole('combobox', { name: 'Models' })
    expect(trigger.textContent).toBe('Models')
    expect(picks).toEqual([])
    fireEvent.click(trigger)
    fireEvent.click(await screen.findByRole('option', { name: 'Own One' }))
    expect(picks).toEqual([['own-1']])
    expect(trigger.textContent).toBe('Own One')
  })
})

describe('the assistant approval', () => {
  test('a waiting call shows its arguments and answers with the request id', () => {
    const calls: Decision[] = []
    mount(asked, (decision) => calls.push(decision))
    expect(screen.getByText('sup-1')).toBeTruthy()
    expect(screen.getByText('{"sku":"BRG-1","qty":4}')).toBeTruthy()
    expect(calls).toEqual([])
    fireEvent.click(screen.getByText('Approve'))
    fireEvent.click(screen.getByText('Deny'))
    expect(calls).toEqual([
      { id: 'a1', tool: 'place_order', approved: true },
      { id: 'a1', tool: 'place_order', approved: false },
    ])
  })

  test.each([
    [true, 'Approved'],
    [false, 'Denied'],
  ])('an answer of %p reads %s with no buttons', (approved, line) => {
    mount({ ...asked, state: 'approval-responded', approval: { id: 'a1', approved } })
    expect(screen.getByText(line)).toBeTruthy()
    expect(screen.queryByText('Approve')).toBeNull()
  })
})
