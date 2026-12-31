import { afterEach, describe, expect, test } from 'bun:test'
import golden from './menu-template.golden.json'
import { defineCommands } from './commands/define-commands'
import { runMenuCommand, toMenuTemplate } from './menu-template'

const run = (): void => {}

describe('the plus key in a native menu', () => {
  const zoom = defineCommands({ 'view.zoom': { label: 'Zoom', chord: 'Mod++', run } })

  test('the flat form leaves it out and refuses an order naming it', () => {
    const ids = toMenuTemplate(zoom).flatMap((item) => (item.type === 'item' ? [item.id] : []))
    expect(ids).not.toContain('view.zoom')
    expect(() => toMenuTemplate(zoom, { order: ['view.zoom'] })).toThrow('plus key')
  })

  test('a grouped menu keeps the item without an accelerator', () => {
    const [group] = toMenuTemplate(zoom, { menus: { View: ['view.zoom'] } })
    expect(group!.items[0]).toEqual({ type: 'item', id: 'view.zoom', label: 'Zoom', enabled: true })
  })
})

/** The 6-command fixture the golden JSON pins. */
const COMMANDS = defineCommands({
  'file.new': { label: 'New run', chord: 'Mod+N', run },
  'file.save': { label: 'Save', chord: 'Mod+S', run },
  'file.export': { label: 'Export…', chord: 'Mod+Shift+E', run },
  'view.zoom-in': { label: 'Zoom in', chord: 'Mod+=', run },
  'edit.undo': { label: 'Undo', chord: 'Mod+Z', enabled: () => false, run },
  'help.docs': { label: 'Open docs', run },
})

describe('toMenuTemplate', () => {
  test('equals the committed golden JSON for the 6-command fixture', () => {
    const template = toMenuTemplate(COMMANDS, {
      order: [
        'file.new',
        'file.save',
        'file.export',
        '-',
        'edit.undo',
        '-',
        'view.zoom-in',
        'shell.toggle-rail',
      ],
    })
    expect(template).toEqual(golden as never)
  })

  test('is plain JSON: it survives a round trip unchanged', () => {
    const template = toMenuTemplate(COMMANDS)
    expect(JSON.parse(JSON.stringify(template))).toEqual(template as never)
  })

  test('without an order it lists every command that has a chord, the palette chord left out', () => {
    const ids = toMenuTemplate(COMMANDS).flatMap((item) => (item.type === 'item' ? [item.id] : []))
    expect(ids).toEqual([
      'shell.toggle-rail',
      'file.new',
      'file.save',
      'file.export',
      'view.zoom-in',
      'edit.undo',
    ])
  })

  test('a command without a chord, or an unknown id, cannot be in a menu', () => {
    expect(() => toMenuTemplate(COMMANDS, { order: ['help.docs'] })).toThrow('no chord')
    expect(() => toMenuTemplate(COMMANDS, { order: ['nope' as never] })).toThrow(
      'no command "nope"',
    )
  })

  test('named keys become the accelerator names a host expects', () => {
    const set = defineCommands({
      up: { label: 'Up', chord: 'Mod+pageup', run },
      f5: { label: 'Reload', chord: 'f5', run },
      del: { label: 'Delete', chord: 'Mod+Backspace', run },
    })
    const accelerators = toMenuTemplate(set, { order: ['up', 'f5', 'del'] }).flatMap((item) =>
      item.type === 'item' ? [item.accelerator] : [],
    )
    expect(accelerators).toEqual(['CmdOrCtrl+PageUp', 'F5', 'CmdOrCtrl+Backspace'])
  })

  test('leaves out the shell record steps, never an app command under the record prefix', () => {
    const ids = toMenuTemplate(
      defineCommands({ 'record.archive': { label: 'Archive', chord: 'Mod+Shift+A', run } }),
    ).flatMap((item) => (item.type === 'item' ? [item.id] : []))
    expect(ids).toContain('record.archive')
    expect(ids).not.toContain('record.previous')
    expect(ids).not.toContain('record.next')
  })
})

describe('toMenuTemplate with menus', () => {
  const set = defineCommands({
    'file.save': { label: 'Save', chord: 'Mod+S', run },
    'edit.undo': { label: 'Undo', chord: 'Mod+Z', enabled: () => false, run },
    'edit.redo': { label: 'Redo', chord: 'Mod+Shift+Z', run },
    'edit.copy-row': { label: 'Copy row', chord: 'Meta+C', run },
    'edit.cut-row': { label: 'Cut row', chord: 'Mod+Shift+X', run },
    'row.archive': { label: 'Archive', chord: 'e', run },
    'row.rename': { label: 'Rename', chord: 'Shift+R', run },
    'go.home': { label: 'Home', chord: 'g h', run },
    'help.docs': { label: 'Open docs', run },
  })

  test('returns one labelled group per menu, with separators', () => {
    expect(toMenuTemplate(set, { menus: { File: ['file.save', '-'], Go: ['go.home'] } })).toEqual([
      {
        label: 'File',
        items: [
          {
            type: 'item',
            id: 'file.save',
            label: 'Save',
            accelerator: 'CmdOrCtrl+S',
            enabled: true,
          },
          { type: 'separator' },
        ],
      },
      { label: 'Go', items: [{ type: 'item', id: 'go.home', label: 'Home', enabled: true }] },
    ])
  })

  test('gives no accelerator to a chordless item, a bare key or a system Edit chord', () => {
    const [group] = toMenuTemplate(set, {
      menus: {
        All: [
          'help.docs',
          'row.archive',
          'row.rename',
          'edit.undo',
          'edit.redo',
          'edit.copy-row',
          'edit.cut-row',
        ],
      },
    })
    const accelerators = group?.items.map((item) =>
      item.type === 'item' ? item.accelerator : null,
    )
    expect(accelerators).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      'CmdOrCtrl+Shift+X',
    ])
  })

  test('throws on an unknown id', () => {
    expect(() => toMenuTemplate(set, { menus: { File: ['nope' as never] } })).toThrow(
      'no command "nope"',
    )
  })
})

describe('runMenuCommand', () => {
  let ran: string[] = []
  const set = defineCommands({
    open: { label: 'Open', run: () => void ran.push('open') },
    off: { label: 'Off', enabled: () => 'Nothing to stop', run: () => void ran.push('off') },
    jobs: { label: 'Cancel job', area: 'jobs', run: () => void ran.push('jobs') },
  })
  const pick = async (id: string): Promise<[boolean, string[]]> => {
    ran = []
    return [await runMenuCommand(set, id), ran]
  }
  afterEach(() => {
    document.body.innerHTML = ''
  })

  test('runs an enabled command, and one whose area holds focus', async () => {
    document.body.innerHTML = '<div data-area="jobs"><button>a</button></div>'
    document.querySelector('button')?.focus()
    expect(await pick('open')).toEqual([true, ['open']])
    expect(await pick('jobs')).toEqual([true, ['jobs']])
  })

  test('does not run a disabled command or an unknown id', async () => {
    expect(await pick('off')).toEqual([false, []])
    expect(await pick('nope')).toEqual([false, []])
  })

  test('does not run a command whose area has no focus', async () => {
    document.body.innerHTML = '<div data-area="jobs"></div><button>outside</button>'
    document.querySelector('button')?.focus()
    expect(await pick('jobs')).toEqual([false, []])
  })

  test('does not run under an open AlertDialog, read at the moment of the pick', async () => {
    expect(await pick('open')).toEqual([true, ['open']])
    document.body.innerHTML = '<div role="alertdialog" data-open></div>'
    expect(await pick('open')).toEqual([false, []])
  })
})
