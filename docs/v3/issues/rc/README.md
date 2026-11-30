# Release candidate wave: from the owner's review to 3.0.0

The `rc-*` rows in `docs/plan.yaml` turn the owner's review of 2026-11-29 into the last stretch before 3.0.0. A
row's own file under this directory holds its brief; this page holds what every row needs.

## Owner direction, 2026-11-29

Quoted from his voice note of that day (transcribed):

- "Which obviously is very important here now before releasing is that we are really sure about the wiring and the
  setup and that we are really, really usable and lean."
- "We are a completely greenfield project. We have no user in the world whatsoever. [...] We can still make great
  breaking changes, really continue improving it throughout [...] without major releases, of course, as we are only
  our own user."
- "really validating the whole routing, state patterns, hotkey patterns, the app shell patterns. So we are really as
  mature and stable as possible here, as type safe. As if Tanner Linsley would have built this project."
- "all of these tools and scripts, they should rather be agentic prompts. [...] Probably some good makes and some
  validation prompts are good. But this all should probably be discovered with the agents."
- The order he gave: the fixes and the foundation review, a new CBBI trial whose learnings go back into the package,
  the release with human-readable notes, then the first port of a real 2.x app (rb), which he files himself.

## Decided

1. **A break is still free.** Nothing past 2.29.0 is on npm. Rename and delete without an alias; the old name goes
   into `packages/basalt-ui/migrations/areas`. After 3.0.0 a break ships in 3.x as `feat` with its migration row.
2. **Fix the part, not the page.** A defect the owner saw on one page is fixed where it comes from, and a guard
   that fails on a seeded offender keeps it fixed.
3. **Reproduce in a browser before fixing** anything he saw with his eyes; the code read in a brief is a lead, not
   the proof.
4. **Read current docs for library facts** (TanStack Router, Query, Hotkeys, the drag library, semantic-release):
   the installed package's README and types first, the web second, never memory.
5. **The agent edits, the CLI places and verifies.** No new script that rewrites a consumer's files.

## Order

| Stage             | Rows                                                                                                                             | Starts                                        |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Review fixes      | `rc-control-fills`, `rc-cursor-truth`, `rc-detail-corner`, `rc-schedule`, `rc-flow-canvas`, `rc-mention-click`, `rc-site-polish` | at once                                       |
| Foundation review | `rc-actions`, then `rc-context-menus`                                                                                            | at once                                       |
| Tooling           | `rc-agent-first`, `rc-release-notes`                                                                                             | at once                                       |
| Last look         | `rc-final-review`                                                                                                                | after the fixes and the foundation rows       |
| Trial 3           | `rc-trial-kit`, `rc-trial-init` and `rc-trial-build` (in the repo `basalt-trial-cbbi-3`), `rc-trial-verdict`                     | after the last look and `rc-agent-first`      |
| Release           | `rc-release`, an owner gate                                                                                                      | after the verdict, its fix rows and the notes |

Trial 3 runs as factory Issues in its own repo, so its builder is a normal lead with the packed package and nothing
else: the way the first port will run. `rc-trial-verdict` adds a plan row per defect it cannot fix itself and puts
each into the `after` list of `rc-release`.

The plan ends at the release. Consumer ports are the owner's to file, with the [port brief](../../port/port-brief.md) and
the [verdict brief](../../port/verdict-brief.md): rb first, the second chosen after rb's verdict.

The two foundation rows of that stage (`rc-foundation-state`, `rc-foundation-router`) were never filed: commit
b062fa41f did the state work and the pre-release review below took over the router question.

## Pre-release review, 2026-11-29 and 30

Before his sign-off the owner asked for one more deep check of everything "wie Senior-Software-Entwickler für UI
Libraries". Twenty specialist readings of the code followed on 2026-11-29: sixteen areas, a simplicity and a
contradictions challenger, and two further angles (the agent install, a port in stages). They made 173 proposals. The
foundation holds; 39 changes belong before 3.0.0. He read the plan on 2026-11-30 and decided. This section is what
every row from that review needs; a row's own file holds its brief.

### What was found

1. One prop grammar across 54 primitives; six public names differ.
2. Types infer end to end on router, controls, forms and queries. Charts were the exception.
3. The lint layer is done: it caught 1,416 of 1,558 seeded mistakes with 4 false alarms. What costs points on a page
   that passes it is composition.
4. Guidance is followed where a type, a lint id or the harness holds it, and rarely elsewhere.
5. `handle.use()` freezes under the React Compiler. The one large code change.
6. A break in 3.x could not reach an app: migration rows carry no version.
7. No command sequence takes a 2.x install to a 3.x one.
8. Five areas have no user outside this repo: the panel family, live data, the site profile, eject, the testing kit.
9. Seven sentences in the docs were not true in code.

### The owner's decisions, 2026-11-30

Quoted from his voice note of that day (transcribed; dictation errors corrected).

| #   | Question           | Decided                                                                                                                                                                                                                                                                                                                                                                                                         | Row                                                                                                                  |
| --- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 1   | Router             | "Router. Yes." TanStack Router is the router; a port goes to the roadmap                                                                                                                                                                                                                                                                                                                                        | `rc-contract`                                                                                                        |
| 2   | Phone tab bar      | "removed, that's okay"                                                                                                                                                                                                                                                                                                                                                                                          | `rc-panels`                                                                                                          |
| 3   | Hotkeys, and peers | apps import `useHotkey` from basalt. On peers he left the call to the session: "I want to have it frictionless and easy [...] You're the expert." Decided: an engine an app may not import becomes a dependency of the package                                                                                                                                                                                  | `rc-panels`, `rc-peers`, `rc-engines`                                                                                |
| 4   | Query list         | "a lint for the queries would be good": the check ships now                                                                                                                                                                                                                                                                                                                                                     | `rc-query-lint`                                                                                                      |
| 5   | Lint id cap        | "that's an unnecessary cap, the lint ids, yes"                                                                                                                                                                                                                                                                                                                                                                  | `rc-query-lint`, `rc-contract`                                                                                       |
| 6   | Waivers and seams  | yes: a record he reads, no ceiling an agent raises itself; ejects keep theirs                                                                                                                                                                                                                                                                                                                                   | `rc-escapes`                                                                                                         |
| 7   | Card words         | yes: a text slot with no new fact stays empty                                                                                                                                                                                                                                                                                                                                                                   | `reach-guidance`                                                                                                     |
| 8   | Info glyph         | one behaviour: hover, focus and tap                                                                                                                                                                                                                                                                                                                                                                             | `rc-fixes`                                                                                                           |
| 9   | Unproven surfaces  | **no** to an experimental label: "these unproven surfaces we'll also, I think, prove it"                                                                                                                                                                                                                                                                                                                        | a site trial, a live page in trial 3                                                                                 |
| 10  | Content ruling     | "We should also have a good ruling for markdown only"; his own site moves onto the full site profile, with a custom landing page                                                                                                                                                                                                                                                                                | `rc-contract`, the site trial                                                                                        |
| 11  | Reach              | build now: the tree (his references: Blueprint's for the model, Obsidian's for the rendering, with right-click extensions, favourites, hidden nodes and icons), canvas for dense charts, internationalisation with "strong lint rules [...] that we cannot bypass that easily", the agent layer for other harnesses. Not now: a tour, a second accent, and a two-way socket (planning poker owns its transport) | `reach-tree`, `reach-canvas`, `rc-agents`, `rc-locale`, `reach-i18n-labels`, `reach-i18n-packs`, `reach-i18n-guards` |
| 12  | Port procedure     | yes: "a more efficient loop where we don't need so many iterations [...] really helpful, but also kind of flexible"                                                                                                                                                                                                                                                                                             | `rc-port-procedure`                                                                                                  |
| 13  | Agent layer        | **no** to "Claude Code only": "We also want to support Claude Code, OpenCode, Pi, Codex [...] I don't want this to be a breaking change, so I want this to be thoughtful in the beginning."                                                                                                                                                                                                                     | `rc-agents`                                                                                                          |

Also his: "we need to have the most recent TypeScript" (`rc-typescript`); "init and doctor might rather be validating
than really there for a setup" (`rc-upgrade-door`, Decided 5 above); he runs the screen reader pass himself at the
gate; a ported route's old copy is deleted in the step that ports it.

### Order

| Stage          | Rows                                                                                                                                                                                                                                                                                 | Starts                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| At once        | `rc-migrate-since`, `rc-cuts`, `rc-peers`, `rc-escapes`, `rc-panels`, `rc-fixes`, `rc-upgrade-door`, `rc-query-lint`, `rc-typescript`, `rc-locale`, `rc-port-procedure`                                                                                                              | at once                                        |
| Behind one row | `rc-names` (after `rc-panels`), `rc-contract` (after `rc-cuts`), `rc-agents` (after `rc-upgrade-door`), `rc-engines` (after `rc-peers` and `rc-panels`), `rc-table-names` (after `reach-table-types`), `reach-tree` (after `rc-context-menus`), `reach-canvas` (after `reach-focus`) | when that row has shipped                      |
| The rename     | `rc-use`, then `reach-guidance`                                                                                                                                                                                                                                                      | after `reach-controls` and `reach-table-types` |
| Language       | `reach-i18n-packs` (after `rc-locale` and `rc-fixes`), `reach-i18n-labels` (after `rc-use` and `rc-locale`), `reach-i18n-guards` (after `rc-query-lint`, `rc-locale` and `rc-escapes`)                                                                                               | when those have shipped                        |
| Last look      | `rc-final-review`                                                                                                                                                                                                                                                                    | after all of the above                         |
| Trials         | trial 3 (the app) and the site trial (`basalt-trial-site-1`), one verdict                                                                                                                                                                                                            | after the last look                            |
| Release        | `rc-release`, the owner's gate                                                                                                                                                                                                                                                       | after the verdict                              |

On language: a reading on 2026-11-30 found that nothing forces a public rename later once the locale reaches every
formatter (`rc-locale`) and the contract says how labels and message keys may grow (`rc-contract`). The app's own
strings stay with a catalogue library outside the package; the package ships its own strings in English, German, Spanish, French and Simplified Chinese, the five languages free-planning-poker ships. That app is the first built on basalt-ui 3 from nothing, and its interface rows wait for npm to serve 3.x.

### What blocks the release

- `rc-migrate-since` fails its acceptance: a 3.x break does not reach an app through the packed CLI.
- The compiled fixture of `rc-use` shows a state handle that does not update.
- The packed build fails on the TypeScript versions `rc-typescript` names.
- The upgrade rehearsal cannot get a copy of rb from its 2.x install to a 3.x one by the playbook's commands.
- Either trial or the last look ends with an open P1.

### Deferred, and what brings it back

A second router adapter (rollhook's port); the lint id split (before the second port); a census file of what a port
leaves (a verdict that pasted lint statistics could not answer); a lint form for a list that ignores its chart's focus
(the Console's or argo's port); a test seed written by `init` (rb's first component test); a reason on a disabled
control and a second panel beside the aside (shutterflow's port); a tour, a two-way socket, a second accent (an app
that asks).
