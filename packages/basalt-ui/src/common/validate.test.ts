/** `reportOnce` says a dev diagnostic once per `(component, message)` pair. */
import { expect, spyOn, test } from 'bun:test'
import { reportOnce } from './validate'

test('logs a message once, and again for another component', () => {
  const error = spyOn(console, 'error').mockImplementation(() => {})
  try {
    reportOnce('OnceProbe', 'the same fault')
    reportOnce('OnceProbe', 'the same fault')
    reportOnce('OtherProbe', 'the same fault')
    expect(error.mock.calls).toEqual([['the same fault'], ['the same fault']])
  } finally {
    error.mockRestore()
  }
})
