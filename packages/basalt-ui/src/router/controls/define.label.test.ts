/** `handle.label(value)`: the label `.labels()` declared for a member, else the member itself. */
import { afterEach, describe, expect, test } from 'bun:test'
import { defineControls, resetControlsOwnersForTests } from './define'
import { field } from './field'

afterEach(resetControlsOwnersForTests)

const store = defineControls({
  id: 'label-test',
  scope: 'page',
  fields: {
    status: field
      .enum(['all', 'rolled-back', 'failed'], 'all')
      .labels({ all: 'All outcomes', 'rolled-back': 'Rolled back' }),
    plain: field.enum(['a', 'b'], 'a'),
    record: field.string(''),
  },
})

describe('FieldHandle.label', () => {
  test('returns the label the field declared', () => {
    expect(store.field.status.label('rolled-back')).toBe('Rolled back')
    expect(store.field.status.label('all')).toBe('All outcomes')
  })

  test('a member with no declared label reads as its value', () => {
    expect(store.field.status.label('failed')).toBe('failed')
    expect(store.field.plain.label('b')).toBe('b')
  })

  test('agrees with the labels in `options`', () => {
    for (const option of store.field.status.options)
      expect(store.field.status.label(option.value)).toBe(option.label)
  })

  test('a field with no labels, a string among them, reads as the value it holds', () => {
    expect(store.field.record.label('deploy-7')).toBe('deploy-7')
  })
})

describe('lazy labels and the definition', () => {
  // A message catalogue may not be loaded when a route module evaluates.
  test('defining a store reads no label; an option reads its own when its text is read', () => {
    let language = 'unloaded'
    let reads = 0
    const word = (): string => {
      reads += 1
      return language
    }
    const lazy = defineControls({
      id: 'lazy-labels',
      scope: 'page',
      fields: { tone: field.enum(['warm'], 'warm').labels({ warm: word }) },
      widgets: { trend: { mode: field.enum(['sum'], 'sum').labels({ sum: word }) } },
    })
    expect(reads).toBe(0)

    language = 'loaded'
    expect(lazy.field.tone.options.map((o) => o.label)).toEqual(['loaded'])
    expect(lazy.widget.trend.mode.options.map((o) => o.label)).toEqual(['loaded'])
  })
})
