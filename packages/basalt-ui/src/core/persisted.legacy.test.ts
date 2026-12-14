/**
 * `persisted` `legacy` — a value stored under an app's own raw key before the store existed is read
 * while `basalt:<key>` is absent, and never comes back after a reset or a sign-out.
 */
import { beforeEach, describe, expect, test } from 'bun:test'
import { act, renderHook } from '@testing-library/react'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { persisted } from './persisted'
import type { PersistedOptions } from './persisted'

const options = (key: string): PersistedOptions<string[]> => ({
  version: 1,
  initial: [],
  legacy: { key, parse: (raw) => JSON.parse(raw) as string[] },
})

beforeEach(() => {
  localStorage.clear()
})

describe('persisted legacy', () => {
  test('reads the plain value, counts it as set, and writes only basalt:<key>', () => {
    localStorage.setItem('my:key', '["a"]')
    const store = persisted('legacy-read', options('my:key'))
    expect(store.get()).toEqual(['a'])
    expect(store.get()).toBe(store.get())
    expect(store.isSet()).toBe(true)
    expect(localStorage.getItem('basalt:legacy-read')).toBeNull()

    store.set((prev) => [...prev, 'b'])

    expect(localStorage.getItem('basalt:legacy-read')).toBe('{"v":1,"value":["a","b"]}')
    expect(localStorage.getItem('my:key')).toBe('["a"]')
    expect(store.get()).toEqual(['a', 'b'])
  })

  test('the server renders initial', () => {
    localStorage.setItem('my:key', '["a"]')
    const store = persisted('legacy-ssr', options('my:key'))
    function Probe() {
      return createElement('p', null, JSON.stringify(store.useValue()[0]))
    }
    expect(renderToString(createElement(Probe))).toBe('<p>[]</p>')
  })

  test('basalt:<key> wins over the legacy key', () => {
    localStorage.setItem('my:key', '["old"]')
    localStorage.setItem('basalt:legacy-wins', '{"v":1,"value":["new"]}')
    expect(persisted('legacy-wins', options('my:key')).get()).toEqual(['new'])
  })

  test('a throwing parse or a rejected value reads initial and is not set', () => {
    localStorage.setItem('broken', 'not json')
    const broken = persisted('legacy-broken', options('broken'))
    expect(broken.get()).toEqual([])
    expect(broken.isSet()).toBe(false)

    localStorage.setItem('rejected', '["a"]')
    const rejected = persisted('legacy-rejected', {
      ...options('rejected'),
      schema: { '~standard': { validate: () => ({ issues: ['no'] }) } },
    })
    expect(rejected.get()).toEqual([])
    expect(rejected.isSet()).toBe(false)
  })

  test('reset removes both keys, so the old value stays gone', () => {
    localStorage.setItem('my:key', '["a"]')
    const store = persisted('legacy-reset', options('my:key'))
    const hook = renderHook(() => store.useValue())
    expect(hook.result.current[0]).toEqual(['a'])

    act(() => store.reset())

    expect(hook.result.current[0]).toEqual([])
    expect(store.isSet()).toBe(false)
    expect(localStorage.getItem('my:key')).toBeNull()
  })

  test('clearOwner removes the legacy key of a matching store', () => {
    localStorage.setItem('my:key', '["a"]')
    localStorage.setItem('their:key', '["b"]')
    const mine = persisted('legacy-me:list', options('my:key'))
    const theirs = persisted('legacy-them:list', options('their:key'))

    persisted.clearOwner('legacy-me')

    expect(mine.get()).toEqual([])
    expect(theirs.get()).toEqual(['b'])
    expect(localStorage.getItem('my:key')).toBeNull()
  })

  test('another tab removing the legacy key wakes the store', () => {
    localStorage.setItem('my:key', '["a"]')
    const store = persisted('legacy-tabs', options('my:key'))
    const hook = renderHook(() => store.useValue())

    act(() => {
      localStorage.removeItem('my:key')
      window.dispatchEvent(new StorageEvent('storage', { key: 'my:key' }))
    })

    expect(hook.result.current[0]).toEqual([])
  })
})
