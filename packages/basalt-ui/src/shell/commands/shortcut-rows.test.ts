import { describe, expect, test } from 'bun:test'
import { parseChordSequence } from '../../core/chord'
import { defineCommands } from './define-commands'
import { paletteItemOf } from './rank'
import { shortcutGroups } from './shortcut-rows'

const run = (): void => {}

describe('shortcutGroups', () => {
  const set = defineCommands({
    'file.save': { label: 'Save', chord: 'Mod+S', group: 'File', run },
    'go.next': { label: 'Next page', chord: 'g n', group: 'Go', run },
    'runs.next': { label: 'Next run', chord: 'j', area: 'runs', run },
    'jobs.next': { label: 'Next job', chord: 'j', area: 'jobs', run },
    'no.chord': { label: 'No chord', group: 'File', run },
    'off.save': { label: 'Off', chord: 'Mod+O', group: 'File', enabled: () => false, run },
    'hidden.key': { label: 'Hidden', chord: 'Mod+H', listed: false, run },
  })

  test('lists only commands with a chord that works here, grouped in declaration order', () => {
    // The shell's own commands are inert until a host binds them.
    set.bind({ toggleRail: run, togglePalette: run, toggleShortcuts: run })
    const groups = shortcutGroups(
      set.entries.map((entry) => paletteItemOf(entry)),
      'runs',
    )
    expect(groups.map((g) => [g.name, g.rows.map((r) => r.id)])).toEqual([
      ['Shell', ['shell.toggle-rail', 'shell.palette', 'shell.shortcuts']],
      ['File', ['file.save']],
      ['Go', ['go.next']],
      ['runs', ['runs.next']],
      ['General', ['hidden.key']],
    ])
  })

  test('a command another area owns is left out; no area leaves only the global ones', () => {
    const ids = (area?: string) =>
      shortcutGroups(
        set.entries.map((entry) => paletteItemOf(entry)),
        area,
      ).flatMap((g) => g.rows.map((r) => r.id))
    expect(ids('jobs')).toContain('jobs.next')
    expect(ids('jobs')).not.toContain('runs.next')
    expect(ids()).not.toContain('jobs.next')
  })

  test('a sequence keeps its steps', () => {
    const row = shortcutGroups(
      set.entries.map((entry) => paletteItemOf(entry)),
      undefined,
    )
      .flatMap((g) => g.rows)
      .find((r) => r.id === 'go.next')
    expect(row?.steps.map((s) => s.key)).toEqual(['g', 'n'])
  })

  test('an item with no steps is left out; a group heads its rows', () => {
    const groups = shortcutGroups(
      [
        { id: 'nav.a', label: 'Go to A', group: 'Navigate', steps: parseChordSequence('Mod+1') },
        { id: 'nav.b', label: 'Go to B', group: 'Navigate', steps: [] },
      ],
      undefined,
    )
    expect(groups).toEqual([{ name: 'Navigate', rows: [expect.objectContaining({ id: 'nav.a' })] }])
  })
})
