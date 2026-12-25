/** `unwrap` and the `NetworkError` marker the live channel classifies on (live-realtime 4.3). */
import { describe, expect, test } from 'bun:test'
import { NetworkError, unwrap } from './unwrap'

const fetchFailure = () => new TypeError('Failed to fetch')

describe('unwrap — NetworkError', () => {
  test('a promised envelope that rejects with a fetch TypeError throws NetworkError', async () => {
    const failure = fetchFailure()
    const error = await unwrap(Promise.reject(failure)).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(NetworkError)
    expect((error as NetworkError).cause).toBe(failure)
    expect((error as NetworkError).name).toBe('NetworkError')
  })

  test('a TypeError in the envelope error branch is a NetworkError too', () => {
    expect(() => unwrap({ data: null, error: fetchFailure() })).toThrow(NetworkError)
  })

  test('a NetworkError carries no numeric status, so the retry predicate retries it', () => {
    expect('status' in new NetworkError(fetchFailure())).toBe(false)
  })

  test('null data is not a network failure', async () => {
    const error = await unwrap(Promise.resolve({ data: null, error: null })).catch(
      (e: unknown) => e,
    )
    expect(error).not.toBeInstanceOf(NetworkError)
    expect(error).toBeInstanceOf(Error)
  })

  test('an application error with a status passes through untouched', async () => {
    const apiError = { status: 503 }
    const error = await unwrap(Promise.resolve({ data: null, error: apiError })).catch(
      (e: unknown) => e,
    )
    expect(error).toBe(apiError)
  })

  test('other rejections (a ZodError-like) pass through untouched', async () => {
    const shape = new Error('shape')
    await expect(unwrap(Promise.reject(shape))).rejects.toBe(shape)
  })
})

const thrownBy = (error: unknown): unknown => {
  try {
    unwrap({ data: null, error })
  } catch (thrown) {
    return thrown
  }
  return undefined
}

describe('unwrap: an error that carries its body', () => {
  test('the body sentence becomes the message and the status stays', () => {
    const apiError = { status: 422, value: { error: 'taken' } }
    const thrown = thrownBy(apiError)
    expect(thrown).toBe(apiError)
    expect(thrown).toMatchObject({ message: 'taken', status: 422, value: { error: 'taken' } })
  })

  test("an Error's JSON message is rewritten in place", () => {
    const value = { code: 7 }
    const apiError = Object.assign(new Error(JSON.stringify(value)), { status: 500, value })
    expect(thrownBy(apiError)).toBe(apiError)
    expect(apiError.message).toBe('Request failed with status 500')
  })
})

describe('unwrap: an Eden transport that could not reach the server', () => {
  test('a 503 whose value is the fetch failure is a NetworkError', () => {
    const failure = fetchFailure()
    const thrown = thrownBy({ status: 503, value: failure })
    expect(thrown).toBeInstanceOf(NetworkError)
    expect((thrown as NetworkError).cause).toBe(failure)
  })

  test('a 503 with a body of the server stays a refusal', () => {
    const apiError = { status: 503, value: { error: 'maintenance' } }
    expect(thrownBy(apiError)).toBe(apiError)
    expect(apiError).toMatchObject({ status: 503, message: 'maintenance' })
  })
})
