# Roadmap

What basalt-ui does not ship yet and why. An item moves into `docs/plan.yaml` when an app names it: a public part
needs a named consumer (`docs/repo-reference.md`). None of these needs a break in 3.0.0's foundation; each note says
what it builds on.

"Asked by" names the apps that asked; a port's verdict ([the verdict brief](v3/port/verdict-brief.md)) fills it. A contract
defect or a second name is what moves an ask into the plan.

## Charts

| Part                              | Builds on                                                                                                                                                   | Asked by |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Pie, donut and radial gauge kinds | A second chart host beside the cartesian one; the engine's `polar` entry joins the import allowlist. The card body and the focus seam already take any host | —        |
| Sankey, ridgeline, slope          | The same second host, one engine entry each                                                                                                                 | —        |
| PNG export                        | The engine's export entry. CSV export ships with the chart card                                                                                             | —        |
| Zoom and brush inside a plot      | `RangeNavigator` owns the window today                                                                                                                      | —        |
| A chart box that tells its width  | A January tick reads the year (the axis' only year); `x.tickFormat` writes the month instead. A format that adapts needs `Box.width` (`core/ports`)         | —        |
| A tooltip that keeps off the line | The side flips at the plot's edge but reads no line geometry; `tooltip={false}` with the reading in the figure's `period` covers nothing                    | —        |
| Phone y labels that keep off data | Under 400 px a line may run under an inside y label on purpose: the plot takes the whole frame; `y.gutter` keeps a column                                   | —        |
| A hover chip that keeps its tick  | The pinned axis value replaces the tick on its row on purpose (`418` over `400`): both there would overprint                                                | —        |

## Tables

| Part                                                     | Builds on                                                                                                                                                                                                                                       | Asked by |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Spreadsheet editing: range selection, fill handle, paste | A cell selection model on the table engine                                                                                                                                                                                                      | —        |
| A filter rule builder with and/or groups                 | A filter model stored in a saved view. One URL field per control cannot hold a tree                                                                                                                                                             | —        |
| Row drag in the table layout                             | The board layout's drag                                                                                                                                                                                                                         | —        |
| Tile counts that follow the table's header filters       | A tile row that is one column's header filter, so its counts leave that column out. `frameTiles` counts what the page passes as `facets`, over rows its own filters keep; the table's counts (every filter but the column's own) stay inside it | —        |
| A status age written as `3 hr ago`                       | The age slot holds a bare span at one width and its header or `age.label` names it; a relative phrase is a `c.relativeTime` column                                                                                                              | —        |

## Planning surfaces

| Part                        | Builds on                            | Asked by |
| --------------------------- | ------------------------------------ | -------- |
| Gantt and resource timeline | The time grid and drag of `Schedule` | —        |
| Board swimlanes             | `Board`                              | —        |
| Whiteboard                  | Not planned                          | —        |

## Controls

Of the sixteen component categories the ReUI benchmark found without a basalt part, the tree has since shipped
(`basalt-ui/ui/tree`); gantt is listed above and the rest are here. The fallback an agent takes for each ships in the
package, `agent/skills/basalt-design/references/gaps.md`: an item added or shipped here changes that file too.

| Part                                                                                                                            | Until then                                                                                                                                                                                                                        | Asked by |
| ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Cascader                                                                                                                        | Two dependent selects                                                                                                                                                                                                             | —        |
| Time picker                                                                                                                     | `Input type="time"`, `NumberField` for a duration                                                                                                                                                                                 | —        |
| Rating                                                                                                                          | A radio group                                                                                                                                                                                                                     | —        |
| Colour picker                                                                                                                   | `SwatchPicker`; a free colour is a non-goal                                                                                                                                                                                       | —        |
| A card head popover that groups controls (guardrail levels, an alert level)                                                     | The fields in the `DataPanel` toolbar, which takes any number; a number as `slider`. Not built: a head is data with a cap of two, so a popover is a new head entry with its own phone form, and only two rebuilt references asked | —        |
| Phone input, emoji picker, signature pad, carousel, menubar, navigation menu, icon stack, file-type icons, aspect ratio, marker | Composition from shipped parts, or an app-local part through `basalt-ui eject --adopt`                                                                                                                                            | —        |

## Blocks

| Part                                      | Builds on                                                   | Asked by |
| ----------------------------------------- | ----------------------------------------------------------- | -------- |
| A dashboard archetype for `basalt-ui add` | The frame regions and the reference pages of the reach wave | —        |

## Router

TanStack Router is the router ([the contract](v3/CONTRACT.md) § 2): the shell, every routed field and Peek need it.

| Part                                                     | Builds on                                                                                           | Asked by                                           |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| A router port: shell, routed fields, Peek on another one | The internal seam between the router and the shell core (`NavRuntime`) and the `LinkComponent` port | — (rollhook's dashboard is the app that would ask) |

## Site and consumers

- The landing page of basalt-ui.com gets its own effort after 3.0.0.
- The owner files each port of a 2.x app with [the port brief](v3/port/port-brief.md): rb first, after the release; the
  second is chosen after rb's verdict.

## Checks

What a check cannot see, found by the ten reference pages (`docs/v3/verdicts/reach-references.md`). Each is named in the skill that tells the reader what to do instead.

| Check                                  | What it does not reach                                                                                                                                                                                                                                                                                                |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-primitive` `chart-data-fallback` | A `data={rows ?? []}` inside a pane that renders only when ready is reported like any other: the rule reads syntax and a ready gate is not syntax (a gate is a prop, a variable, a frame's own phase). The skills say to pass `focus.items`                                                                           |
| The fact count (`shot detect --facts`) | A menu item, a column or filter label and a toolbar field in an object are strings in the page file like any other, so a rich page still reports repeats that no viewer sees at rest; it skips `sentence`, `ariaLabel`, `announce`, `info` and `cause` values. `copy.md` says to read each word against the rest shot |
| A route module that throws at load     | It blanks the whole built app, so every route's matrix cell fails with an empty page. A check that imports each route module alone would name the one; until an app asks for it, `testing.md` says to read the first failing route's console                                                                          |

## Not planned

- An MCP server. `basalt-ui docs <name>` and `basalt-ui parts --json` serve the same docs.
- A public registry or a block library of hundreds of screens.
- `className`, `style` or node slots on heads, footers, legends and nav.
