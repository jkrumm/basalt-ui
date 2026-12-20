/** `ApprovalCard`: the two buttons, the result line that replaces them, and where focus lands. */
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import { ApprovalCard } from './approval-card'
import type { ApprovalCardProps } from './approval-card'

afterEach(cleanup)

const details = [{ label: 'path', value: '/tmp/a', mono: true }]

/** A chat that answers the click the way an app does: by moving the state. */
function Answered() {
  const [state, setState] = useState<ApprovalCardProps['state']>('pending')
  return (
    <ApprovalCard
      name="rm"
      state={state}
      onApprove={() => setState('approved')}
      onDeny={() => setState('denied')}
    />
  )
}

/** The card beside another control. */
const beside = (state: ApprovalCardProps['state']) => (
  <>
    <input aria-label="Message" />
    <ApprovalCard name="rm" state={state} />
  </>
)

describe('ApprovalCard', () => {
  test('pending shows the call and two buttons, each calling its callback once', () => {
    const calls: string[] = []
    const ui = render(
      <ApprovalCard
        name="rm"
        state="pending"
        details={details}
        onApprove={() => calls.push('approve')}
        onDeny={() => calls.push('deny')}
      />,
    )
    expect(ui.getByText('/tmp/a')).toBeTruthy()
    expect(ui.getByText('Awaiting approval')).toBeTruthy()
    expect(ui.getAllByRole('button')).toHaveLength(2)
    expect(ui.getByRole('status').textContent).toBe('')
    expect(calls).toEqual([])
    fireEvent.click(ui.getByRole('button', { name: 'Approve' }))
    expect(calls).toEqual(['approve'])
    fireEvent.click(ui.getByRole('button', { name: 'Deny' }))
    expect(calls).toEqual(['approve', 'deny'])
  })

  test.each([
    ['approved', 'Approved'],
    ['denied', 'Denied'],
  ] as const)('%s renders no button and one result line', (state, line) => {
    const ui = render(<ApprovalCard name="rm" state={state} details={details} />)
    expect(ui.queryByRole('button')).toBeNull()
    expect(ui.getAllByRole('status')).toHaveLength(1)
    expect(ui.getByRole('status').textContent).toBe(line)
    // Seen already answered, the card moves focus nowhere.
    expect(document.activeElement).toBe(document.body)
  })

  test.each(['Approve', 'Deny'])('after %s the result line holds focus', (button) => {
    const ui = render(<Answered />)
    fireEvent.click(ui.getByRole('button', { name: button }))
    expect(document.activeElement).toBe(ui.getByRole('status'))
  })

  test('a late answer leaves focus on the control the person moved to', () => {
    const ui = render(beside('pending'))
    fireEvent.click(ui.getByRole('button', { name: 'Approve' }))
    ui.getByRole('textbox').focus()
    ui.rerender(beside('approved'))
    expect(document.activeElement).toBe(ui.getByRole('textbox'))
  })

  test('a denied card prints its reason as text', () => {
    const reason = '<img src=x onerror=alert(1)> not in /tmp'
    const ui = render(<ApprovalCard name="rm" state="denied" reason={reason} />)
    expect(ui.getByText(reason)).toBeTruthy()
    expect(ui.container.querySelector('img')).toBeNull()
    cleanup()
    const approved = render(<ApprovalCard name="rm" state="approved" reason={reason} />)
    expect(approved.queryByText(reason)).toBeNull()
  })

  test('a state outside the union renders the call with no answer and no button', () => {
    const ui = render(<ApprovalCard name="rm" state={'later' as never} details={details} />)
    expect(ui.getByText('rm')).toBeTruthy()
    expect(ui.queryByRole('button')).toBeNull()
    expect(ui.getByRole('status').textContent).toBe('')
  })
})
