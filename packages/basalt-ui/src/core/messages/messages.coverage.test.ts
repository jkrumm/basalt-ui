import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createFormat } from '../format'
import { en } from './index'

const MESSAGES = import.meta.dirname
const SRC = join(MESSAGES, '..', '..')

const AREAS = [
  'select',
  'dialogs',
  'diff',
  'lightbox',
  'base',
  'date',
  'cards',
  'lists',
  'chain',
  'change',
  'flow',
  'kanban',
  'controls',
  'home',
  'filters',
  'table',
  'live',
  'menu',
  'charts',
  'ai',
  'page',
  'photos',
  'sortable',
  'schedule',
  'tree',
  'common',
  'shell',
  'content',
  'keys',
  'status',
  'upload',
  'mark',
  'runs',
  'order',
]

/**
 * The shared areas, and the two shared keys outside them: one key per text, read by any number of parts.
 * `live.dataAge` is the word before a data age (the indicator's popover, a stale refresh button's name),
 * `lightbox.position` the "3 of 12" counter of `Lightbox` and of `DocumentViewer`'s pages,
 * `shell.containsActive` the cue of a folded rail section and of a folded rail item,
 * `charts.value` the value row of a `Heatmap` and a `Treemap` tooltip,
 * `sortable.moved` the move announcement of a `SortableList` and of `DocumentTabs`,
 * `menu.pin` and `menu.unpin` the Pin and Unpin of a standard menu and of a `DocumentTabs` tab,
 * `page.restore` the Restore of a presented window and of a `RevisionList`,
 * `ai.toolAwaitingApproval` and `ai.toolDenied` the words of a trace's tool row and of an `ApprovalCard`.
 * `combobox.create` and `select.empty` the create row and the empty line of a `Combobox` and of a
 * searchable submenu.
 * `base.popup.list` the landmark of a `Select` and of a `Combobox` or `Autocomplete` popup, and the
 * dialog name of a searchable `Select` and a `ModelPicker`.
 * `shell.signNew` and `shell.signWork` the words of a head's or folded list's lamp and of a `StateSign`.
 * `lists.collapseBody` the "Less" of an `EventList` body and of a `QuestionCard` reason.
 * `toast.undo` the toast's button and the `edit.undo` command of `undoCommands`.
 */
const SHARED = [
  'common.',
  'toast.undo',
  'table.viewFailed',
  'mark.',
  'live.dataAge',
  'lightbox.position',
  'shell.containsActive',
  'charts.value',
  'charts.nothingPlotted',
  'charts.seriesCategories',
  'sortable.moved',
  'menu.pin',
  'menu.unpin',
  'page.restore',
  'ai.toolAwaitingApproval',
  'ai.toolDenied',
  'combobox.create',
  'select.empty',
  'base.popup.list',
  'lists.collapseBody',
  'shell.signNew',
  'shell.signWork',
]

/**
 * Keys that share an English text on purpose: one word with two grammatical roles or two meanings, which a
 * translator must render apart. The duplicate test fails on any other shared text, and on an entry here
 * that no longer shares one.
 */
const KEPT_APART: { keys: string[]; reason: string }[] = [
  {
    keys: ['change.stuck', 'shell.signStuck'],
    reason: 'the state of one change, and the sign of a rail row whose chat cannot go on',
  },
  {
    keys: ['change.working', 'shell.signWork'],
    reason:
      'the state of one change, said after its name, and the sign of a whole rail list that holds work',
  },
  {
    keys: ['charts.compareZoom', 'flow.zoom'],
    reason:
      'the button that zooms a chart to the marked stretch (a verb), and the name of the flow canvas zoom controls (a noun)',
  },
  {
    keys: ['date.time', 'lists.timeColumn'],
    reason:
      'the name of the time field in a date picker, and the header of a time column in a list',
  },
  {
    keys: ['ai.composerFailed', 'lists.stepFailed'],
    reason: 'a file whose upload failed, and a step of a list: languages agree with another noun',
  },
  {
    keys: ['ai.toolShowAll', 'common.showAll'],
    reason: 'uncuts one long text in a tool step, where the other brings back every item of a list',
  },
  {
    keys: ['ai.toolRetry', 'common.retry'],
    reason: "runs a model's tool call again, where the other reloads what failed to load",
  },
  {
    keys: ['ai.toolRunning', 'runs.running'],
    reason: "the state of a model's tool call, and the state word of a run in a list",
  },
  {
    keys: ['common.cancel', 'table.panelCancel'],
    reason: 'ends the confirmation of an action, where the other leaves the view panel',
  },
  {
    keys: ['table.details', 'toast.details'],
    reason: 'the label that opens a table row, and the label of the disclosure behind a toast',
  },
  {
    keys: ['filters.filter', 'table.panelFilter'],
    reason: 'the verb of the Filter button, and the noun of the filter section name',
  },
  {
    keys: ['table.rangeMin', 'table.aggMin'],
    reason: 'the lower bound of a range input, and the Min aggregate',
  },
  {
    keys: ['table.rangeMax', 'table.aggMax'],
    reason: 'the upper bound of a range input, and the Max aggregate',
  },
  {
    keys: ['table.viewAddShort', 'common.view'],
    reason: 'the table button that adds a view, and the name of a view switch',
  },
]

/** An area whose keys carry component prefixes (`dialog.close`, `combobox.create`) rather than the area's own name. */
const PREFIXES: Record<string, string[]> = {
  dialogs: ['dialog', 'sheet', 'toast'],
  select: ['combobox'],
}

const areaFiles = readdirSync(MESSAGES)
  .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
  .map((name) => name.slice(0, -3))
  .filter((name) => name !== 'index' && name !== 'use-messages' && name !== 'use-text')

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sources(path)
    return /\.tsx?$/.test(entry.name) && !/\.(test|type-guard)\./.test(entry.name) ? [path] : []
  })
}

describe('messages.coverage', () => {
  test('one stub or file per seeded area, and index.ts intersects exactly those', () => {
    expect(areaFiles.toSorted()).toEqual(AREAS.toSorted())
    const index = readFileSync(join(MESSAGES, 'index.ts'), 'utf8')
    const imported = [...index.matchAll(/^import \{ \w+ \} from '\.\/([\w-]+)'$/gm)].map(
      (m) => m[1],
    )
    const typed = [...index.matchAll(/^import type \{ \w+ \} from '\.\/([\w-]+)'$/gm)].map(
      (m) => m[1],
    )
    expect(imported.toSorted()).toEqual(areaFiles.toSorted())
    expect(typed.toSorted()).toEqual(areaFiles.toSorted())
    const intersection = /export type BasaltMessages =([^]*?)\n\n/.exec(index)?.[1] ?? ''
    expect([...intersection.matchAll(/\w+Messages/g)]).toHaveLength(areaFiles.length)
  })

  test('every key is prefixed by its area and appears in no other area', () => {
    const seen = new Set<string>()
    for (const area of areaFiles) {
      const source = readFileSync(join(MESSAGES, `${area}.ts`), 'utf8')
      for (const [, key] of source.matchAll(/^\s*'([\w.-]+)':/gm)) {
        const owned = [area, ...(PREFIXES[area] ?? [])]
        expect(owned.some((prefix) => key?.startsWith(`${prefix}.`))).toBe(true)
        expect(seen.has(key ?? '')).toBe(false)
        seen.add(key ?? '')
      }
    }
    expect(Object.keys(en).toSorted()).toEqual([...seen].toSorted())
  })

  test('each key is referenced exactly once outside core/messages, a shared key by at least one file', () => {
    // The packs name every key, so they are no consumer.
    const consumers = sources(SRC).filter(
      (file) => !file.startsWith(MESSAGES) && !file.startsWith(join(SRC, 'messages') + '/'),
    )
    const text = consumers.map((file) => readFileSync(file, 'utf8'))
    const unreferenced: string[] = []
    for (const key of Object.keys(en)) {
      const hits = consumers.filter((_, i) => text[i]?.includes(`'${key}'`))
      if (SHARED.some((prefix) => key.startsWith(prefix))) {
        if (hits.length === 0) unreferenced.push(key)
      } else if (hits.length !== 1) unreferenced.push(`${key}:${hits.length}`)
    }
    expect(unreferenced).toEqual([])
  })

  test('no two keys share one English text unless the allowlist says why a translator needs them apart', () => {
    const byText = new Map<string, string[]>()
    for (const [key, value] of Object.entries(en)) {
      if (typeof value !== 'string') continue
      byText.set(value, [...(byText.get(value) ?? []), key])
    }
    const shared = [...byText.values()]
      .filter((keys) => keys.length > 1)
      .map((keys) => keys.toSorted())
    expect(shared.toSorted()).toEqual(KEPT_APART.map((entry) => entry.keys.toSorted()).toSorted())
  })

  test('plural covers the en and de categories', () => {
    for (const locale of ['en', 'de']) {
      const categories = new Intl.PluralRules(locale).resolvedOptions().pluralCategories.toSorted()
      expect(categories).toEqual(['one', 'other'])
      const f = createFormat({ locale })
      expect(new Set([0, 1, 2, 5, 21].map((n) => f.plural(n)))).toEqual(new Set(categories))
    }
  })
})
