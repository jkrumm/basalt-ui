import { cleanup, render } from '@testing-library/react'
import type { RenderResult } from '@testing-library/react'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'bun:test'
import { Field as BaseField } from '@base-ui/react/field'
import { Fieldset as BaseFieldset } from '@base-ui/react/fieldset'
import type { ComponentType, ReactNode } from 'react'
import {
  disclosureAncestry,
  overlayAncestry,
  pickerAncestry,
  resizableAncestry,
  toolbarAncestry,
} from './primitive.contract'
import { SLOTS } from './slots'

afterEach(cleanup)

const pascal = (name: string): string =>
  name
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('')

const camel = (name: string): string => pascal(name).replace(/^./, (c) => c.toLowerCase())

type Part = ComponentType<{ children?: ReactNode }>

/**
 * A part that Base UI refuses outside its parent renders inside that parent's unstyled Base UI
 * root, which carries no `data-slot` of its own, so only the part's slot is counted.
 */
const PARENTS: Record<string, ComponentType<{ children?: ReactNode }>> = {
  'field-label': (p) => <BaseField.Root {...p} />,
  'field-description': (p) => <BaseField.Root {...p} />,
  'field-error': (p) => <BaseField.Root {...p} />,
  'fieldset-legend': (p) => <BaseFieldset.Root {...p} />,
  'table-header': (p) => <table {...p} />,
  'table-body': (p) => <table {...p} />,
  'table-row': (p) => (
    <table>
      <tbody {...p} />
    </table>
  ),
  'table-head': (p) => (
    <table>
      <thead>
        <tr {...p} />
      </thead>
    </table>
  ),
  'table-cell': (p) => (
    <table>
      <tbody>
        <tr {...p} />
      </tbody>
    </table>
  ),
  'table-caption': (p) => <table {...p} />,
  ...disclosureAncestry(),
  ...overlayAncestry(true),
  ...pickerAncestry(),
  ...resizableAncestry(),
  ...toolbarAncestry(),
}

/** Props a part needs to render at all: `FieldError` shows only on a failed validity or `match`. */
const PART_PROPS: Record<string, Record<string, unknown>> = {
  'field-error': { match: true },
  avatar: { name: 'Ada Lovelace' },
  'avatar-stack': { label: 'Assignees', people: [{ name: 'Ada Lovelace' }] },
  'entity-title': { title: 'Acme' },
  'entity-chip': { label: 'Acme' },
  'count-badge': { count: 1 },
  'delta-badge': { value: 1, polarity: 'neutral' },
  'tabs-trigger': { value: 'a' },
  'tabs-content': { value: 'a' },
  toast: { toast: { id: 'a', title: 't' } },
  tooltip: { label: 'x' },
  'menu-group': { label: 'x' },
  'menu-sub': { label: 'x' },
  'menu-radio-item': { value: 'a' },
  // an empty list: the first window is drawn on the server, and `x` is no row function
  'choice-card': { control: <span />, label: 'x' },
  'static-table': { rows: [['x']] },
  'checkbox-matrix': { rows: [], columns: [], 'aria-label': 'x' },
  'swatch-picker': { options: [], 'aria-label': 'x' },
  'quick-picks': { options: [], 'aria-label': 'x' },
  lightbox: {
    label: 'x',
    items: [{ src: 'a.png', alt: 'a' }],
    index: 0,
    onIndexChange: () => undefined,
    open: true,
    onOpenChange: () => undefined,
  },
  'remote-pad': {
    dpad: Object.fromEntries(
      ['up', 'left', 'select', 'right', 'down'].map((key) => [key, { key, label: key }]),
    ),
    onKey: () => undefined,
    'aria-label': 'x',
  },
  'virtual-list': { count: 0, estimateSize: () => 20, getItemKey: (index: number) => index },
  tree: {
    label: 'x',
    items: [],
    itemLabel: (item: { id: string }) => item.id,
    itemChildren: () => undefined,
  },
  'sortable-list': {
    label: 'x',
    items: [],
    itemLabel: (item: { id: string }) => item.id,
    onMove: () => undefined,
    children: (item: { id: string }) => item.id,
  },
  'recent-list': { label: 'x', items: [{ id: 'a', label: 'x' }] },
  'revision-list': {
    label: 'x',
    revisions: [],
    selectedId: null,
    onSelect: () => undefined,
    onRestore: () => undefined,
  },
  'confirm-dialog': {
    open: true,
    onOpenChange: () => undefined,
    title: 'x',
    onConfirm: () => undefined,
  },
  'smart-input': {
    value: '#a b',
    onValueChange: () => undefined,
    'aria-label': 'x',
    tokens: [{ start: 0, end: 2, tone: 'brand' }],
  },
  'document-tabs': {
    label: 'x',
    tabs: [],
    activeId: '',
    onSelect: () => undefined,
    onClose: () => undefined,
    onMove: () => undefined,
    onPin: () => undefined,
  },
}

/** With children `x`; a part on a void element (`<input>`) refuses children, so it renders bare. */
function renderPart(Part: Part, name: string): RenderResult {
  const Parent = PARENTS[name]
  const props = PART_PROPS[name] ?? {}
  const Rendered = Part as ComponentType<Record<string, unknown>>
  const wrap = (node: ReactNode): ReactNode =>
    Parent === undefined ? node : <Parent>{node}</Parent>
  try {
    return render(wrap(<Rendered {...props}>x</Rendered>))
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes('void element')) throw error
    cleanup()
    return render(wrap(<Rendered {...props} />))
  }
}

/**
 * A module built on another module's parts renders their `data-slot`s too: the matrix is a `Table`.
 * Only the module's own parts must match its list.
 */
const COMPOSED: Record<string, readonly string[]> = {
  tree: ['button'],
  'remote-pad': ['button'],
  lightbox: ['dialog-title', 'dialog-close', 'button'],
  'document-list': ['button'],
  'document-tabs': ['tabs', 'tabs-list', 'tabs-trigger', 'button', 'menu-trigger'],
  'checkbox-matrix': [
    'table',
    'table-header',
    'table-body',
    'table-row',
    'table-head',
    'table-cell',
  ],
}

describe('SLOTS', () => {
  test('lists every src/ui module that exports <name>Parts', () => {
    const dir = import.meta.dirname
    const onDisk = readdirSync(dir)
      .filter((f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx') && !f.includes('.guard.'))
      .map((f) => f.replace(/\.tsx$/, ''))
      .filter((name) =>
        new RegExp(`export const ${camel(name)}Parts\\b`).test(
          readFileSync(join(dir, `${name}.tsx`), 'utf8'),
        ),
      )
      .toSorted()
    expect(Object.keys(SLOTS).toSorted()).toEqual(onDisk)
  })

  for (const [module, parts] of Object.entries(SLOTS)) {
    test(`${module}: rendering each part yields exactly its data-slot set`, async () => {
      const exports = (await import(`./${module}`)) as Record<string, unknown>
      const seen = new Set<string>()
      for (const part of parts) {
        const Part = exports[pascal(part)] as Part
        expect(Part).toBeDefined()
        const { container, unmount } = renderPart(Part, part)
        // A popup is portalled out of the container, so the lookup spans the document.
        for (const el of container.ownerDocument.querySelectorAll('[data-slot]')) {
          seen.add(el.getAttribute('data-slot') ?? '')
        }
        unmount()
      }
      const own = [...seen].filter((slot) => !(COMPOSED[module] ?? []).includes(slot))
      expect(own.toSorted()).toEqual([...parts].toSorted())
    })
  }
})
