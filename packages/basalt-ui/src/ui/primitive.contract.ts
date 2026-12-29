/**
 * The primitive contract (docs/v3/ARCHITECTURE.md section 3): every `src/ui/<name>.tsx` module
 * renders with no provider and inside a `BasaltProvider` with no router (an island's root), puts a `data-slot` equal to the kebab-case of its export on every part
 * and lists that slot in `SLOTS`, and survives `renderToString` + `hydrateRoot` without a
 * recoverable hydration error.
 *
 * A module on UI SDK exports its `<name>Parts` as an object instead of a list: UI SDK owns the
 * `data-slot` of its parts and drops one it is passed, so the part's name sits in `data-name` and the
 * object says which slot UI SDK gives it (`{ 'tabs-trigger': 'tabs-tab' }`). The tables below are keyed by
 * the part's name in both kinds.
 *
 * Modules enlist by existing: `primitiveModules()` globs `src/ui/*.tsx`, so a new primitive needs
 * no edit here. The checker is data in, violations out (no test framework), so a fixture offender
 * can be judged by the same code as a shipped module.
 */
import { act, cleanup, render } from '@testing-library/react'
import { Field as SdkField, FieldSet as SdkFieldSet } from '@ui-sdk/react/field'
import {
  Accordion as SdkAccordion,
  AccordionItem as SdkAccordionItem,
} from '@ui-sdk/react/accordion'
import { AlertDialog as SdkAlertDialog } from '@ui-sdk/react/alert-dialog'
import { Collapsible as SdkCollapsible } from '@ui-sdk/react/collapsible'
import { Dialog as SdkDialog } from '@ui-sdk/react/dialog'
import { Drawer as SdkDrawer } from '@ui-sdk/react/drawer'
import { Popover as SdkPopover } from '@ui-sdk/react/popover'
import { Tabs as SdkTabs, TabsList as SdkTabsList } from '@ui-sdk/react/tabs'
import { createToaster, Toast as SdkToast, ToastRegion } from '@ui-sdk/react/toast'
import { Toolbar as SdkToolbar } from '@ui-sdk/react/toolbar'
import { readdirSync } from 'node:fs'
import { cloneElement, createElement } from 'react'
import type { ComponentType, ReactElement, ReactNode } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { ComboboxChips } from './base-combobox'
import { Autocomplete, AutocompleteContent, Combobox, ComboboxContent } from './combobox'
import { ContextMenu } from './context-menu'
import { Menu, MenuContent, MenuRadioGroup } from './menu'
import { RadioGroup } from './radio-group'
import { ResizablePanelGroup } from './resizable'
import { Select, SelectContent } from './select'

type PartComponent = ComponentType<Record<string, unknown>>

export type PrimitiveModule = {
  name: string
  exports: Record<string, unknown>
  /** The module's entry in `SLOTS`; undefined when it is missing there. */
  slots: readonly string[] | undefined
}

/** Every primitive module name: `src/ui/*.tsx` that is not a test. */
export const primitiveModules = (dir: string = import.meta.dirname): string[] =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx'))
    .map((f) => f.replace(/\.tsx$/, ''))
    .toSorted()

/** `CardBand` -> `card-band`. */
export const kebab = (exportName: string): string =>
  exportName.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()

/**
 * Parts Base UI refuses outside their parent render inside that parent's unstyled root, which has
 * no `data-slot` of its own. Keyed by slot; an unlisted part renders bare.
 */
const PARENTS: Record<string, ComponentType<{ children?: ReactNode }>> = {
  'field-label': (p) => createElement(SdkField, p),
  'field-description': (p) => createElement(SdkField, p),
  'field-error': (p) => createElement(SdkField, p),
  'fieldset-legend': (p) => createElement(SdkFieldSet, p),
  ...disclosureAncestry(),
  ...overlayAncestry(true),
  ...pickerAncestry(),
  ...toolbarAncestry(),
  ...choiceAncestry(),
  ...resizableAncestry(),
  ...tableAncestry({
    'table-header': ['table'],
    'table-body': ['table'],
    'table-caption': ['table'],
    'table-row': ['table', 'tbody'],
    'table-head': ['table', 'thead', 'tr'],
    'table-cell': ['table', 'tbody', 'tr'],
  }),
}

/**
 * The library roots a disclosure part needs, open on the part's own item so a panel renders:
 * a tab and its panel under `Tabs` on value `a`, an accordion item and its panel under an
 * `Accordion` with item `a` open, a collapsible trigger and panel under an open root.
 */
export function disclosureAncestry(): Record<string, ComponentType<{ children?: ReactNode }>> {
  const tabs = (p: { children?: ReactNode }): ReactElement =>
    createElement(SdkTabs, { defaultValue: 'a' }, p.children)
  const accordion = (p: { children?: ReactNode }): ReactElement =>
    createElement(SdkAccordion, { defaultValue: ['a'] }, p.children)
  const item = (p: { children?: ReactNode }): ReactElement =>
    accordion({
      children: createElement(SdkAccordionItem, { value: 'a' }, p.children),
    })
  const collapsible = (p: { children?: ReactNode }): ReactElement =>
    createElement(SdkCollapsible, { defaultOpen: true }, p.children)
  return {
    'tabs-list': tabs,
    'tabs-trigger': (p) => tabs({ children: createElement(SdkTabsList, null, p.children) }),
    'tabs-content': tabs,
    'accordion-item': accordion,
    'accordion-trigger': item,
    'accordion-content': item,
    'collapsible-trigger': collapsible,
    'collapsible-content': collapsible,
  }
}

/**
 * The roots an overlay part needs. `open` renders the popup (portalled to `document.body`);
 * closed it renders no element, which is the state the SSR/hydration check also covers.
 */
export function overlayAncestry(
  open: boolean,
): Record<string, ComponentType<{ children?: ReactNode }>> {
  const dialog = (p: { children?: ReactNode }): ReactElement =>
    createElement(SdkDialog, { defaultOpen: open }, p.children)
  const alert = (p: { children?: ReactNode }): ReactElement =>
    createElement(SdkAlertDialog, { defaultOpen: open }, p.children)
  const drawer = (p: { children?: ReactNode }): ReactElement =>
    createElement(SdkDrawer, { defaultOpen: open }, p.children)
  // A toast part renders inside a region that holds one toast, which stays until dismissed.
  const toaster = createToaster({ duration: Number.POSITIVE_INFINITY })
  toaster({ id: 'a', title: 't' })
  const region = (p: { children?: ReactNode }): ReactElement => {
    const props = { toaster, children: () => p.children }
    return createElement(ToastRegion, props)
  }
  const toast = (p: { children?: ReactNode }): ReactElement =>
    region({ children: createElement(SdkToast, null, p.children) })
  return {
    ...popupAncestry(open),
    'dialog-trigger': dialog,
    'dialog-content': dialog,
    'dialog-title': dialog,
    'dialog-description': dialog,
    'dialog-close': dialog,
    'alert-dialog-trigger': alert,
    'alert-dialog-content': alert,
    'sheet-trigger': drawer,
    'sheet-content': drawer,
    'sheet-title': drawer,
    'sheet-close': drawer,
    toast: region,
    'toast-title': toast,
    'toast-description': toast,
    'toast-close': toast,
  }
}

/**
 * The Base UI roots a popup part needs: a popover or menu root, open when `open`, and for a menu row
 * the portalled menu popup it lives in. A tooltip is its own root, so its wrapper sets `defaultOpen`
 * and a trigger child on the element it wraps.
 */
export function popupAncestry(
  open: boolean,
): Record<string, ComponentType<{ children?: ReactNode }>> {
  type Wrap = ComponentType<{ children?: ReactNode }>
  const popover: Wrap = (p) => createElement(SdkPopover, { defaultOpen: open }, p.children)
  const menu: Wrap = (p) => createElement(Menu, { defaultOpen: open, present: 'popup' }, p.children)
  const inMenu: Wrap = (p) => menu({ children: createElement(MenuContent, null, p.children) })
  return {
    'popover-trigger': popover,
    'popover-content': popover,
    tooltip: (p) =>
      cloneElement(p.children as ReactElement<Record<string, unknown>>, {
        defaultOpen: open,
        children: createElement('button', null, 'x'),
      }),
    'context-menu-trigger': (p) => createElement(ContextMenu, null, p.children),
    'context-menu-content': (p) => createElement(ContextMenu, { defaultOpen: open }, p.children),
    'menu-trigger': menu,
    'menu-content': menu,
    'menu-item': inMenu,
    'menu-group': inMenu,
    'menu-checkbox-item': inMenu,
    'menu-radio-group': inMenu,
    'menu-radio-item': (p) => inMenu({ children: createElement(MenuRadioGroup, null, p.children) }),
    'menu-sub': inMenu,
    'menu-separator': inMenu,
  }
}

/** The UI SDK `Toolbar` every toolbar part throws without. */
export function toolbarAncestry(): Record<string, ComponentType<{ children?: ReactNode }>> {
  const root = (p: { children?: ReactNode }): ReactElement => createElement(SdkToolbar, p)
  return { 'toolbar-group': root, 'toolbar-button': root, 'toolbar-separator': root }
}

/** UI SDK throws on a radio outside its group. */
export function choiceAncestry(): Record<string, ComponentType<{ children?: ReactNode }>> {
  return { radio: (p) => createElement(RadioGroup, null, p.children) }
}

/** The library throws on a panel or a divider outside a group, so both render inside one. */
export function resizableAncestry(): Record<string, ComponentType<{ children?: ReactNode }>> {
  const group = (p: { children?: ReactNode }): ReactElement => createElement(ResizablePanelGroup, p)
  return { 'resizable-panel': group, 'resizable-handle': group }
}

/** Roots that render no element of their own: they carry no slot and are not listed in `SLOTS`. */
export const ROOTLESS = new Set([
  'dialog',
  'confirm-dialog',
  'alert-dialog',
  'sheet',
  'popover',
  'menu',
  'context-menu',
])

/**
 * The roots a picker part needs. A popup part renders inside an open root (the popup is
 * portalled, so the checker reads `baseElement`): a select trigger, value and group under a root,
 * a select content under an open root, an item under that root's own content; the same for the
 * combobox and autocomplete, and a chip under a `multiple` combobox.
 */
export function pickerAncestry(): Record<string, ComponentType<{ children?: ReactNode }>> {
  type Wrap = ComponentType<{ children?: ReactNode }>
  // The parts form's children are required by type, and `createElement` passes them as arguments.
  const Root = Select as ComponentType<{
    children?: ReactNode
    defaultValue?: string
    defaultOpen?: boolean
    present?: 'popup'
  }>
  const select: Wrap = (p) => createElement(Root, { defaultValue: 'a' }, p.children)
  const openSelect: Wrap = (p) =>
    createElement(Root, { defaultOpen: true, present: 'popup' }, p.children)
  const ListRoot = Combobox as ComponentType<{
    children?: ReactNode
    defaultOpen?: boolean
    multiple?: boolean
    present?: 'popup'
  }>
  const combobox: Wrap = (p) =>
    createElement(ListRoot, { defaultOpen: true, present: 'popup' }, p.children)
  const multiple: Wrap = (p) =>
    createElement(ListRoot, { multiple: true, defaultOpen: true, present: 'popup' }, p.children)
  const SuggestRoot = Autocomplete as ComponentType<{
    children?: ReactNode
    defaultOpen?: boolean
  }>
  const autocomplete: Wrap = (p) => createElement(SuggestRoot, { defaultOpen: true }, p.children)
  return {
    'select-trigger': select,
    'select-value': select,
    'select-group': openSelect,
    'select-content': openSelect,
    'select-item': (p) => openSelect({ children: createElement(SelectContent, null, p.children) }),
    'combobox-input': combobox,
    'combobox-content': combobox,
    'combobox-item': (p) =>
      combobox({ children: createElement(ComboboxContent, null, p.children) }),
    'combobox-chips': multiple,
    'combobox-chip': (p) =>
      multiple({
        children: createElement(ComboboxChips, null, p.children),
      }),
    'autocomplete-input': autocomplete,
    'autocomplete-content': autocomplete,
    'autocomplete-item': (p) =>
      autocomplete({
        children: createElement(AutocompleteContent, null, p.children),
      }),
  }
}

/** Parts whose element holds no text: they render without the `x` child. */
const NO_TEXT = new Set([
  'table',
  'table-header',
  'table-body',
  'table-row',
  'tooltip',
  'sortable-list',
  'tree',
])

/** Wrappers that give a table part the native elements HTML requires around it. */
function tableAncestry(
  chains: Record<string, string[]>,
): Record<string, ComponentType<{ children?: ReactNode }>> {
  return Object.fromEntries(
    Object.entries(chains).map(([slot, tags]) => [
      slot,
      (p: { children?: ReactNode }) =>
        tags
          .toReversed()
          .reduce<ReactNode>((inner, tag) => createElement(tag, null, inner), p.children),
    ]),
  )
}

/**
 * A module built on another module's parts writes their `data-slot`s too (the matrix is a
 * `Table`), so only the rest of what its parts write has to match its `SLOTS` entry.
 */
const CHECKBOX_INNER = ['checkbox-indicator', 'checkbox-input']

const COMPOSED: Record<string, readonly string[]> = {
  tree: ['button'],
  'remote-pad': ['button'],
  'suggest-input': ['input'],
  lightbox: ['dialog-title', 'dialog-close', 'button'],
  'document-list': ['button'],
  'document-tabs': ['tabs', 'tabs-list', 'tabs-trigger', 'button', 'menu-trigger'],
  'checkbox-matrix': [
    'checkbox',
    ...CHECKBOX_INNER,
    'table',
    'table-header',
    'table-body',
    'table-row',
    'table-head',
    'table-cell',
  ],
}

/** Props a part needs to render at all. Keyed by slot; an unlisted part renders with none. */
const PART_PROPS: Record<string, Record<string, unknown>> = {
  'field-error': { match: true },
  avatar: { name: 'Ada Lovelace' },
  'avatar-stack': {
    label: 'Assignees',
    people: [{ name: 'Ada Lovelace' }, { name: 'Alan Turing' }],
    max: 1,
  },
  'entity-title': { title: 'Acme' },
  'entity-chip': { label: 'Acme' },
  photo: { alt: 'Ada Lovelace', src: undefined },
  'count-badge': { count: 1 },
  'delta-badge': { value: 1, polarity: 'neutral' },
  'tabs-trigger': { value: 'a' },
  'tabs-content': { value: 'a' },
  tooltip: { label: 'x' },
  'menu-group': { label: 'x' },
  'menu-sub': { label: 'x' },
  'menu-radio-item': { value: 'a' },
  num: { value: 1 },
  calendar: { 'aria-label': 'x' },
  'choice-card': { control: createElement('span'), label: 'x' },
  'static-table': { rows: [['x']] },
  'checkbox-matrix': { rows: [], columns: [], 'aria-label': 'x' },
  'swatch-picker': { options: [], 'aria-label': 'x' },
  'quick-picks': { options: [], 'aria-label': 'x' },
  'suggest-input': {
    'aria-label': 'x',
    value: '',
    suggestions: [],
    onValueChange: () => undefined,
  },
  lightbox: {
    label: 'x',
    items: [{ src: 'a.png', alt: 'a' }],
    index: 0,
    onIndexChange: () => undefined,
    open: true,
    onOpenChange: () => undefined,
  },
  belt: { 'aria-label': 'x', stations: [] },
  'change-mark': { change: 'x', label: 'x' },
  'remote-pad': {
    dpad: Object.fromEntries(
      ['up', 'left', 'select', 'right', 'down'].map((key) => [key, { key, label: key }]),
    ),
    onKey: () => undefined,
    'aria-label': 'x',
  },
  'virtual-list': { count: 0, estimateSize: () => 32, getItemKey: (i: number) => i },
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

const componentEntries = (exports: Record<string, unknown>): [string, PartComponent][] =>
  Object.entries(exports).flatMap(([name, value]) =>
    /^[A-Z]/.test(name) && typeof value === 'function' ? [[name, value as PartComponent]] : [],
  )

/**
 * The parts a module says it has, by name, each with the `data-slot` its element carries. `uiSdk` when
 * `<name>Parts` is an object; without that export the `SLOTS` entry is the list.
 */
function partsOf(mod: PrimitiveModule): { uiSdk: boolean; slots: ReadonlyMap<string, string> } {
  const camel = mod.name.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase())
  const parts = mod.exports[`${camel}Parts`]
  if (typeof parts === 'object' && parts !== null && !Array.isArray(parts)) {
    return { uiSdk: true, slots: new Map(Object.entries(parts as Record<string, string>)) }
  }
  return { uiSdk: false, slots: new Map((mod.slots ?? []).map((slot) => [slot, slot])) }
}

/**
 * The element a part renders: by its `data-slot`, or on UI SDK by its `data-name`. A plain element
 * of basalt's own in a UI SDK module may carry its name as the slot.
 */
const markedElement = (doc: Document, part: string, uiSdk: boolean): Element | null =>
  (uiSdk ? doc.querySelector(`[data-name="${part}"]`) : null) ??
  doc.querySelector(`[data-slot="${part}"]`)

/**
 * The part an element says it is: its `data-name`, else its `data-slot`. An element with no name
 * in a UI SDK module is the library's own (a backdrop, a thumb), so it names none.
 */
const nameOfElement = (el: Element, uiSdk: boolean): string | null =>
  el.getAttribute('data-name') ?? (uiSdk ? null : el.getAttribute('data-slot'))

/** On UI SDK, the slot `<name>Parts` states is the one the element carries, and `SLOTS` lists it. */
function slotViolations(
  mod: PrimitiveModule,
  label: string,
  rendered: Element | null,
  slot: string | undefined,
  uiSdk: boolean,
): string[] {
  if (!uiSdk || rendered === null || slot === undefined) return []
  const actual = rendered.getAttribute('data-slot')
  return [
    ...(actual === slot ? [] : [`${label}: its data-slot is "${actual}", not "${slot}"`]),
    ...(mod.slots?.includes(slot) === true
      ? []
      : [`${label}: data-slot "${slot}" is not listed in SLOTS.${mod.name}`]),
  ]
}

/** What a part renders inside: nothing by default, or a provider a check puts around it. */
export type Wrap = (node: ReactElement) => ReactElement
const unwrapped: Wrap = (node) => node

/** One part as an element: children `x`, wrapped in its parent when Base UI needs one. */
function partElement(
  Part: PartComponent,
  slot: string,
  bare: boolean,
  closed = false,
  wrap: Wrap = unwrapped,
): ReactElement {
  const props = PART_PROPS[slot] ?? {}
  const node =
    bare || NO_TEXT.has(slot) ? createElement(Part, props) : createElement(Part, props, 'x')
  const Parent = closed ? (overlayAncestry(false)[slot] ?? PARENTS[slot]) : PARENTS[slot]
  return wrap(Parent === undefined ? node : createElement(Parent, null, node))
}

/**
 * A part on a void element (`<input>`) refuses children, so it renders bare. The returned element
 * is the document body, so a portalled popup is found too.
 */
function renderPart(
  Part: PartComponent,
  slot: string,
  wrap: Wrap,
): { container: HTMLElement; bare: boolean } {
  try {
    return {
      container: render(partElement(Part, slot, false, false, wrap)).baseElement,
      bare: false,
    }
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes('void element')) throw error
    cleanup()
    return {
      container: render(partElement(Part, slot, true, false, wrap)).baseElement,
      bare: true,
    }
  }
}

/** The recoverable hydration errors React reports hydrating `element` over its own server HTML. */
export async function hydrationErrors(element: () => ReactElement): Promise<number> {
  const container = document.createElement('div')
  container.innerHTML = renderToString(element())
  document.body.append(container)
  let errors = 0
  let root: ReturnType<typeof hydrateRoot> | undefined
  await act(async () => {
    root = hydrateRoot(container, element(), {
      onRecoverableError: () => (errors += 1),
    })
  })
  await act(async () => root?.unmount())
  container.remove()
  return errors
}

/**
 * Every contract violation of one module, empty when it conforms. `wrap` renders each part inside a
 * provider (a `BasaltProvider` with no router); by default a part renders with none.
 */
export async function checkPrimitive(
  mod: PrimitiveModule,
  wrap: Wrap = unwrapped,
): Promise<string[]> {
  const violations: string[] = []
  const parts = componentEntries(mod.exports)
  if (parts.length === 0) return [`${mod.name}: exports no component`]
  if (mod.slots === undefined) violations.push(`${mod.name}: missing from SLOTS`)
  const exported = new Set(parts.map(([exportName]) => kebab(exportName)))
  const { uiSdk, slots } = partsOf(mod)
  for (const part of slots.keys()) {
    if (!exported.has(part)) violations.push(`${mod.name}: SLOTS lists "${part}", not exported`)
  }
  const mark = uiSdk ? 'data-name' : 'data-slot'
  // Every part name the listed parts write; a rootless root renders another module's, so it is not one.
  const written = new Set<string>()
  for (const [exportName, Part] of parts) {
    const slot = kebab(exportName)
    const label = `${mod.name}.${exportName}`
    try {
      const { container, bare } = renderPart(Part, slot, wrap)
      // A popup is portalled out of the container, so the lookup spans the document.
      const rendered = markedElement(container.ownerDocument, slot, uiSdk)
      if (!ROOTLESS.has(slot)) {
        if (rendered === null)
          violations.push(`${label}: renders no element with ${mark}="${slot}"`)
        if (mod.slots !== undefined && !slots.has(slot)) {
          violations.push(`${label}: ${mark} "${slot}" is not listed in SLOTS.${mod.name}`)
        }
        violations.push(...slotViolations(mod, label, rendered, slots.get(slot), uiSdk))
      }
      if (slots.has(slot)) {
        for (const el of container.ownerDocument.querySelectorAll('[data-slot], [data-name]')) {
          const name = nameOfElement(el, uiSdk)
          if (name !== null) written.add(name)
        }
      }
      cleanup()
      const errors = await hydrationErrors(() => partElement(Part, slot, bare, false, wrap))
      if (errors > 0) violations.push(`${label}: ${errors} recoverable hydration error(s)`)
      if (slot in overlayAncestry(false)) {
        const closedErrors = await hydrationErrors(() => partElement(Part, slot, bare, true, wrap))
        if (closedErrors > 0) {
          violations.push(`${label}: ${closedErrors} recoverable hydration error(s) closed`)
        }
      }
    } catch (error) {
      cleanup()
      violations.push(`${label}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const allowed = new Set([...slots.keys(), ...(COMPOSED[mod.name] ?? [])])
  if (mod.slots !== undefined) {
    for (const slot of [...written].filter((slot) => !allowed.has(slot))) {
      violations.push(`${mod.name}: writes ${mark} "${slot}", not listed in SLOTS.${mod.name}`)
    }
  }
  return violations
}
