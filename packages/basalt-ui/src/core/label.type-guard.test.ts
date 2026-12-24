// Lazy labels on the declarations outside the nav (the nav's rows are in
// `router/nav/nav.type-guard.test.ts`): an action, a command's label, group and keywords, a field's
// `.labels()`, a column's header, its two-line header, its info and a boolean's labels. A label
// basalt hands back stays a string: a field handle's `label()` and `options`, and `readLabel`.
import { describe, expect, test } from 'bun:test'
import type { Action } from './action'
import { readLabel } from './label'
import type { LazyLabel } from './label'
import { defineControls, resetControlsOwnersForTests } from '../router/controls/define'
import { field } from '../router/controls/field'
import { defineCommands } from '../shell/commands/define-commands'
import { toMenuTemplate } from '../shell/menu-template'
import { col } from '../table/core/kinds'

type Assert<T extends true> = T
type Is<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false

const de = (word: string) => (locale: string) => (locale.startsWith('de') ? `de:${word}` : word)

export const archive: Action<{ id: string }> = {
  id: 'archive',
  label: de('Archive'),
  run: () => undefined,
}

export const COMMANDS = defineCommands({
  'run.start': {
    label: de('Start'),
    group: de('Runs'),
    keywords: [de('go'), 'begin'],
    run: () => undefined,
  },
})

// one process runs many files: free the params an earlier file's global claimed
resetControlsOwnersForTests()

export const store = defineControls({
  id: 'label-guard',
  scope: 'global',
  fields: {
    range: field.enum(['week', 'month'], 'week').labels({ week: de('Week'), month: 'Month' }),
  },
})

type Row = { id: string; name: string; done: boolean }
const c = col<Row>()
export const columns = [
  c.text('name', { header: de('Name'), info: de('Who it is') }),
  c.text('id', { header: { label: de('Id'), sub: de('key') } }),
  c.boolean('done', { labels: [de('Yes'), de('No')], filter: 'multi' }),
  c.actions([archive]),
]

export type LabelStaysString = Assert<Is<ReturnType<typeof store.field.range.label>, string>>
export type OptionLabelStaysString = Assert<
  Is<(typeof store.field.range.options)[number]['label'], string>
>
export type ReadLabelIsString = Assert<Is<ReturnType<typeof readLabel>, string>>
export type LazyLabelShape = Assert<Is<LazyLabel, string | ((locale: string) => string)>>

// @ts-expect-error a lazy label takes the locale and returns text, not a node or a number
export const wrongReturn: Action = { id: 'x', label: () => 1, run: () => undefined }

describe('lazy labels (runtime half)', () => {
  test('a field handle reads its lazy label at the locale it is given, else the default', () => {
    expect(store.field.range.label('week')).toBe('Week')
    expect(store.field.range.label('week', 'de-DE')).toBe('de:Week')
    expect(store.field.range.options.map((o) => o.label)).toEqual(['Week', 'Month'])
  })

  test('a native menu reads a command at the locale it names', () => {
    const set = defineCommands({
      'file.save': { label: de('Save'), chord: 'Mod+S', run: () => undefined },
    })
    const item = toMenuTemplate(set, { order: ['file.save'], locale: 'de' })[0]
    expect(item?.type === 'item' && item.label).toBe('de:Save')
    expect(COMMANDS.entries.length).toBeGreaterThan(0)
  })
})
