# Screen reader pass before 3.0.0

The owner runs this pass himself at the release gate, with VoiceOver on macOS (Safari or Chrome). One page of ten
flows, each a few steps on a playground page. The "Announces" column is what the accessibility tree held at that step
when this script was written (2026-12-02, read with Chrome's accessibility tree through `page.accessibility` and the
live regions, `apps/playground/.shots/sr-probe.ts` in the Issue's worktree); VoiceOver words it in its own order
("name, role, state"). A finding blocks the release only when its fix changes a role or a public name; anything else is
filed as a row for 3.x.

Start the built playground (`bun run build` in `packages/basalt-ui`, then in `apps/playground`; the owner's usual
preview). Turn VoiceOver on with Cmd+F5. VO is Control+Option.

## 1. The shell's navigation (`/`)

| Step            | Keys            | Announces                                                              |
| --------------- | --------------- | ---------------------------------------------------------------------- |
| Page loads      | none            | the title "Start · Basalt"                                             |
| First tab stop  | Tab             | link "Skip to content"                                                 |
| Second tab stop | Tab             | button "Switch workspace: Basalt", menu pop-up, collapsed              |
| The rail        | VO+U, Landmarks | banner, navigation "Primary", main                                     |
| A rail link     | Tab to "Ledger" | link "Ledger", inside navigation "Primary"                             |
| Follow it       | Enter           | the polite live region says "Ledger · Basalt"; the title changes to it |

## 2. A table with sort and filter (`/table`)

| Step            | Keys                  | Announces                                                                                             |
| --------------- | --------------------- | ----------------------------------------------------------------------------------------------------- |
| A column header | Tab to "Payee"        | button "Payee", menu pop-up, collapsed, inside the table                                              |
| Its menu        | Enter                 | menu "Payee", menu item radio "Sort ascending", not checked                                           |
| Next item       | Down Arrow            | menu item radio "Sort descending", not checked                                                        |
| Sort            | Enter                 | focus back on the header button, now named "Payee, sorted descending"; the URL takes `sort=payee.asc` |
| The filter      | Tab to the search box | search field "Search rows"                                                                            |
| Filter          | type `bolt`           | the field's value; the rows narrow and the URL takes `q=bolt`                                         |

## 3. A dialog (`/kit/overlays`)

| Step        | Keys                 | Announces                                         |
| ----------- | -------------------- | ------------------------------------------------- |
| The trigger | Tab to "Edit record" | button "Edit record", dialog pop-up, collapsed    |
| Open        | Enter                | dialog "Edit record"; focus on its button "Close" |
| Inside      | Tab                  | text field "Name"                                 |
| Close       | Escape               | focus back on button "Edit record"                |

## 4. A sheet (`/kit/overlays`)

| Step        | Keys                     | Announces                                                                                     |
| ----------- | ------------------------ | --------------------------------------------------------------------------------------------- |
| The trigger | Tab to "Edit in a sheet" | button "Edit in a sheet", dialog pop-up                                                       |
| Open        | Enter                    | dialog "Edit record" (not modal: the page behind stays reachable); focus on the dialog itself |
| Inside      | Tab                      | separator "Resize panel", value 360 (the sheet's resize handle; arrows resize it)             |
| Close       | Escape                   | focus back on button "Edit in a sheet"                                                        |

## 5. A peek (`/kit/peek`)

| Step          | Keys                        | Announces                                                           |
| ------------- | --------------------------- | ------------------------------------------------------------------- |
| A photo       | Tab to the first photo link | link "Ridge at dawn 1", inside the table                            |
| Open the peek | Enter                       | dialog "Ridge at dawn 1" (not modal); the URL takes `peek=photo/1`  |
| Inside        | Tab                         | separator "Resize panel", value 832                                 |
| Close         | Escape                      | focus back on link "Ridge at dawn 1"; the `peek` key leaves the URL |

## 6. A form with an error (`/sign-in`)

| Step           | Keys             | Announces                                                                                      |
| -------------- | ---------------- | ---------------------------------------------------------------------------------------------- |
| Page loads     | none             | status "Demo account. Sign in with demo and demo."                                             |
| First field    | Tab              | text field "Username", required                                                                |
| Leave it empty | Tab              | text field "Password", required; the polite region says "Enter your username."                 |
| The submit     | Tab to "Sign in" | button "Sign in"; the polite region says "Enter your password."                                |
| Submit empty   | Enter            | focus moves to text field "Username", invalid, described by its error ("Enter your username.") |

## 7. A chart with its table (`/kit/dashboard`)

| Step            | Keys        | Announces                                                                               |
| --------------- | ----------- | --------------------------------------------------------------------------------------- |
| The first chart | Tab to it   | group "Bitcoin price on a log scale with the CBBI confidence", role description "chart" |
| A step          | Right Arrow | the polite region: "28 Jun 2011: US$17, 37"                                             |
| Another         | Right Arrow | "1 Jul 2011: US$15, 38"                                                                 |
| The last day    | End         | "24 Nov 2026: US$59.8k, 34"                                                             |
| Leave           | Escape      | the focus readout clears; the chart keeps focus                                         |

Listen for: the second value ("37") is read without its series name (CBBI) or unit. That is a wording finding on the
page's `announce`, not a role or a public name.

## 8. The command palette (`/`)

| Step   | Keys          | Announces                                                                   |
| ------ | ------------- | --------------------------------------------------------------------------- |
| Open   | Cmd+K         | dialog "Command palette"; combo box "Search commands", expanded             |
| Search | type `ledger` | the field's value; the first result is the active option                    |
| Move   | Down Arrow    | the next option, through `aria-activedescendant` (focus stays in the field) |
| Run    | Enter         | the palette closes; the polite region says "Ledger · Basalt"                |

## 9. A menu (`/table`)

| Step                | Keys                 | Announces                                                                            |
| ------------------- | -------------------- | ------------------------------------------------------------------------------------ |
| A row's menu button | Tab to "Row actions" | button "Row actions", menu pop-up, collapsed, inside the table                       |
| Open                | Enter                | menu "Row actions"; menu item "Make rule" with the keyboard shortcut Command Shift U |
| Close               | Escape               | focus back on button "Row actions"                                                   |

Fixed for this pass: the row menu's items had their shortcut glyphs in their names ("Make rule ⇧ ⌘ U"); the keys are now
hidden from assistive tech and named as the item's `aria-keyshortcuts` (`core/action-menu-items.tsx`).

## 10. The tree (`/kit/tree`)

| Step         | Keys        | Announces                                                                    |
| ------------ | ----------- | ---------------------------------------------------------------------------- |
| The tree     | Tab to it   | tree "Files, 10,476 nodes"; tree item "api", level 1, expanded, not selected |
| Down         | Down Arrow  | tree item "components", level 2, expanded                                    |
| Expand       | Right Arrow | tree item "forms", level 3, expanded                                         |
| Into a child | Right Arrow | tree item "account-forms.tsx", level 4                                       |
| Back up      | Left Arrow  | tree item "forms", level 3                                                   |
| Collapse     | Left Arrow  | tree item "forms", level 3, collapsed                                        |

## What to record

For each step that announces something else: the flow, the step, what VoiceOver said. Mark it **blocks** when the fix
changes a role or a public name (a prop, an export, a label key), else **3.x**.
