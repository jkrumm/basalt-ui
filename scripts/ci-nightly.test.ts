import { describe, expect, it } from 'bun:test'
import { newestState } from './ci-nightly'
import type { Page } from './ci-nightly'

const pages =
  (...all: (Page | null)[]) =>
  (after: string | null): Page | null =>
    all[Number(after ?? 0)] ?? null

describe('newestState', () => {
  it('takes the first commit that has a status, on whichever page', () => {
    expect(newestState(pages({ states: ['FAILURE', 'SUCCESS'], next: '1' }))).toEqual({
      state: 'failure',
    })
    expect(
      newestState(pages({ states: [], next: '1' }, { states: ['SUCCESS'], next: null })),
    ).toEqual({
      state: 'success',
    })
  })

  it('knows no state when no commit has one or a page cannot be read', () => {
    expect(newestState(pages({ states: [], next: null }))).toHaveProperty('unknown')
    expect(newestState(pages({ states: [], next: '1' }, null))).toHaveProperty('unknown')
    expect(newestState(() => ({ states: [], next: '0' }))).toHaveProperty('unknown')
  })
})
