import { expect, test } from 'bun:test'

// ci-3609 throwaway: a layout test that fails, which no pull request selection names
test('planted failure for the CI proof of Issue 3609', () => {
  expect('planted').toBe('not planted')
})
