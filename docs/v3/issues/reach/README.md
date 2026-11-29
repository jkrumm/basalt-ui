# Reach wave: one typed seam per closed set, before 3.0.0

The `reach-*` rows in `docs/plan.yaml` come from the benchmark of v3 against ReUI
(`docs/v3/BENCHMARK-REUI.md`, 2026-11-29). A row's own file in this directory holds its brief; this page holds what
every row needs.

## Owner direction, 2026-11-29

Quoted from his messages of that day, as typed:

- "We really want to improve wiring and setup to the extend we feel confident we can build EVERYTHING with BasaltUI
  v3 and it is a great foundation to build on."
- "while staying stable guarded and typesafe and extendable and maintanable"
- "all of your proposed changes sounds really good! All of those are thinks we maybe want to have later on and would
  be blocked on introducing before v3 release"
- "Timing all we want we defintly queue especially which improved the foundation. Shell and focus sounds like such as
  well?"
- "Card gaps a servere and we need to greatly build out amazing funcitonalities here. Cards are kind of nowadays the
  pinacle of our data dense Dashboard uis"
- "we need to have great anti slop guardrails and build an amatzing foundation for a longlived ongoing implementation
  endavour"
- "an MCP server. not needed for sure we say no to MCP!"
- New components wait: "such mising new components we can easily ship after v3 and can note on some ROADMAP.md".

## Decided

1. **A break is still free.** Rename and delete without an alias; the old name goes into
   `packages/basalt-ui/migrations/areas`. Never `feat!:`.
2. **Typed data stays the default.** A node is allowed in three places only: the render of the cell seam, the draw
   of the custom series, and a frame's body. Heads, strips, footers, headers, legends, tooltips and nav stay typed
   data. No `className`, `style` or free colour prop on a frame, a kind, a series or a mark.
3. **Every seam is counted.** `lint --stats` sees each use and the `.basalt` budget holds a ceiling. A seam without
   a count does not ship.
4. **A seam lowers no guard.** The lint ids keep running inside it. A cell or a tile draws no bar, ring or tick by
   hand: the mark parts do that.
5. **A mark says what it shows.** One sentence as its accessible name, required by the type.
6. **Status colour.** A cell tint, a row state and a tone per mark are allowed, closed to the tone set. The common
   state is drawn quiet and the exception at full strength. Status stays a fill, never text.
7. **Tokens.** Use the tone tokens and the tint mix that exist. A new token only where a contrast test fails, through
   the derive config.
8. **Card caps.** A header shows at most two controls and at most three action buttons; a toolbar region is uncapped; a footer
   holds two facts or a status line and may carry the legend. The caps are type errors.
9. **Pinned contract files** change in a commit of their own, `chore: contract amendment`.
10. **No MCP server.** Lookup is the CLI over the shipped docs. Parts nobody named yet go to `docs/ROADMAP.md`.
11. **ReUI is a reference, not a source.** Read its public previews and briefs. Copy no code, sample data or asset,
    and commit none of its screenshots.
12. **Read current docs for library facts** (TanStack Table, Charts, Router, Form, React): the installed package's
    types and README first, the web second, never memory.
13. **Proof on a page.** A new seam shows on a playground page in the same PR, and `reach-reference-pages` uses it.

## Material

On this machine, outside git: `~/.local/state/basalt-reui/` with `reports/` (fourteen studies with file and line
evidence and API sketches), `owner/` (the ten reference screenshots, numbered 11 to 20), `shots/` (421 teardown
screenshots) and `md/` (ReUI's public block briefs). A line number in a brief was read on 2026-11-29: verify it.

## Order

| Stage       | Rows                                                            | Starts                                                |
| ----------- | --------------------------------------------------------------- | ----------------------------------------------------- |
| Seams       | `reach-cell-seam`, `reach-marks`, `reach-series`, `reach-shell` | at once                                               |
| Frame       | `reach-frame`                                                   | after `rc-actions`                                    |
| Controls    | `reach-controls`                                                | after `reach-frame` and `rc-detail-corner`            |
| Table types | `reach-table-types`                                             | after `reach-cell-seam`                               |
| Focus       | `reach-focus`                                                   | after `rc-schedule`                                   |
| Guidance    | `reach-guidance`                                                | after the seams, frame, controls and `rc-agent-first` |
| Proof       | `reach-reference-pages`                                         | after everything above except focus and shell         |
| Then        | `rc-final-review`, trial 3, the release                         | after the proof, focus and shell                      |

A defect the proof finds becomes a fix in its PR or a `reach-fix-<slug>` row that `rc-final-review` waits for.
