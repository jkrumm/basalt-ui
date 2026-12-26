# UI SDK spike: Dialog, Menu and Combobox

Issue 7189, plan row `rock-spike-uisdk`, 2026-12-15. The spike is the draft branch `spike/ui-sdk`, pull request #2062 (never merged); this page is the only file that lands.

Verdict: Base UI stays

The bundle row fails: Dialog grows from 34898 to 75440 B gzip (+116.2 %) against a +15 % threshold, so the consequence table keeps Base UI. SSR, keyboard and axe, and the agent bridge pass. The layout row fails on Base UI anatomy the tests read, not on behaviour; it decides nothing alone.

## Pinned version

`@ui-sdk/react` **0.1.0-beta.25**, exact pin (`npm view` on 2026-12-15: latest and beta tag, published 2026-12-10, Apache-2.0, React 19). It pulls `@ui-sdk/core` 0.1.0-beta.25. The docs still call it beta: "some APIs may still change". 21 betas shipped in the 28 days from 2026-11-12 to 2026-12-10.

## Result table

| Row                                                                                             | Measured                                                                                                                                                                                                 | Threshold                                              | Result                        |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------- |
| Bundle (`check-budgets.ts --report`, gzip B minus base0, peers bundled)                         | dialog 34898 → 75440 (+116.2 %); menu 93351 → 80422 (−13.8 %); combobox 101756 → 107730 (+5.9 %)                                                                                                         | each at most +15 %                                     | **fail** (dialog)             |
| Astro SSR and hydration (`make astro-matrix-run ASTRO_PARTS=dialog,alert-dialog,menu,combobox`) | `ssr: ok` and a clean static picture for all four parts; 0 hydration errors and 0 console errors in all five modes (static, visible, idle, load, only)                                                   | each part stays `ssr: ok`, no hydration error          | **pass**                      |
| Keyboard and axe (`ui-dialogs`, `ui-popups` layout files)                                       | every axe test: 0 serious or critical findings; every Escape, focus-return, Tab-trap and Enter-arrows test passes for Dialog, AlertDialog and Menu; no keyboard assertion edited                         | zero serious or critical, no keyboard assertion edited | **pass**                      |
| Layout tests (five files, one at a time, no assertion edited)                                   | 171 of 210 pass: ui-dialogs 89/93, ui-popups 47/55, ui-context-menu 2/8, popup-fit 33/49, option-list 0/5                                                                                                | all green                                              | **fail** (anatomy, see below) |
| Agent bridge (`kit/agent-bridge`, `apps/playground/scripts/agent-bridge-probe.ts`)              | 3 of 3 acts succeed (open the dialog; pick "Archive"; pick "Grace Hopper"); the "Delete" press is refused by `allow`; 5 bridge calls (1 snapshot, 4 act) against 13 browser-tool calls for the same task | three acts succeed, the refused one is refused         | **pass**                      |

The master figures are master at `5a103134a`, measured the same day; the row in the Issue quotes older ones (34310, 100738, 92351).

### Why the bundle row fails

The cost is the library, not the wrapper. The same build with nothing but the library entries:

| Entry, gzip B minus base0       | Base UI 1.9 | UI SDK beta.25 | Change   |
| ------------------------------- | ----------- | -------------- | -------- |
| dialog                          | 24118       | 61045          | +153.1 % |
| dialog + alert-dialog           | 24242       | 61767          | +154.8 % |
| menu                            | 65218       | 77072          | +18.2 %  |
| combobox + autocomplete         | 55715       | 97403          | +74.8 %  |
| all four together               | 87836       | 120128         | +36.8 %  |
| basalt's three modules together | 121179      | 138008         | +13.9 %  |
| `@ui-sdk/react/agent`           | —           | 25182          | —        |

Each UI SDK popup carries the shared popup foundation (top layer, focus, dismissal, the sheet presentation with swipe and snap points): 93 of the 144 modules the Dialog build emits are UI SDK's. That foundation is paid once, so the three modules together grow only 13.9 %, but a page that opens only a dialog pays it in full. Menu and Combobox build with no Base UI module left in them; Dialog keeps 20 Base UI helper modules through `Button`, on both sides of the comparison. The Astro matrix shows the same: the dialog island needs 66.9 kB beyond the shared runtime against master's budget of 48.9 kB, combobox 101.9 kB against 87.3 kB, menu 68.5 kB against 76.1 kB.

### Why the layout row fails

No failure is a broken behaviour of the three parts; each is a test reading Base UI's anatomy or a part still on Base UI:

| File            | Fails                                       | Cause                                                                                                                                                                                                 |
| --------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ui-dialogs      | 4 (toast above an open dialog, every width) | a modal in the top layer covers basalt's toast viewport, which is not in the top layer; UI SDK's fix is `bindPersistentLayer` on the toast host                                                       |
| ui-popups       | 4 (z-50 positioner)                         | the test reads `z-index` on the popup's parent: UI SDK has no positioner                                                                                                                              |
| ui-popups       | 4 (submenu)                                 | the test clicks `[data-slot="menu-sub"]`; UI SDK renders the sub trigger as `menu-trigger` and a passed `data-slot` is ignored                                                                        |
| ui-context-menu | 6                                           | `ContextMenu` keeps a Base UI root and renders basalt's `MenuItem`, now UI SDK: items outside their root throw                                                                                        |
| popup-fit       | 16                                          | the test finds a popup as a `[data-side]` inside another `[data-side]` (positioner and popup); UI SDK's one element reads as "no popup is open" (menu, submenu, context menu, combobox, autocomplete) |
| option-list     | 5                                           | the test waits for `[data-slot="option-row"]`; UI SDK keeps `combobox-item`                                                                                                                           |

One keyboard failure was the spike's own: a `Menu` on a virtual anchor did not focus its first item. basalt's Base UI wrapper already worked around the same gap (`focusFirstItem`); with it carried over, those four tests pass.

### Other checks, outside the five rows

- **Unit tests of the three parts**, no assertion edited: dialog 6 of 8, menu 6 of 7, combobox 17 of 22. The red ones assert Base UI artifacts: its hidden "Dismiss" buttons (3), positioner style (2), the AlertDialog's backdrop as the viewport's sibling, a `dialog-close` slot inside an alert, and `combobox-form-input`, a slot UI SDK adds.
- **The whole unit suite** (`bun scripts/unit-test.ts packages/basalt-ui --keep-going`): 10117 pass and 182 fail in the 30 of 35 processes that ran before the 30-minute slot limit; failing tests sit out 5 to 30 s timeouts. The failures are callers that put these parts inside Base UI roots or select them by Base UI anatomy: Peek (14), the palette (12 + 6 + 3), AppShell (10), the testing kit (8), the Combobox options-form tests (7), the DataTable row menu (3).
- **Types**: the three files type-check; 10 errors remain in 7 callers (`action-menu-items`, `object-menu-popup`, `palette-dialog`, `column-actions`, `select-cell`, `context-menu`, `menu.guard`), because the public prop types derive from the engine's.

## What a migration must handle

### Popup anatomy

|              | Base UI 1.9                                                                              | UI SDK beta.25                                                                                                                                                                                                               |
| ------------ | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Placement    | `Portal` > `Positioner` > `Popup` (Dialog: `Portal` > `Backdrop` + `Viewport` > `Popup`) | the content part itself goes into the top layer (`popover="manual"`); no portal, no positioner; a modal dialog moves to `body` and marks the rest `inert`                                                                    |
| Stacking     | basalt's `z-overlay` on the positioner                                                   | the top layer; inline `z-index: 2147483000` as a fallback                                                                                                                                                                    |
| Box          | the positioner sizes and offsets                                                         | the browser's popover box (`margin: auto`, `fit-content`, border, `Canvas` colours) stays on Menu, Combobox and Select content until classes take it off; `@ui-sdk/core/layer.css` must load first for server-rendered pages |
| Viewport     | Dialog and AlertDialog                                                                   | Dialog only: beta.25 exports no `AlertDialogViewport`, so the alert panel centres through the popover inset                                                                                                                  |
| Other layers | any `z-index` above `z-overlay`                                                          | anything outside the top layer (basalt's toasts, a chat launcher) sits under a modal until it is bound with `bindPersistentLayer`                                                                                            |

So `core/popup-position`, every positioner class and every test that reads a popup's parent go away, and the toast host moves into the top layer.

### Every part

- **`data-slot` belongs to UI SDK.** A slot basalt passes is dropped where UI SDK has its own: `menu-sub` reads `menu-trigger`, `option-row` and `option-create` read `combobox-item`, the close in an alert reads `alert-dialog-close`. UI SDK adds `dialog-backdrop`, `dialog-viewport`, `menu-group-label`, `menu-item-indicator` and `combobox-form-input`. basalt's `SLOTS` list, its part lint, its tests and app CSS keyed on slots take UI SDK's names; basalt's own marks move to another attribute (the spike uses `data-name`).
- **Props are UI SDK's.** `children` and `className` may be functions of state, and under `exactOptionalPropertyTypes` an explicit `undefined` is refused, so basalt's prop types stop being `BaseX.Y.Props` and callers change.
- **Parts of a root must come from the same library.** Menu cannot move without `ContextMenu`, `object-menu-popup`, the DataTable row menu, Peek's menu and the shell menus, nor Combobox without `core/list/engine`, which Select and the palette share.

### Dialog

- `onOpenChange(open, details)` with `details.reason` and `details.cancel()` fits the leave guard unchanged; UI SDK's `dismissible` and `onDismissAttempt` could replace part of it.
- AlertDialog is its own primitive: `DialogClose`, `DialogTitle` and `DialogDescription` inside `AlertDialogContent` must render the alert's parts (the spike switches on a context).
- `present` sits on `DialogContent` in basalt but UI SDK's `presentation` sits on the root and decides "auto" by "small touch screen", rendering `dialog` on the server; the spike keeps basalt's own sheet classes.
- Base UI's two hidden "Dismiss" buttons, which basalt relabels, do not exist.

### Menu

- `MenuItem onClick` becomes `onSelect` (pointer, keyboard and agent alike); `closeOnClick` becomes `closeOnSelect`.
- `MenuCheckboxItem` needs a string `value`; `MenuRadioGroup` is generic over string values.
- `MenuSub` is `MenuSub` > `MenuSubTrigger` + `MenuSubContent`; the sub trigger takes no `label`.
- `anchor` takes an element, a selector, a point or a rect, not a ref; `finalFocus` takes `"trigger"`, `"none"`, a selector, an element or a function instead of a ref or `false`.
- A menu opened at an anchor focuses its content, not the first item: basalt keeps `focusFirstItem`.
- Native: `destructive`, `shortcut`, `onAction` with pending items, `MenuContextTrigger`, menus as data.

### Combobox

- Values are strings unless `itemToValue`, `itemToLabel` and `isItemEqualToValue` say otherwise; Base UI took any value.
- `inputValue` / `onInputValueChange` become `query` / `onQueryChange`; `itemToStringLabel` becomes `itemToLabel`.
- UI SDK filters the items it renders or holds as data; basalt's `items` plus a render function has no counterpart, so the spike filters in basalt and passes `filter={false}`.
- Native counterparts of what basalt builds itself: `ComboboxCreate` (it does not select the created value, and it is not a `combobox-item`), `useAsyncOptions` with `status`, windowing through `items` + `index` + `onHighlight`, `emptyItems`, `maxSelected`.
- `ComboboxChip` needs the `value` it shows; `Autocomplete`'s value is its text and Base UI's `inline` has no counterpart.

## The agent bridge

`createAgent` found every UI SDK component on the page without wiring, including the shell's menus, which compose basalt's `Menu`. The probe drove the page with:

```json
[
  { "ref": "Rename project", "action": "setOpen", "args": [true] },
  { "ref": "Rename project", "action": "setOpen", "args": [false] },
  { "ref": "Actions", "action": "press", "args": ["Archive"] },
  { "ref": "Owner", "action": "setValue", "args": ["Grace Hopper"] },
  { "ref": "Actions", "action": "press", "args": ["Delete"] }
]
```

The last step returns `{ ok: false, error: "The app refused press on c6." }` and the page log reads `archive owner:Grace Hopper`. The browser-tool run of the same task took 13 calls (4 accessibility snapshots, 9 clicks) and pressed Delete, since nothing stood between it and the button. The bridge reports state changes per step (`open: true`, `value: "Grace Hopper"`) and the open dialog's text and buttons, which the browser-tool run read from fresh snapshots.

## Reproduce

On `spike/ui-sdk`: `bun install`, build the package (`tsc6` reports the 10 caller errors; the spike build ran the build steps past it), then

- bundle: `cd packages/basalt-ui && bun scripts/check-budgets.ts --report`, and `bun scripts/ui-sdk-spike-measure.ts sdk` (`base` on master) for the library rows;
- SSR: `make astro-matrix-run ASTRO_PARTS=dialog,alert-dialog,menu,combobox`;
- layout: `factory slot run -- sh -c 'bun --config=./packages/basalt-ui/tests/layout/bunfig.toml test --timeout 60000 <name>.layout'` per file;
- bridge: `cd apps/playground && bun run build`, then `bun apps/playground/scripts/agent-bridge-probe.ts '<steps json>'`.

## Agent runs on the snapshot arm (Issue 8348)

2026-12-26, model `sonnet` (`claude-sonnet-5-6`), native subagents through the Agent tool, one new subagent per run. Each run opened the `react-basalt-snapshot` screen (Base UI parts with the basalt snapshot tool) in a fresh browser, with the system and task prompt from `ui/benchmarks/agent/harness/task.mjs` and one line setting `AGENT_BENCHMARK_TOKEN` on every command. Calls count the closing `done` call, as the harness does. Before the runs, the scripted check (`harness/scripted.mjs`) passed: `correct=true` for the `act, done` and the `snapshot, act, done` runs.

| Run | Calls | Chars | Correct |
| --- | ----- | ----- | ------- |
| 1   | 27    | 22782 | true    |
| 2   | 32    | 20106 | true    |
| 3   | 29    | 16986 | true    |

Median calls: 29.

Consequence: the median is above 4, so no snapshot tool is built before the rebuild on UI SDK, which brings a bridge of its own.

Limit: a subagent's system prompt differs from the vendor's harness, so tokens and time are not compared. The subagents also had a REPL tool beside Bash, and some harness calls went through its shell; every shell command in the three runs was the harness command.
