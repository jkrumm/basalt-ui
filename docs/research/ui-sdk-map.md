# UI SDK map: what moving off Base UI changes, per entry

A register, not a one-time study: every later `@ui-sdk/react` version is read against this page.

**Read on:** `@ui-sdk/react` and `@ui-sdk/core` **0.1.0-beta.26** (published 2026-12-18; `latest` and `beta` on 2026-12-26), `@base-ui/react` **1.10.0** (basalt pins `~1.9.0`), basalt-ui at `f262fb67`, 2026-12-26.

The rebuild is decided (the owner, 2026-12-25); this page sets its order and cut. An exact pin of the beta is acceptable: the owner's apps are the only consumers. Earlier measurements: [ui-sdk-spike.md](ui-sdk-spike.md). Sources for the UI SDK column: the docs shipped in the package (`node_modules/@ui-sdk/react/docs`) and shadcn's port ([shadcn-ui/ui#12942](https://github.com/shadcn-ui/ui/pull/12942), `skills/shadcn/rules/ui-sdk.md`). Nothing of it is copied here.

## What changes everywhere

- **`data-slot` belongs to UI SDK.** A slot basalt passes is dropped where the part has its own. basalt's own marks move to another attribute (`data-name`), and `SLOTS`, the part lint, the tests and app CSS take the new names.
- **No portal, no positioner.** Popups go to the top layer. `core/popup-position.ts`, the positioner classes and `z-overlay` on popups go once the last popup group has moved.
- **A modal popup covers anything outside the top layer.** The toast viewport needs `bindPersistentLayer` (or `persistentElements`) before the first modal UI SDK part ships.
- **Props are UI SDK's.** `children` and `className` may be functions of state and an explicit `undefined` is refused under `exactOptionalPropertyTypes`, so basalt's `Base*.Props` types change.
- **Parts of one root come from one library.** A family moves whole, with every basalt part that renders inside it.
- **`@ui-sdk/core/layer.css`** loads first in the stylesheet (`@layer ui-sdk;`), or server-rendered popups show before hydration.
- State attributes are mostly the same words (`data-highlighted`, `data-disabled`, `data-starting-style`, `data-ending-style`, `data-side`), and so are `--anchor-width`, `--available-width`, `--available-height` and the two panel heights.

## Entries

The list is `rg -o -N -I "@base-ui/react/[a-z-]+" packages/basalt-ui/src | sort -u` (34 lines). "Parts" are files under `packages/basalt-ui/src`. The test column names the tests that read that family's slots or state attributes (`rg` over `*.test.*`): an upper bound, since a test that reads only an unchanged name keeps passing. `ui/x` is `src/ui/x.test.*`; `browser/` and `layout/` are under `tests/`.

| `@base-ui/react/` | basalt parts on it                                                      | UI SDK counterpart                                  | Changes for an app                                                                                                                                                                                       | basalt code that can go                                                                                                                                                                 | Tests reading the old anatomy                                                                                                               |
| ----------------- | ----------------------------------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| accordion         | ui/accordion                                                            | `accordion`                                         | slot `accordion-content` to `accordion-panel`; `data-panel-open` on the trigger to `data-open`; item values are strings; `collapsible` prop                                                              | none beyond the class variants                                                                                                                                                          | ui/accordion, browser/ui-disclose, page/section, ai/part-view, layout/mail-list                                                             |
| alert-dialog      | ui/dialog                                                               | `alert-dialog`                                      | no viewport part; `DialogClose`, title and description inside it must be the alert's own; `createConfirm()` exists                                                                                       | the alert viewport wrapper                                                                                                                                                              | ui/dialog, ui/confirm-dialog, table/parts/action-confirm, browser/ui-dialogs                                                                |
| autocomplete      | ui/combobox                                                             | `autocomplete`                                      | value is the typed text; no `inline`; status, empty and arrow parts                                                                                                                                      | the hidden-button relabel and the aria-hidden take-back (`core/list/popup.tsx`)                                                                                                         | ui/combobox, browser/ui-select, browser/ui-groups                                                                                           |
| button            | ui/button, ui/copy-button, ui/password-input, ui/tag-input              | `button`                                            | no `nativeButton`; a `render` element keeps its semantics, so links need no extra prop; `data-pending`                                                                                                   | the link and `nativeButton` handling (`page/page-bar.tsx`)                                                                                                                              | controls/toggle-slot.graph, lint import-boundary                                                                                            |
| checkbox          | ui/checkbox, ui/checkbox-matrix                                         | `checkbox`                                          | no `indeterminate` prop: `checked="indeterminate"`; part slot `checkbox-indicator`                                                                                                                       | the indeterminate prop plumbing                                                                                                                                                         | ui/checkbox, browser/ui-form-parts                                                                                                          |
| checkbox-group    | ui/checkbox                                                             | `CheckboxGroup` in `checkbox`                       | `allValues` and `parent` as before by name                                                                                                                                                               | none                                                                                                                                                                                    | ui/checkbox, browser/ui-form-parts                                                                                                          |
| collapsible       | ui/collapsible                                                          | `collapsible`                                       | slot `collapsible-content` to `collapsible-panel`; `data-panel-open` to `data-open`                                                                                                                      | none beyond the class variants                                                                                                                                                          | ui/collapsible, page/toast-host, browser/ui-disclose                                                                                        |
| combobox          | ui/combobox, ui/select, core/list                                       | `combobox`                                          | `inputValue` to `query`; values are strings unless `itemToValue`; no highlight while typing unless `autoHighlight="always"`; `ComboboxChip` needs `value`; rows read `combobox-item`, not `option-row`   | the Escape-clear drop (`keepOnEscape`, `core/list/engine.tsx`) if beta.26 keeps the value; the aria-hidden take-back; the composed create row (`ComboboxCreate`, which does not select) | ui/combobox, ui/select, core/list/engine, shell/commands, controls/control-view, browser/ui-select, layout/controls-*                       |
| dialog            | ui/dialog, ui/lightbox                                                  | `dialog`                                            | `onOpenChange` reasons differ; `presentation` on the root; `aria-modal="true"`; no hidden "Dismiss" buttons; new slots `dialog-backdrop`, `dialog-viewport`                                              | parts of the leave guard (`dismissible`, `onDismissAttempt`); the Dismiss labels in `core/messages/dialogs.ts`                                                                          | ui/dialog, ui/lightbox, ui/confirm-dialog, page/define-overlays, browser/ui-dialogs, ui-popups, ui-sheets, layout/panel-guard, shell-native |
| drawer            | ui/sheet, shell phone nav                                               | `drawer`                                            | slots `sheet-*` become `drawer-*` unless basalt re-marks them; snap points, `side`, `modalAbove`; `data-swiping` to `data-dragging`; drawer CSS variables renamed                                        | the held swipe rest state and controlled-open workarounds in `ui/sheet.tsx`; `ui/overlay-presenter.ts` against `presentation`                                                           | ui/sheet, page/peek, page/panel-guard, table/parts/detail-sheet, browser/ui-sheets, layout/dock, panels, peek, shell-frame                  |
| field             | ui/field                                                                | `field`                                             | slot `field-control` added; `validate` props differ (`match`)                                                                                                                                            | the `<fieldset disabled>` read in `controls/form-field.tsx` if a UI SDK field reads it                                                                                                  | ui/field, controls/form-field, form-row, form-section, form/form, layout/form-field*                                                        |
| fieldset          | ui/field                                                                | `FieldSet`, `FieldLegend`, `FieldGroup` in `field`  | slot `fieldset` to `field-set`, `fieldset-legend` to `field-legend`                                                                                                                                      | none                                                                                                                                                                                    | ui/field, controls/form-row, form-section                                                                                                   |
| form              | ui/field                                                                | none: a native `<form>` with `Field invalid`        | basalt's `Form` `errors` prop needs a basalt implementation                                                                                                                                              | nothing; code is added                                                                                                                                                                  | form/form, ui/field                                                                                                                         |
| input             | ui/input, textarea, smart-input, tag-input, file-upload, password-input | `input`, `textarea`                                 | `data-filled`; `InputClear`, `InputGroup`                                                                                                                                                                | the textarea-as-input cast (`ui/textarea.tsx`) with the native `Textarea`                                                                                                               | ui/field, ui/control-group, ui/tag-input, ui/file-upload, browser/ui-inputs                                                                 |
| internals         | ui/file-upload, ui/tag-input (`useFieldRootContext`)                    | `useFieldControl` from `field` (public)             | none                                                                                                                                                                                                     | the deep import of Base UI internals                                                                                                                                                    | ui/file-upload, ui/tag-input                                                                                                                |
| menu              | ui/menu, ui/context-menu, core menus                                    | `menu` (with `MenuContextTrigger`)                  | `onClick` to `onSelect`; `closeOnClick` to `closeOnSelect`; sub menu in three parts, trigger slot is `menu-trigger`; checkbox items need a string `value`; `anchor` is no ref; `finalFocus` takes no ref | the context-menu root split; parts of the popup position; `destructive`, `shortcut`, pending items are built in. `focusFirstItem` stays: an anchored menu focuses its content           | ui/menu, ui/context-menu, browser/ui-popups, parts, layout/popup-fit, card-menu-search, shell-header-tiers, shell-top-row                   |
| meter             | ui/meter                                                                | `meter`                                             | `value`, `min`, `max`, `format` by the same names                                                                                                                                                        | none; basalt's marks and `parts` stay basalt's                                                                                                                                          | ui/meter, core/frame-tiles, controls/control-view                                                                                           |
| number-field      | ui/number-field                                                         | `number-input`                                      | entry and slot renamed; `onValueCommit`, `largeStep`, scrub area                                                                                                                                         | none                                                                                                                                                                                    | ui/number-field, layout/controls-*, form-field                                                                                              |
| otp-field         | ui/one-time-code                                                        | `otp-input`                                         | `maxLength`, slots by `index`                                                                                                                                                                            | the label workaround for the group name (`ui/one-time-code.tsx:106`), to re-test                                                                                                        | browser/ui-inputs                                                                                                                           |
| popover           | ui/popover, ui/smart-input                                              | `popover`                                           | trigger shows `data-open`, not `data-popup-open`; `anchor`, `finalFocus` by element or selector; `openOnHover`; `modal`                                                                                  | positioner and popup-position classes; the focus-guard skip in `shell/parts/rail-rows.tsx`                                                                                              | ui/popover, ui/date-picker, shell/parts/blocks, rail-rows, browser/ui-popups, layout/shell-chrome, table-display                            |
| progress          | ui/progress                                                             | `progress`                                          | slot names `progress-*`; `data-indeterminate`, `data-complete`                                                                                                                                           | none                                                                                                                                                                                    | ui/progress, layout/table-phone-list                                                                                                        |
| radio             | ui/radio-group, quick-picks, swatch-picker                              | `Radio` in `radio`                                  | `RadioIndicator` part                                                                                                                                                                                    | none                                                                                                                                                                                    | ui/quick-picks, ui/swatch-picker, ui/choice-card, browser/ui-form-parts                                                                     |
| radio-group       | same three                                                              | `RadioGroup` in `radio`                             | `loop`; values are strings                                                                                                                                                                               | none                                                                                                                                                                                    | same as radio                                                                                                                               |
| select            | ui/select                                                               | `select`                                            | `placeholder` on the root; `items` optional; no `{ value: null }` item; values are strings unless `itemToValue`; a searchable select can be `SelectInput` instead of a Combobox                          | the Combobox-based searchable select; the hidden-button relabel; positioner classes                                                                                                     | ui/select, browser/ui-select, ui-sheets, ui-bar, layout/controls-*, cursor, table-rest                                                      |
| separator         | ui/separator                                                            | `separator`                                         | `decorative`                                                                                                                                                                                             | none                                                                                                                                                                                    | ui/separator                                                                                                                                |
| slider            | ui/slider                                                               | `slider`                                            | two thumbs take an array (shadcn's port passes an array even for one); parts `slider-control`, `-track`, `-thumb`                                                                                        | none                                                                                                                                                                                    | browser/ui-range                                                                                                                            |
| switch            | ui/switch                                                               | `switch`                                            | same words; `switch-thumb`                                                                                                                                                                               | none                                                                                                                                                                                    | ui/switch                                                                                                                                   |
| tabs              | ui/tabs                                                                 | `tabs`                                              | `tabs-trigger` to `tabs-tab`, `tabs-content` to `tabs-panel`; `data-active` to `data-selected`; `activation`                                                                                             | the scroll-into-view offset comment and `relative` (`ui/tabs.tsx:108`), to re-test                                                                                                      | ui/tabs, ui/document-tabs, core/object-menu, page/page-bar, table/core/keyboard, cli/shot, layout/context-menus-tour, tree                  |
| toast             | ui/toast, page/toast-host, core/notify                                  | `toast` (`createToaster`, `toast()`, `ToastRegion`) | `toast.add` to `toast()`; no manager or provider; slot `toast-viewport` to `toast-region`; `--toast-offset-y` to `--toast-offset`                                                                        | the two aria-hidden undos (`ui/toast.tsx:103,161`); the manager seam between `notify` and the host                                                                                      | ui/toast, page/toast-host, browser/ui-dialogs, parts, layout/toast-viewport                                                                 |
| toggle            | ui/segmented                                                            | `toggle` or `segmented-control`                     | `segmented-control` marks `data-checked`, not `data-pressed`; `deselectable={false}`                                                                                                                     | the keep-one-pressed logic                                                                                                                                                              | ui/segmented, controls/card-controls, view-tabs, layout/fit-labels, controls-view                                                           |
| toggle-group      | ui/segmented                                                            | `ToggleGroup` in `toggle`                           | values are strings                                                                                                                                                                                       | the scroll-to-selected comment to re-test                                                                                                                                               | same as toggle                                                                                                                              |
| toolbar           | ui/toolbar                                                              | `toolbar`                                           | adds `toolbar-link`, `toolbar-input`                                                                                                                                                                     | none                                                                                                                                                                                    | ui/toolbar, browser/ui-bar                                                                                                                  |
| tooltip           | ui/tooltip, core/rich-tooltip                                           | `tooltip`                                           | slot `tooltip` becomes `tooltip-content`; no provider; `toggleable`, `shortcut`                                                                                                                          | the group timeout copy (`core/rich-tooltip.tsx:23`), to re-test; positioner classes                                                                                                     | ui/tooltip, tooltip.touch, rich-tooltip, core/tip-group, cards/kanban-card, shell/app-shell, layout/document-tabs, browser/ui-popups        |
| use-render        | ui/card, ui/context-menu, charts/parts/chart-card-frame                 | `renderElement`, `mergeProps` in `primitive`        | none                                                                                                                                                                                                     | none (swap the import; `charts/` must not pull React UI code)                                                                                                                           | charts/parts/chart-card, ui/context-menu                                                                                                    |

Across every family, `core/provider.closure`, `core/base-ui-seam`, `base-ui-reach`, `cli/sync/sibling`, `vite/basalt.fixtures`, `peer-table` and the two layering tests name `@base-ui/react` and change with the dependency. The spikes measured the failures for the three ported parts: see [ui-sdk-spike.md](ui-sdk-spike.md).

## Bytes

### Library entries, gzip B

Vite 8.3.8 production build of `export * as … from` each entry, peers bundled, minus React's `createRoot` baseline (77521 B), the measure of the first spike (`scripts/check-budgets/ui-bundle.ts`). **First** is the entry chunk and its static imports, **whole** adds the lazy chunks. Base UI 1.10.0, UI SDK 0.1.0-beta.26, React 19.3.1, Bun 1.5.0. Command, with the script below saved as `packages/basalt-ui/scripts/ui-sdk-map-measure.ts` and both libraries installed: `bun scripts/ui-sdk-map-measure.ts`.

| Group                                | Base UI first | Base UI whole | UI SDK first | UI SDK whole | Delta first     | Delta whole |
| ------------------------------------ | ------------- | ------------- | ------------ | ------------ | --------------- | ----------- |
| select                               | 58401         | 58401         | 70782        | 88128        | +12381 (+21 %)  | +29727      |
| combobox + autocomplete              | 59034         | 59034         | 81262        | 98628        | +22228 (+38 %)  | +39594      |
| menu + context menu                  | 67184         | 67184         | 60353        | 78047        | −6831 (−10 %)   | +10863      |
| popover + tooltip                    | 48707         | 48707         | 51380        | 68733        | +2673 (+5 %)    | +20026      |
| drawer                               | 40802         | 40802         | 49364        | 64965        | +8562 (+21 %)   | +24163      |
| tabs + accordion                     | 16925         | 16925         | 31741        | 31741        | +14816 (+88 %)  | +14816      |
| form fields                          | 42906         | 42906         | 58906        | 59429        | +16000 (+37 %)  | +16523      |
| toast                                | 28055         | 28055         | 34212        | 34212        | +6157 (+22 %)   | +6157       |
| button, toggle, toolbar, collapsible | 14207         | 14207         | 30272        | 30795        | +16065 (+113 %) | +16588      |
| meter, progress, separator           | 4252          | 4252          | 15093        | 15093        | +10841 (+255 %) | +10841      |
| dialog + alert dialog                | 25466         | 25466         | 45590        | 62391        | +20124 (+79 %)  | +36925      |
| every group together                 | 176181        | 176181        | 183492       | 198937       | +7311 (+4 %)    | +22756      |

"Form fields" is field, fieldset, form, input, checkbox, checkbox-group, radio, radio-group, switch, slider, number-field and otp-field on the Base UI side, and field, input, checkbox, radio, switch, slider, number-input and otp-input on the other.

- The shared UI SDK foundation is paid once: every group together is +4 % first load, one small group alone far more. A half-moved package pays for two foundations.
- Dialog's whole cost is what beta.25's was (61767 B for dialog and alert dialog then, 62391 B now), but beta.26 loads part of it lazily: 45590 B on first load.
- The second spike's "Select −8.7 kB" compares basalt's whole `Select` module (list engine, search, sheet, messages) with bare UI SDK parts. Library against library, Select is **larger** on UI SDK. A port saves bytes only where it deletes basalt code.
- These rows are the libraries alone. A basalt module's own budget moves less, and is measured when the group moves.

### While both libraries are in the package (Select moved)

The app's own production build, run twice: as it is, and with `@base-ui/react/select` answered by the UI SDK entry through a Vite alias (`export const Select = { ...lib }`). Bytes only: the swapped build does not run. Argo: `d6ae05e96`, basalt-ui 3.59.0, Base UI 1.9.0, UI SDK beta.26, Vite 8.4.2, `SWAP=select:Select bunx vite build` with a config that adds the alias. Site: `apps/marketing` at `f262fb67`, Base UI 1.10.0, Astro 7.5.0, `bun scripts/facts.ts && SWAP=select:Select bunx astro build` the same way (the server render gets a stub for the missing part names). JS, gzip B.

| App                         | What is counted                                           | Today    | Select moved | Delta                        |
| --------------------------- | --------------------------------------------------------- | -------- | ------------ | ---------------------------- |
| Argo                        | entry's first load                                        | 319154   | 319073       | −81 (noise: no Select in it) |
| Argo                        | each page that uses it, beyond the entry (19 of 29 pages) | per page | per page     | +52010 to +52073             |
| basalt-ui.com `/`           | scripts and `load` / `only` islands                       | 517178   | 571170       | +53992                       |
| basalt-ui.com `/`           | every island                                              | 566124   | 620124       | +54000                       |
| basalt-ui.com `/components` | every island (none on first load)                         | 294554   | 348510       | +53956                       |

The other groups moved alone, for the order: in Argo each using page pays +61.6 to +62.0 kB for Combobox (19 pages), +39.2 to +42.1 kB for Menu (26) and +38.5 to +38.6 kB for Dialog (22), with the entry's first load unchanged (±100 B) for each; on the home page they add 62.9, 41.1 and 38.0 kB. So one moved group costs a using page about 40 to 60 kB until the Base UI floating code leaves too.

### The measure script

```ts
import { bundleSource, base0Gzip } from './check-budgets/ui-bundle'
import { gzipBytes } from './check-budgets/provider-v3'

const lib = (spec: string, i: number) => `export * as m${i} from '${spec}'`
const src = (ns: string, names: string[]) => names.map((n, i) => lib(`${ns}/${n}`, i)).join('\n')
const groups: Record<string, [string[], string[]]> = {
  select: [['select'], ['select']],
  'combobox + autocomplete': [
    ['combobox', 'autocomplete'],
    ['combobox', 'autocomplete'],
  ],
  'menu + context menu': [['menu', 'context-menu'], ['menu']],
  'popover + tooltip': [
    ['popover', 'tooltip'],
    ['popover', 'tooltip'],
  ],
  drawer: [['drawer'], ['drawer']],
  'tabs + accordion': [
    ['tabs', 'accordion'],
    ['tabs', 'accordion'],
  ],
  'form fields': [
    [
      'field',
      'fieldset',
      'form',
      'input',
      'checkbox',
      'checkbox-group',
      'radio',
      'radio-group',
      'switch',
      'slider',
      'number-field',
      'otp-field',
    ],
    ['field', 'input', 'checkbox', 'radio', 'switch', 'slider', 'number-input', 'otp-input'],
  ],
  toast: [['toast'], ['toast']],
  'button, toggle, toolbar, collapsible': [
    ['button', 'toggle', 'toggle-group', 'toolbar', 'collapsible'],
    ['button', 'toggle', 'toolbar', 'collapsible'],
  ],
  'meter, progress, separator': [
    ['meter', 'progress', 'separator'],
    ['meter', 'progress', 'separator'],
  ],
  'dialog + alert dialog': [
    ['dialog', 'alert-dialog'],
    ['dialog', 'alert-dialog'],
  ],
}
const all = (side: 0 | 1) => [...new Set(Object.values(groups).flatMap((g) => g[side]))]
groups['every group together'] = [all(0), all(1)]

const base0 = await base0Gzip()
async function measure(source: string) {
  const { chunks } = await bundleSource(source)
  const byName = new Map(chunks.map((c) => [c.fileName, c]))
  const first = new Set<string>()
  const walk = (name: string) => {
    const chunk = byName.get(name)
    if (chunk === undefined || first.has(name)) return
    first.add(name)
    chunk.imports.forEach(walk)
  }
  chunks.filter((c) => c.isEntry).forEach((c) => walk(c.fileName))
  const gz = (names: Iterable<string>) =>
    gzipBytes({ chunks: [...names].map((n) => byName.get(n)!), graph: [] })
  return { first: gz(first) - base0, whole: gz(byName.keys()) - base0, chunks: chunks.length }
}
for (const [name, [base, sdk]] of Object.entries(groups)) {
  const b = await measure(src('@base-ui/react', base))
  const s = await measure(src('@ui-sdk/react', sdk))
  console.log(
    `| ${name} | ${b.first} | ${b.whole} | ${s.first} | ${s.whole} | ${s.first - b.first} | ${s.whole - b.whole} |`,
  )
}
console.log('base0', base0)
```

## Frictions to remove with the move

| Friction                                                                                                     | Source                                                                          | Remedy                                                                                                            |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| A combobox's two hidden buttons are hard-coded "Dismiss" in English and relabelled by hand                   | `core/list/popup.tsx:20`                                                        | migration entry (the message keys go); delete the relabel                                                         |
| Base UI marks the page `aria-hidden` while a list is open (axe `aria-hidden-focus`)                          | `core/list/popup.tsx:46`, `ui-select.browser.test.ts` excludes the focus guards | delete the take-back and the exclusion                                                                            |
| Escape clears a closed combobox                                                                              | `core/list/engine.tsx:345`, `ui/combobox.tsx:252`                               | test on beta.26; keep the prop only if it still clears                                                            |
| A toast under a modal popup is covered                                                                       | first spike, `ui-dialogs` 4 failures                                            | basalt's toast host binds itself as a persistent layer; no app prop                                               |
| A passed `data-slot` is silently dropped                                                                     | first spike                                                                     | lint rule: `data-slot` on a basalt part                                                                           |
| App tests select `toast`, `toast-title`, `tooltip`, `sheet-content`, `sheet-close` and `[data-ending-style]` | consumer apps' test suites                                                      | migration entry with the slot renames; skill line: use `basalt-ui/testing` helpers                                |
| App classes read `data-panel-open` and `data-starting-style`                                                 | a consumer app's fold component                                                 | migration entry; lint rule on `data-panel-open` and `data-popup-open` variants                                    |
| The combobox highlight default differs                                                                       | second spike, difference 3                                                      | basalt's wrapper sets `autoHighlight="always"`                                                                    |
| An anchored menu focuses its content, not the first item                                                     | `ui/menu.tsx:113`                                                               | keep `focusFirstItem`; no app change                                                                              |
| basalt imports Base UI internals for a field's disabled state                                                | `ui/tag-input.tsx`, `ui/file-upload.tsx`                                        | use `useFieldControl`; lint rule banning deep imports of the primitive library                                    |
| No rating, color picker, carousel, time picker or menubar; apps compose stand-ins                            | `basalt-design/references/gaps.md`                                              | later, as an app asks; the rows change after 2027-01-04                                                           |
| Hidden form fields written past the primitives (3 waivers)                                                   | one consumer app's `basalt/primitive-bypass` waivers                            | UI SDK controls take `name` and submit themselves; doctor line on `<input type="hidden">` beside a basalt control |
| A misspelt `--vx-*` or token name draws nothing and fails nothing                                            | one consumer app's upstreaming list, open                                       | lint rule on unknown `--basalt-*` names in app code                                                               |
| The router types no `parseSearch` / `stringifySearch`                                                        | the same list, "to ask"                                                         | new prop on `createBasaltRouter`                                                                                  |

Waivers across the consumer checkouts (`git grep "oxlint-disable.*basalt/"` on each default branch, 2026-12-26) repeat most for `primitive-bypass` (15), `tw-off-law` (10), `untrusted-markdown` (9), `control-home` (6) and `control-outside-home` (5). None names a Base UI cause, so the move removes none of them beyond the hidden-field row. The list's other entries are fixed or belong to basalt 2.x.

## What UI SDK offers against what basalt draws or lacks

Read on 0.1.0-beta.26.

| UI SDK                                                             | basalt today                                                         | Verdict                                                                                                    |
| ------------------------------------------------------------------ | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Agent bridge (`/agent`, `createAgent`)                             | none                                                                 | later: the agent runs decide the snapshot tool first; it works with no wiring on moved parts (first spike) |
| Sheet presentation (`presentation`, swipe, snap points)            | `ui/overlay-presenter.ts`, `ui/overlay-sheet.ts`, `ui/list-sheet.ts` | use, group by group                                                                                        |
| `bindPersistentLayer`, `persistentElements`                        | z-index order                                                        | use                                                                                                        |
| Menus as data, `destructive`, `shortcut`, pending actions          | `core/action.ts`, `menu-entries`                                     | use the built-ins under basalt's action model                                                              |
| `createConfirm()`                                                  | `ui/confirm-dialog`                                                  | keep ours (catalogue words, lazy chunk); later                                                             |
| `useAsyncOptions`, windowed lists, `ComboboxCreate`, `SelectInput` | `core/list/engine.tsx`, `VirtualList`                                | use with Select and Combobox; keep basalt's ranking (`core/list/rank.ts`)                                  |
| `text-match`                                                       | `core/list/rank.ts`                                                  | keep ours                                                                                                  |
| Shortcuts                                                          | command registry and keycaps                                         | keep ours: one registry drives palette and keys                                                            |
| Preferences on data attributes                                     | theme attributes and provider                                        | keep ours                                                                                                  |
| History, gesture, observe, overlays behaviours                     | parts of `core`                                                      | later                                                                                                      |
| Testing kit (`@ui-sdk/core/testing`)                               | `basalt-ui/testing`                                                  | later: use inside ours                                                                                     |
| SegmentedControl                                                   | `ui/segmented` on a toggle group                                     | use                                                                                                        |
| Textarea, PasswordInput, FileInput                                 | own compositions                                                     | Textarea and PasswordInput use; FileInput later (ours has the drop zone and list)                          |
| TokenInput, TriggerMenu                                            | `ui/tag-input`, `ui/smart-input`                                     | later: both could shrink basalt code, neither is needed for the move                                       |
| Calendar, DatePicker, DateInput, TimeInput                         | `ui/calendar`, `ui/date-picker`; no time picker                      | later: ISO strings instead of `Date` is its own break                                                      |
| Command                                                            | command palette                                                      | keep ours                                                                                                  |
| Tree                                                               | `ui/tree` with drag and drop                                         | keep ours                                                                                                  |
| Resizable, ScrollArea                                              | `ui/resizable`, `ui/scroll-area`                                     | later                                                                                                      |
| Listbox                                                            | `ui/document-list`, lists                                            | later                                                                                                      |
| Timeline, Waterfall                                                | `EventList`, the `Waterfall` chart                                   | keep ours: chart tokens and the engine                                                                     |
| Stepper, Pagination                                                | wizard dialog, table paging                                          | later                                                                                                      |
| Menubar, NavigationMenu, HoverCard, Label                          | shell navigation, `Menu`                                             | keep ours until an app asks                                                                                |
| Carousel, ColorPicker, Rating, ImageCropper                        | gaps                                                                 | later: add when an app asks                                                                                |
| Avatar, Meter, Progress, Separator                                 | basalt parts with marks and tokens                                   | keep ours; Meter, Progress and Separator move to the UI SDK behaviour, Avatar is already basalt's own      |

## Order

One group per row of work; each lands with its tests, its migration entry, its bytes and a release. Base UI leaves the dependencies with the last one.

| Step | Group                                                                          | Why here                                                                                       |
| ---- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| 0    | Ground: exact pin, `layer.css`, the slot-attribute rule, a bytes row per group | every group needs it                                                                           |
| 1    | Select                                                                         | the second spike's rule; popup, not modal, so no toast risk; the smallest first popup port     |
| 2    | Combobox and Autocomplete                                                      | shares `core/list` with Select and the palette, so it follows at once                          |
| 3    | Menu and context menu                                                          | the only group smaller on first load; every menu user moves together (table rows, Peek, shell) |
| 4    | Popover and Tooltip                                                            | after it, `popup-position` and the positioner classes go                                       |
| 5    | Toast                                                                          | must be in the top layer before a modal UI SDK popup exists                                    |
| 6    | Drawer (Sheet and phone nav)                                                   | first modal part; needs 5                                                                      |
| 7    | Tabs, Accordion, Collapsible, buttons, Toggle, Toolbar                         | no popup, no shared anatomy; large in percent, small in bytes                                  |
| 8    | Form fields, Meter, Progress, Separator                                        | the widest app-facing renames; takes the internals import with it                              |
| 9    | Dialog, AlertDialog, then remove `@base-ui/react`                              | last by the second spike's rule; needs 5 and 6 settled                                         |

Steps 1 to 6 should land close together: each page pays for both foundations until the last popup group has moved. A 15 % per-group stop read against the library rows above would stop most groups, although the whole set is +4 % on first load; read it against basalt's module budgets and the whole set.
