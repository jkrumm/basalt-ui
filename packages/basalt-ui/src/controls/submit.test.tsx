/** `toSubmitErrors`: a resolved save is no error; a thrown one becomes field and form errors. */
import { describe, expect, test } from 'bun:test'
import { NetworkError, unwrap } from '../data/unwrap'
import { toSubmitErrors } from './submit'

const eden = (status: number, value: unknown) =>
  Object.assign(new Error(JSON.stringify(value)), { status, value })
const errorsOf = (thrown: unknown) => toSubmitErrors(() => Promise.reject(thrown))({ value: 1 })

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

  test('an Error and a network failure become the form message', async () => {
    expect(await toSubmitErrors(() => Promise.reject(new Error('Boom')))({ value: 1 })).toEqual({
      form: 'Boom',
    })
    expect(
      await toSubmitErrors(() => Promise.reject(new NetworkError(new TypeError('x'))))({
        value: 1,
      }),
    ).toEqual({ form: 'Network request failed' })
  })

  test('an unreadable throw falls back to a generic message', async () => {
    expect(await toSubmitErrors(() => Promise.reject(42))({ value: 1 })).toEqual({
      form: 'The request failed. Try again.',
    })
  })
})
