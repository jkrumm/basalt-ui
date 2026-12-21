/** `FormFooter`: the primary submits and stays enabled while invalid, `aria-busy` tracks `isSubmitting`. */
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { FormLike } from '../core/ports'
import { FormFooter } from './form-footer'
import { settle } from '../../tests/support/settle'

afterEach(cleanup)

function Glyph(props: { className?: string }) {
  return <svg data-testid="glyph" className={props.className} />
}

function fakeForm() {
  let state = {
    values: {},
    isSubmitting: false,
    canSubmit: true,
    errors: [] as unknown[],
    isDirty: false,
  }
  const subs = new Set<() => void>()
  const form: FormLike<unknown> & { patch(p: Partial<typeof state>): void } = {
    get state() {
      return state
    },
    options: {},
    store: {
      subscribe(cb) {
        subs.add(cb)
        return { unsubscribe: () => void subs.delete(cb) }
      },
    },
    reset() {},
    patch(p) {
      state = { ...state, ...p }
      subs.forEach((cb) => cb())
    },
  }
  return form
}

describe('FormFooter', () => {
  test('the primary is the submit button; the others are plain buttons', () => {
    const form = fakeForm()
    let cancelled = 0
    const { getByText } = render(
      <FormFooter
        form={form}
        actions={[
          { label: 'Cancel', onClick: () => void (cancelled += 1) },
          { label: 'Save', primary: true },
        ]}
      />,
    )
    expect(getByText('Save').closest('button')!.getAttribute('type')).toBe('submit')
    fireEvent.click(getByText('Cancel'))
    expect(cancelled).toBe(1)
    expect(getByText('Cancel').closest('button')!.getAttribute('type')).toBe('button')
  })

  test('an action icon draws before its label, on the primary and on the others', () => {
    const form = fakeForm()
    const { getByText } = render(
      <FormFooter
        form={form}
        actions={[
          { label: 'Cancel', icon: Glyph },
          { label: 'Save', icon: Glyph, primary: true },
        ]}
      />,
    )
    for (const label of ['Cancel', 'Save']) {
      const button = getByText(label).closest('button')!
      expect(button.firstElementChild?.tagName.toLowerCase()).toBe('svg')
    }
  })

  test('the primary stays enabled on !canSubmit, so a click shows the errors; aria-busy tracks isSubmitting', () => {
    const form = fakeForm()
    const { container, getByText } = render(
      <FormFooter form={form} actions={[{ label: 'Save', primary: true }]} />,
    )
    const footer = container.querySelector('[data-slot="form-footer"]')!
    const save = getByText('Save').closest('button')!
    expect(save.hasAttribute('disabled') || save.hasAttribute('data-disabled')).toBe(false)
    expect(footer.getAttribute('aria-busy')).toBe('false')
    act(() => form.patch({ canSubmit: false }))
    expect(save.hasAttribute('disabled') || save.hasAttribute('data-disabled')).toBe(false)
    act(() => form.patch({ canSubmit: true, isSubmitting: true }))
    expect(footer.getAttribute('aria-busy')).toBe('true')
    act(() => form.patch({ isSubmitting: false }))
    expect(footer.getAttribute('aria-busy')).toBe('false')
  })

  test('sticky: the row is a sticky band and says when the form is dirty', () => {
    const form = fakeForm()
    const { container } = render(
      <FormFooter sticky form={form} actions={[{ label: 'Save', primary: true }]} />,
    )
    const footer = container.querySelector('[data-slot="form-footer"]')!
    expect(footer.hasAttribute('data-sticky')).toBe(true)
    expect(footer.className).toContain('sticky')
    const status = container.querySelector('[data-slot="form-footer-status"]')!
    expect(status.textContent).toBe('')
    act(() => form.patch({ isDirty: true }))
    expect(status.textContent).toBe('Unsaved changes')
    expect(footer.hasAttribute('data-dirty')).toBe(true)
  })

  test('not sticky: no status line and no band', () => {
    const form = fakeForm()
    const { container } = render(
      <FormFooter form={form} actions={[{ label: 'Save', primary: true }]} />,
    )
    expect(container.querySelector('[data-slot="form-footer-status"]')).toBeNull()
    expect(container.querySelector('[data-slot="form-footer"]')!.className).not.toContain('sticky')
  })

  test('a rejected submit moves focus to the first invalid control of the form', async () => {
    const form = fakeForm()
    const { getByText, getByLabelText } = render(
      <form
        onSubmit={(event) => {
          event.preventDefault()
        }}
      >
        <input aria-label="Name" />
        <input aria-label="Email" aria-invalid="true" />
        <FormFooter form={form} actions={[{ label: 'Save', primary: true }]} />
      </form>,
    )
    fireEvent.click(getByText('Save'))
    await settle({
      until: () => expect(document.activeElement === getByLabelText('Email')).toBe(true),
    })
  })

  test("an invalid control that is not rendered hands focus to its field's visible control", async () => {
    const form = fakeForm()
    const { getByText, getByRole } = render(
      <form
        onSubmit={(event) => {
          event.preventDefault()
        }}
      >
        <div data-slot="field">
          <input aria-label="File" aria-invalid="true" hidden />
          <button type="button">Choose a file</button>
        </div>
        <input aria-label="Email" aria-invalid="true" />
        <FormFooter form={form} actions={[{ label: 'Save', primary: true }]} />
      </form>,
    )
    // happy-dom lays nothing out, so say which elements have boxes.
    const proto = HTMLElement.prototype as unknown as { getClientRects: () => unknown[] }
    const original = proto.getClientRects
    proto.getClientRects = function (this: HTMLElement) {
      return this.hidden ? [] : [{}]
    }
    fireEvent.click(getByText('Save'))
    try {
      await settle({
        until: () =>
          expect(document.activeElement === getByRole('button', { name: 'Choose a file' })).toBe(
            true,
          ),
      })
    } finally {
      proto.getClientRects = original
    }
  })

  test('a form-level error shows in the live region', () => {
    const form = fakeForm()
    const { container } = render(
      <FormFooter form={form} actions={[{ label: 'Save', primary: true }]} />,
    )
    const region = container.querySelector('[data-slot="form-footer-error"]')!
    expect(region.textContent).toBe('')
    act(() => form.patch({ errors: ['Server down'] }))
    expect(region.textContent).toBe('Server down')
  })

  test('a toSubmitErrors form-level error (`{ form }`) shows in the live region', () => {
    const form = fakeForm()
    const { container } = render(
      <FormFooter form={form} actions={[{ label: 'Save', primary: true }]} />,
    )
    const region = container.querySelector('[data-slot="form-footer-error"]')!
    act(() => form.patch({ errors: [{ form: 'Boom' }] }))
    expect(region.textContent).toBe('Boom')
  })
})
