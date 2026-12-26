/** `toSubmitErrors`: a resolved save is no error; a thrown one becomes field and form errors. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { NetworkError, unwrap } from '../data/unwrap'
import { useAppForm } from '../form'
import { toSubmitErrors } from './submit'

const eden = (status: number, value: unknown) =>
  Object.assign(new Error(JSON.stringify(value)), { status, value })
const errorsOf = (thrown: unknown) => toSubmitErrors(() => Promise.reject(thrown))({ value: 1 })

afterEach(cleanup)

/** What a save throws offline: a bare fetch, `unwrap`, and Eden's 503 that carries the `TypeError`. */
function offlineThrows(): unknown[] {
  const failure = new TypeError('Failed to fetch')
  let unwrapped: unknown
  try {
    unwrap({ data: null, error: { status: 503, value: failure } })
  } catch (thrown) {
    unwrapped = thrown
  }
  return [failure, new NetworkError(failure), unwrapped]
}

function SaveForm({ save }: { save: () => Promise<unknown> }): ReactElement {
  const form = useAppForm({
    defaultValues: { name: 'checkout' },
    validators: { onSubmitAsync: toSubmitErrors(save) },
  })
  return (
    <form.AppForm>
      <form.Form>
        <form.Footer actions={[{ label: 'Save', primary: true }]} />
      </form.Form>
    </form.AppForm>
  )
}

describe('a form over toSubmitErrors', () => {
  test('shows the sentence offline, and Save works again without an edit', async () => {
    for (const thrown of offlineThrows()) {
      let calls = 0
      const view = render(<SaveForm save={() => (calls++, Promise.reject(thrown))} />)
      const save = view.getByRole('button', { name: 'Save' })
      fireEvent.click(save)
      expect(await view.findByText('The request failed. Try again.')).toBeDefined()
      expect(calls).toBe(1)
      await waitFor(() => expect(save.getAttribute('aria-busy')).not.toBe('true'))
      fireEvent.click(save)
      await waitFor(() => expect(calls).toBe(2))
      cleanup()
    }
  })
})

describe('toSubmitErrors', () => {
  test('a resolved save returns undefined and receives the value', async () => {
    let seen: unknown
    const validate = toSubmitErrors<{ a: number }>(async (v) => void (seen = v))
    expect(await validate({ value: { a: 1 } })).toBeUndefined()
    expect(seen).toEqual({ a: 1 })
  })

  test('a thrown ApiError-shaped value becomes field and form errors', async () => {
    const validate = toSubmitErrors(() =>
      unwrap(
        Promise.resolve({
          data: null,
          error: {
            message: 'Could not save',
            fieldErrors: { title: ['Too short', 'x'], n: 'Bad' },
          },
        }),
      ),
    )
    expect(await validate({ value: {} })).toEqual({
      form: 'Could not save',
      fields: { title: 'Too short', n: 'Bad' },
    })
  })

  test('an Eden { status, value } wrapper is read through its value', async () => {
    const validate = toSubmitErrors(() =>
      Promise.reject({ status: 422, value: { fieldErrors: { email: 'Taken' } } }),
    )
    expect(await validate({ value: {} })).toEqual({ fields: { email: 'Taken' } })
  })

  test("an Eden error gives its body's field errors and detail, never the JSON", async () => {
    const body = { fieldErrors: { email: 'Taken' }, detail: 'Could not save' }
    const expected = { form: 'Could not save', fields: { email: 'Taken' } }
    expect(await errorsOf(eden(422, body))).toEqual(expected)
    expect(
      await toSubmitErrors(() => unwrap({ data: null, error: eden(422, body) }))({ value: 1 }),
    ).toEqual(expected)
  })

  test('the body sentence is detail, else message, else error, else the string body', async () => {
    expect(await errorsOf(eden(409, { detail: 'd', message: 'm', error: 'e' }))).toEqual({
      form: 'd',
    })
    expect(await errorsOf(eden(409, { message: 'm', error: 'e' }))).toEqual({ form: 'm' })
    for (const message of [['short'], [{ message: 'short' }]]) {
      expect(await errorsOf({ message })).toEqual({ form: 'short' })
    }
    expect(await errorsOf(eden(409, { error: 'taken' }))).toEqual({ form: 'taken' })
    expect(await errorsOf({ status: 409, value: 'Name in use' })).toEqual({ form: 'Name in use' })
  })

  test('a body that says nothing gives the status, never serialized JSON', async () => {
    const expected = { form: 'Request failed with status 500' }
    for (const value of [{}, { code: 7 }, [{ code: 7 }], '{"code":7}']) {
      expect(await errorsOf(eden(500, value))).toEqual(expected)
    }
    expect(await errorsOf(new Error('{"code":7}'))).toEqual({
      form: 'The request failed. Try again.',
    })
  })

  test('serialized JSON never reaches a field', async () => {
    const fieldErrors = { email: '{"code":7}', name: ['{"code":7}', 'Taken'] }
    expect(await errorsOf(eden(422, { fieldErrors }))).toEqual({ fields: { name: 'Taken' } })
  })

  test('a mounted field keeps its error, and the form keeps the sentence', async () => {
    const formApi = { fieldInfo: { title: { instance: {} } } }
    const thrown = { detail: 'Could not save', fieldErrors: { title: 'Too short' } }
    const validate = toSubmitErrors(() => Promise.reject(thrown))
    expect(await validate({ value: {}, formApi } as Parameters<typeof validate>[0])).toEqual({
      form: 'Could not save',
      fields: { title: 'Too short' },
    })
  })

  test('a field that is not mounted keeps its error, and its message is the form message', async () => {
    const formApi = { fieldInfo: { step2: { instance: null } } }
    const thrown = { detail: 'Could not save', fieldErrors: { step2: 'Pick a plan' } }
    const validate = toSubmitErrors(() => Promise.reject(thrown))
    expect(await validate({ value: {}, formApi } as Parameters<typeof validate>[0])).toEqual({
      form: 'Pick a plan',
      fields: { step2: 'Pick a plan' },
    })
  })

  test('a name no field ever had is the form message and is left out of fields', async () => {
    const formApi = { fieldInfo: {} }
    const thrown = { detail: 'Refused', fieldErrors: { nope: 'Name taken' } }
    const validate = toSubmitErrors(() => Promise.reject(thrown))
    expect(await validate({ value: {}, formApi } as Parameters<typeof validate>[0])).toEqual({
      form: 'Name taken',
    })
  })

  test('only the first unplaced message is the form message', async () => {
    const formApi = { fieldInfo: {} }
    const thrown = { detail: 'Refused', fieldErrors: { a: 'First', b: 'Second' } }
    const validate = toSubmitErrors(() => Promise.reject(thrown))
    expect(await validate({ value: {}, formApi } as Parameters<typeof validate>[0])).toEqual({
      form: 'First',
    })
  })

  test('without formApi an unknown field name stays in fields, as before', async () => {
    const thrown = { detail: 'Refused', fieldErrors: { nope: 'Name taken' } }
    const validate = toSubmitErrors(() => Promise.reject(thrown))
    expect(await validate({ value: {} })).toEqual({
      form: 'Refused',
      fields: { nope: 'Name taken' },
    })
  })

  test('an Error becomes the form message', async () => {
    expect(await errorsOf(new Error('Boom'))).toEqual({ form: 'Boom' })
  })

  test('a failed fetch is the form sentence, never the browser message', async () => {
    for (const thrown of offlineThrows()) {
      expect(await errorsOf(thrown)).toEqual({ form: 'The request failed. Try again.' })
    }
  })

  test('an unreadable throw falls back to a generic message', async () => {
    expect(await toSubmitErrors(() => Promise.reject(42))({ value: 1 })).toEqual({
      form: 'The request failed. Try again.',
    })
  })
})
