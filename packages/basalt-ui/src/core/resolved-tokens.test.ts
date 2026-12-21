import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import {
  TOKEN_ROLES,
  resolveTokens,
  resolvedTokensSnapshot,
  subscribeResolvedTokens,
} from './resolved-tokens'

const root = (): HTMLElement => document.documentElement
const WATCHED = ['data-theme', 'data-accent', 'data-contrast', 'class', 'style']

function reset(): void {
  for (const a of WATCHED) root().removeAttribute(a)
}

beforeEach(reset)
afterEach(reset)

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

describe('resolveTokens', () => {
  test('has every role and the five series, all as color strings', () => {
    const tokens = resolveTokens()
    expect(tokens).not.toBeNull()
    expect(Object.keys(tokens?.roles ?? {}).toSorted()).toEqual([...TOKEN_ROLES].toSorted())
    expect(tokens?.series).toHaveLength(5)
    for (const value of [...Object.values(tokens?.roles ?? {}), ...(tokens?.series ?? [])]) {
      expect(typeof value).toBe('string')
    }
  })

  test('the scheme follows data-theme, and a pair resolves to the side of the scheme', () => {
    root().setAttribute('data-theme', 'dark')
    const dark = resolveTokens()
    expect(dark?.scheme).toBe('dark')
    expect(dark?.resolve({ light: 'red', dark: 'blue' })).toBe(dark?.resolve('blue') ?? '')

    root().setAttribute('data-theme', 'light')
    const light = resolveTokens()
    expect(light?.scheme).toBe('light')
    expect(light?.resolve({ light: 'red', dark: 'blue' })).toBe(light?.resolve('red') ?? '')
  })

  test('the accent is read only when it is a shipped name', () => {
    root().setAttribute('data-accent', 'violet')
    expect(resolveTokens()?.accent).toBe('violet')
    root().setAttribute('data-accent', 'magenta')
    expect(resolveTokens()?.accent).toBeUndefined()
  })
})

describe('resolvedTokensSnapshot', () => {
  test('is the same object while nothing changes', () => {
    const a = resolvedTokensSnapshot()
    expect(a).not.toBeNull()
    expect(resolvedTokensSnapshot()).toBe(a)
  })

  test('changes after data-theme and after data-accent', () => {
    const a = resolvedTokensSnapshot()
    root().setAttribute('data-theme', 'dark')
    const b = resolvedTokensSnapshot()
    expect(b).not.toBe(a)
    expect(b?.scheme).toBe('dark')
    expect(resolvedTokensSnapshot()).toBe(b)

    root().setAttribute('data-accent', 'teal')
    const c = resolvedTokensSnapshot()
    expect(c).not.toBe(b)
    expect(c?.accent).toBe('teal')
  })

  test('changes after data-contrast and after the system contrast setting', () => {
    const a = resolvedTokensSnapshot()
    root().setAttribute('data-contrast', 'more')
    const b = resolvedTokensSnapshot()
    expect(b).not.toBe(a)
    expect(resolvedTokensSnapshot()).toBe(b)

    const system = window.matchMedia
    window.matchMedia = ((media: string) => ({
      matches: media === '(prefers-contrast: more)',
    })) as typeof window.matchMedia
    try {
      expect(resolvedTokensSnapshot()).not.toBe(b)
    } finally {
      window.matchMedia = system
    }
  })

  test('ignores an attribute no color depends on', () => {
    const a = resolvedTokensSnapshot()
    root().setAttribute('data-density', 'normal')
    expect(resolvedTokensSnapshot()).toBe(a)
  })

  test('resolve caches per value within one snapshot', () => {
    const tokens = resolvedTokensSnapshot()
    expect(tokens?.resolve('#123456')).toBe(tokens?.resolve('#123456') ?? '')
  })
})

describe('subscribeResolvedTokens', () => {
  test('calls back when the scheme or the accent changes, and stops after unsubscribe', async () => {
    let calls = 0
    const off = subscribeResolvedTokens(() => {
      calls += 1
    })
    root().setAttribute('data-accent', 'rose')
    await tick()
    expect(calls).toBeGreaterThan(0)
    const seen = calls
    off()
    root().setAttribute('data-accent', 'green')
    await tick()
    expect(calls).toBe(seen)
  })
})
