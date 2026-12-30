import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { connectNotifyHost, notify, resetNotify } from './notify'
import type { NotifyEntry, NotifyUndo } from './notify'

const log: string[] = []
beforeEach(() => {
  resetNotify()
  log.length = 0
})
afterEach(resetNotify)

const step = (name: string): NotifyUndo => ({
  revert: () => void log.push(`undo ${name}`),
  redo: () => void log.push(`redo ${name}`),
})
const change = (name: string, key?: string): string =>
  notify('success', { message: name, undo: step(name), ...(key === undefined ? {} : { key }) })

function host(): { entries: NotifyEntry[]; closed: string[] } {
  const entries: NotifyEntry[] = []
  const closed: string[] = []
  connectNotifyHost({ add: (e) => entries.push(e), close: (id) => closed.push(id) })
  return { entries, closed }
}

describe('undo history', () => {
  test('three changes, two undos, one redo', () => {
    const h = host()
    change('a')
    change('b')
    const c = change('c')
    expect([notify.undoLast(), notify.undoLast(), notify.redo()]).toEqual([true, true, true])
    expect(log).toEqual(['undo c', 'undo b', 'redo b'])
    expect(h.closed[0]).toBe(c)
    expect([notify.canUndo(), notify.canRedo()]).toEqual([true, true])
    notify.undoLast()
    expect(log.at(-1)).toBe('undo b')
  })

  test('a change without redo is dropped, and a new change clears the redo stack', () => {
    notify('info', { message: 'x', undo: { revert: () => {} } })
    notify.undoLast()
    expect([notify.canUndo(), notify.canRedo()]).toEqual([false, false])
    change('a')
    notify.undoLast()
    change('b')
    expect(notify.redo()).toBe(false)
  })

  test('the toast window does not bound the history', () => {
    notify('info', { message: 'x', undo: { ...step('x'), windowMs: 0 } })
    expect(notify.undoLast()).toBe(true)
  })

  test('the history keeps a hundred changes', () => {
    for (let i = 0; i < 101; i++) change(String(i))
    let steps = 0
    while (notify.undoLast()) steps += 1
    expect(steps).toBe(100)
    expect(log.at(-1)).toBe('undo 1')
  })

  test('"Sending" then "Sent" under one key leaves nothing to undo', () => {
    change('Sending', 'send')
    notify('success', { message: 'Sent', key: 'send' })
    expect(notify.canUndo()).toBe(false)
  })

  test('dismiss and a later report remove the key from both stacks', () => {
    change('a', 'k')
    notify.dismiss('k')
    expect(notify.canUndo()).toBe(false)
    change('b', 'k')
    notify.undoLast()
    notify('info', { message: 'gone', key: 'k' })
    expect(notify.canRedo()).toBe(false)
  })

  test('two changes under one key are two steps', () => {
    change('a', 'k')
    change('b', 'k')
    notify.undoLast()
    notify.undoLast()
    expect(log).toEqual(['undo b', 'undo a'])
  })

  test('a toast undo is not reverted again, and moves to the redo stack', () => {
    const h = host()
    change('a')
    change('b')
    h.entries[1]?.undo?.revert()
    notify.undoLast()
    expect(log).toEqual(['undo b', 'undo a'])
    expect(notify.redo()).toBe(true)
    expect(log.at(-1)).toBe('redo a')
  })

  test('a notify with undo from inside a step enters no history', () => {
    const h = host()
    notify('info', {
      message: 'a',
      key: 'k',
      undo: {
        revert: () => void notify('info', { message: 'Restored', key: 'k', undo: step('inner') }),
        redo: () => {},
      },
    })
    notify.undoLast()
    expect(h.entries.at(-1)).not.toHaveProperty('undo')
    expect([notify.canUndo(), notify.canRedo()]).toEqual([false, true])
  })

  test('nothing steps while one is pending, and a newer change is never overwritten by redo', async () => {
    const h = host()
    let settle!: () => void
    const gate = new Promise<void>((resolve) => (settle = resolve))
    change('first')
    notify('info', { message: 'slow', undo: { revert: () => gate, redo: () => {} } })
    expect(notify.undoLast()).toBe(true)
    const newer = change('newer')
    expect([notify.undoLast(), notify.redo(), notify.undo(newer)]).toEqual([false, false, false])
    expect(h.entries.at(-1)?.undo?.state()).toBe('busy')
    settle()
    await gate
    expect(notify.canRedo()).toBe(false)
    notify.undoLast()
    notify.undoLast()
    expect(log).toEqual(['undo newer', 'undo first'])
  })

  test('a failed undo can be tried again, and is rethrown', () => {
    // A thenable that rejects at once: what the history rethrows is caught here, not left unhandled.
    const thrown: unknown[] = []
    const offline = new Error('offline')
    const rejected = {
      // oxlint-disable-next-line unicorn/no-thenable -- the double of a rejected promise
      then: (_: unknown, fail: (error: unknown) => void): void => {
        try {
          fail(offline)
        } catch (error) {
          thrown.push(error)
        }
      },
    } as Promise<void>
    let fails = true
    notify('info', {
      message: 'x',
      undo: { revert: () => (fails ? rejected : undefined) },
    })
    notify.undoLast()
    expect(thrown).toEqual([offline])
    fails = false
    expect(notify.undoLast()).toBe(true)
    expect(notify.canUndo()).toBe(false)
  })

  test('nothing is undone or redone while the history is held', () => {
    change('a')
    change('b')
    notify.undoLast()
    const release = notify.holdHistory()
    expect([notify.undoLast(), notify.redo(), notify.canUndo()]).toEqual([false, false, false])
    release()
    release()
    expect([notify.canUndo(), notify.canRedo()]).toEqual([true, true])
  })

  test('clearHistory empties both stacks and disables open toasts', () => {
    const h = host()
    change('a')
    const b = change('b')
    notify.undoLast()
    notify.clearHistory()
    expect([notify.canUndo(), notify.canRedo(), notify.undo(b)]).toEqual([false, false, false])
    expect(h.entries[0]?.undo?.state()).toBe('off')
    h.entries[0]?.undo?.revert()
    expect(log).toEqual(['undo b'])
  })
})
