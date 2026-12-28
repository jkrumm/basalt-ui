/**
 * `basalt/old-anatomy`: app code that reads a part by the anatomy it had on Base UI. The parts move to
 * UI SDK group by group (`docs/research/ui-sdk-map.md`, "How a group moves"), and UI SDK owns the
 * `data-slot` and the state attributes of what it renders, so a class or a selector on an old name
 * matches nothing and fails nothing.
 *
 * - `part-slot`: `data-slot` passed to a part imported from `basalt-ui`. The slot is the part's: UI SDK
 *   drops a passed one, and any other part loses the name its own styles and tests select.
 * - `meter-strip`: a segments or parts meter is `data-name="meter"`; `data-slot="meter"` is UI SDK's scale root, which a selector on the old name also matches.
 *
 * A group adds one form with `oldNames({ slots, states, … })`.
 *
 * Known limits: a `data-slot` in a spread, a part of your own that wraps a basalt part, a part imported
 * under a namespace (`import * as B`), `dataset.panelOpen` and a name built from pieces are not read.
 */
import type { Node, Visitor } from '../../factory'
import type { AstForm } from '../../rule-table'
import { defineRules } from '../../rule-table'
import { basaltImports, child, nameOf, stringOf, templateQuasis } from '../../ast'

const partSlot: AstForm = {
  id: 'part-slot',
  fix: 'Mark the part with an attribute of your own (data-testid, data-<app>-<name>): its data-slot belongs to the part',
  next: 'Wrap the part in an element of your own and put the data-slot there',
  fixture: 'old-anatomy/part-slot.tsx',
  detect: ({ report }): Visitor => {
    const parts = new Set<string>()
    return {
      ImportDeclaration(node) {
        for (const { local } of basaltImports(node)) parts.add(local)
      },
      JSXAttribute(node) {
        if (nameOf(child(node, 'name')) !== 'data-slot') return
        const opening = node['parent'] as Node | undefined
        if (opening?.type !== 'JSXOpeningElement') return
        const tag = nameOf(child(opening, 'name'))
        if (tag !== undefined && parts.has(tag)) report(node, `data-slot on <${tag}>`)
      },
    }
  },
}

/**
 * The segments and parts meters are basalt's own marks, so `data-name`. A selector on `data-slot="meter"` also matches a
 * scale meter, so a read of a scale warns too: point it at `data-name` only where it means a strip.
 */
const meterStrip: AstForm = oldNames({
  id: 'meter-strip',
  slots: ['meter'],
  fix: 'A segments or parts meter is marked data-name="meter" now; data-slot="meter" is the scale root',
  next: 'Select [data-name="meter"][data-form="parts"] (or data-form="segments") for a strip',
  fixture: 'old-anatomy/meter-strip.tsx',
})

/**
 * The `Select`, `Combobox`, menu and popover moves: their triggers mark an open popup `data-open`,
 * no longer `data-popup-open`. An info hint still writes the old name, so only a string that names one
 * of those triggers, and a class on `SelectTrigger`, `ComboboxTrigger`, `MenuTrigger`, `MenuSub`,
 * `ContextMenuTrigger` or `PopoverTrigger` itself, are read.
 */
const selectOpen: AstForm = {
  id: 'select-open',
  fix: 'Read data-open on the trigger of a Select, Combobox, Menu, ContextMenu or Popover: it no longer writes data-popup-open',
  next: 'Style the open state from the value the part reports to onOpenChange',
  fixture: 'old-anatomy/select-open.tsx',
  detect: ({ report }): Visitor => {
    const triggers = new Set<string>()
    // a whole slot name: an app's own `dropdown-menu-trigger` did not move
    const both =
      /(?<![\w-])(?:select|combobox|context-menu|menu|popover)-(?:trigger|sub)(?![\w-])[^,{]*data-(?:\[)?popup-open/
    const named = new Set([
      'SelectTrigger',
      'ComboboxTrigger',
      'MenuTrigger',
      'MenuSub',
      'ContextMenuTrigger',
      'PopoverTrigger',
    ])
    const read = (node: Node, text: string): void => {
      if (both.test(text)) report(node, 'data-popup-open on a moved trigger')
    }
    return {
      ImportDeclaration(node) {
        for (const { name, local } of basaltImports(node)) {
          if (named.has(name)) triggers.add(local)
        }
      },
      Literal: (node) => read(node, stringOf(node) ?? ''),
      TemplateLiteral: (node) => read(node, templateQuasis(node).join(' ')),
      JSXAttribute(node) {
        if (nameOf(child(node, 'name')) !== 'className') return
        const opening = node['parent'] as Node | undefined
        if (opening?.type !== 'JSXOpeningElement') return
        const tag = nameOf(child(opening, 'name'))
        if (tag === undefined || !triggers.has(tag)) return
        const value = child(node, 'value')
        if (value !== undefined && /data-(?:\[)?popup-open/.test(stringOf(value) ?? '')) {
          report(node, 'data-popup-open on a moved trigger')
        }
      },
    }
  },
}

/** Popover and Tooltip on UI SDK: the tooltip's slot is UI SDK's. */
const popups = oldNames({
  id: 'popups',
  slots: ['tooltip'],
  fix: 'A tooltip is data-slot="tooltip-content" now',
  next: 'Mark the element with an attribute of your own and select that',
  fixture: 'old-anatomy/popups.tsx',
})

/** Menu and context menu on UI SDK. */
const menus = oldNames({
  id: 'menus',
  slots: ['menu-sub', 'context-menu-content'],
  fix: 'Select data-name="menu-sub" or data-name="context-menu-content": UI SDK gives them the slots "menu-trigger" and "menu-content"',
  next: 'Mark the element with an attribute of your own and select that',
  fixture: 'old-anatomy/menus.tsx',
})

/** The names one group's move retires. */
export type OldNames = Pick<AstForm, 'id' | 'fix' | 'next' | 'fixture'> & {
  /** Old `data-slot` values (`tabs-trigger`). */
  readonly slots?: readonly string[]
  /** Old state attributes, without `data-` (`panel-open`). */
  readonly states?: readonly string[]
  /** Old CSS variables, without `--` (`toast-offset-y`). */
  readonly vars?: readonly string[]
  /** Old attributes an app wrote on its own elements, without `data-`: read as JSX attributes too. */
  readonly marks?: readonly string[]
}

/**
 * A group's form: its old names in a class string (`data-[slot=tabs-trigger]:`,
 * `group-data-panel-open:`) or a selector string (`[data-slot="tabs-trigger"]`, `[data-panel-open]`),
 * wherever the string stands. A name is read whole: `tabs-trigger` is not found in `tabs-trigger-icon`.
 */
export function oldNames({
  slots = [],
  states = [],
  vars = [],
  marks = [],
  ...form
}: OldNames): AstForm {
  const patterns = [
    ...(slots.length > 0 ? [`data-\\[?slot[~|^$*]?=\\\\?['"]?(?:${slots.join('|')})`] : []),
    ...(states.length > 0 ? [`data-\\[?(?:${states.join('|')})`] : []),
    ...(vars.length > 0 ? [`--(?:${vars.join('|')})`] : []),
  ]
  const old = new RegExp(`(?:${patterns.join('|')})(?![\\w-])`)
  return {
    ...form,
    detect: ({ report }): Visitor => {
      const read = (node: Node, text: string): void => {
        const found = old.exec(text)?.[0]
        if (found !== undefined) report(node, found.replace(/[[\]'"\\]/g, ''))
      }
      return {
        Literal: (node) => read(node, stringOf(node) ?? ''),
        TemplateLiteral: (node) => read(node, templateQuasis(node).join(' ')),
        JSXAttribute: (node) => {
          const attribute = (node as { name?: { name?: unknown } }).name?.name
          if (typeof attribute !== 'string') return
          if (marks.some((mark) => attribute === `data-${mark}`)) report(node, attribute)
        },
      }
    },
  }
}

const toast = oldNames({
  id: 'toast',
  slots: ['toast-viewport'],
  states: ['limited'],
  vars: ['toast-offset-y', 'toast-frontmost-height', 'toast-swipe-movement-[xy]'],
  fix: 'The stack is data-slot="toast-region"; --toast-offset, --toast-front-height and --toast-swipe-x/-y are the variables; data-limited is gone',
  next: 'Select your own attribute (data-testid) on the part instead of its slot',
  fixture: 'old-anatomy/toast.tsx',
})

const buttons = oldNames({
  id: 'buttons',
  slots: ['copy-button', 'pressable', 'segmented-item'],
  fix: 'Select data-name="<part>": UI SDK gives a copy button and a pressable the slot "button" and a segmented item "toggle"',
  next: 'Mark the element with an attribute of your own',
  fixture: 'old-anatomy/buttons.tsx',
})

/** Tabs, Accordion and Collapsible on UI SDK. */
const disclosure = oldNames({
  id: 'disclosure',
  slots: ['tabs-trigger', 'tabs-content', 'accordion-content', 'collapsible-content'],
  states: ['panel-open'],
  fix: 'Read the new name: tabs-tab, tabs-panel, accordion-panel, collapsible-panel, and data-open where the trigger had data-panel-open',
  next: 'Mark the element with an attribute of your own and select that',
  fixture: 'old-anatomy/disclosure.tsx',
})

/** The choice controls on UI SDK: the two groups that had a slot of their own take UI SDK's. */
const choiceControls = oldNames({
  id: 'choice-controls',
  slots: ['quick-picks', 'swatch-picker'],
  fix: 'Select data-name="quick-picks" or data-name="swatch-picker": both are a UI SDK radio group, so data-slot is "radio-group"',
  next: 'Mark the element with an attribute of your own',
  fixture: 'old-anatomy/choice-controls.tsx',
})

/** Combobox, Autocomplete, the searchable Select, ModelPicker and the palette on UI SDK. */
const combobox = oldNames({
  id: 'combobox',
  slots: [
    'option-row',
    'option-create',
    'option-group',
    'option-group-label',
    'option-list',
    'select-search',
    'model-picker',
    'model-picker-content',
  ],
  fix: 'A list row is data-slot="combobox-item" ("autocomplete-item" in an Autocomplete and the palette); every other name is a data-name now',
  next: 'Mark the element with an attribute of your own and select that',
  fixture: 'old-anatomy/combobox.tsx',
})

/** Field, Fieldset, NumberField and OneTimeCode on UI SDK: the slots that are UI SDK's now. */
const fields = oldNames({
  id: 'fields',
  slots: [
    'fieldset',
    'fieldset-legend',
    'number-field',
    'number-field-control',
    'number-field-decrement',
    'number-field-increment',
    'one-time-code',
    'one-time-code-input',
    'one-time-code-group',
    'one-time-code-slot',
  ],
  fix: 'UI SDK names them: field-set, field-legend, number-input(-control|-decrement|-increment), otp-input(-control|-group|-slot)',
  next: 'Mark the element with an attribute of your own and select that',
  fixture: 'old-anatomy/fields.tsx',
})

/** Sheet and the phone tray on UI SDK's drawer. */
const drawer = oldNames({
  id: 'drawer',
  slots: ['sheet-content', 'sheet-trigger', 'sheet-title', 'sheet-close', 'shell-phone-sheet'],
  states: [
    'swiping',
    'swipe-direction',
    'swipe-dismiss',
    'base-ui-swipe-ignore',
    'nested-drawer-open',
    'nested-drawer-swiping',
  ],
  marks: ['base-ui-swipe-ignore'],
  vars: [
    'drawer-snap-point-offset',
    'drawer-swipe-movement-[xy]',
    'drawer-swipe-progress',
    'drawer-swipe-strength',
    'drawer-height',
    'drawer-frontmost-height',
    'drawer-keyboard-inset',
    'nested-drawers',
  ],
  fix: 'Select data-name="sheet-<part>" (data-slot is "drawer-<part>" now); a drag is data-dragging, the edge is data-side, and UI SDK moves the sheet itself',
  next: 'Mark the element with an attribute of your own and select that',
  fixture: 'old-anatomy/drawer.tsx',
})

/** Dialog, AlertDialog and Lightbox on UI SDK: the viewer's slot, and the alert's own close, title and description. */
const dialogs = oldNames({
  id: 'dialogs',
  slots: ['lightbox'],
  fix: 'The viewer is data-name="lightbox"; its data-slot is "dialog-content" now',
  next: 'Mark the element with an attribute of your own and select that',
  fixture: 'old-anatomy/dialogs.tsx',
})

/** A selector that reaches `dialog-close` through an alert: the alert's close is `alert-dialog-close`. */
const alertClose: AstForm = {
  id: 'alert-close',
  fix: 'Inside an alert dialog the close, title and description are data-slot="alert-dialog-close", "alert-dialog-title" and "alert-dialog-description"',
  next: 'Mark the button with an attribute of your own and select that',
  fixture: 'old-anatomy/alert-close.tsx',
  detect: ({ report }): Visitor => {
    const old =
      /slot=\\?['"]?alert-dialog-content[^,{]*?data-(?:\[)?slot[~|^$*]?=\\?['"]?(?<![\w-])dialog-(?:close|title|description)(?![\w-])/
    const read = (node: Node, text: string): void => {
      if (old.test(text)) report(node, 'dialog-close inside an alert dialog')
    }
    return {
      Literal: (node) => read(node, stringOf(node) ?? ''),
      TemplateLiteral: (node) => read(node, templateQuasis(node).join(' ')),
    }
  },
}

export const oldAnatomyRules = defineRules({
  'old-anatomy': {
    family: 'structure',
    profiles: ['bridge', 'parts', 'app', 'repo', 'site'],
    // An owned copy of a primitive writes the slots, its parts' own included.
    zonesOff: ['ejected', 'seed', 'vendored'],
    grace: true,
    defect:
      'UI SDK spike (docs/research/ui-sdk-map.md): a data-slot passed to a moved part was dropped without a word, and the app tests and classes that read the old names matched nothing',
    forms: [
      partSlot,
      meterStrip,
      toast,
      buttons,
      disclosure,
      selectOpen,
      choiceControls,
      combobox,
      fields,
      menus,
      popups,
      drawer,
      dialogs,
      alertClose,
    ],
  },
})
