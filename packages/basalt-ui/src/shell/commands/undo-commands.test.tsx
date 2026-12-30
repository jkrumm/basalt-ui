import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { notify, resetNotify } from '../../core/notify'
import { useChordBindings } from './bindings'
import { commandLabel, defineCommands } from './define-commands'
import { paletteItemOf } from './rank'
import { undoCommands } from './undo-commands'

const set = defineCommands(undoCommands)

beforeEach(resetNotify)
afterEach(() => {
  cleanup()
  resetNotify()
})

function Keys(): ReactElement {
  useChordBindings(set.entries.map((entry) => paletteItemOf(entry, 'en')))
  return <input aria-label="name" />
}

/** False when a handler prevented the default. */
const press = (target: Element, shiftKey = false): boolean =>
  fireEvent.keyDown(target, { key: 'z', code: 'KeyZ', ctrlKey: true, shiftKey })

describe('undoCommands', () => {
  test('its labels translate; an app’s own edit.undo keeps its text', () => {
    const text = (key: string): string => `t:${key}`
    expect(
      set.entries
        .filter((e) => e.id.startsWith('edit.'))
        .map((e) => commandLabel(text, paletteItemOf(e, 'en'))),
    ).toEqual(['t:toast.undo', 't:shell.redo'])
    expect(commandLabel(text, { id: 'edit.undo', label: 'Undo stroke' })).toBe('Undo stroke')
  })

  test('Mod+Z undoes, Mod+Shift+Z redoes', () => {
    const log: string[] = []
    render(<Keys />)
    notify('info', {
      message: 'x',
      undo: { revert: () => void log.push('undo'), redo: () => void log.push('redo') },
    })
    expect(press(document.body)).toBe(false)
    fireEvent.keyUp(document.body, { key: 'z', code: 'KeyZ', ctrlKey: true })
    press(document.body, true)
    expect(log).toEqual(['undo', 'redo'])
  })

  test('in an input Mod+Z leaves the history and is not prevented', () => {
    const view = render(<Keys />)
    notify('info', { message: 'x', undo: { revert: () => {} } })
    const input = view.getByLabelText('name')
    input.focus()
    expect(press(input)).toBe(true)
    expect(notify.canUndo()).toBe(true)
  })

  test('with nothing to undo the key is not prevented', () => {
    render(<Keys />)
    expect(press(document.body)).toBe(true)
  })
})
