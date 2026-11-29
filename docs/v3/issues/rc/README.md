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
| Foundation review | `rc-foundation-state`, `rc-foundation-router`, `rc-actions`, then `rc-context-menus`                                             | at once                                       |
| Tooling           | `rc-agent-first`, `rc-release-notes`                                                                                             | at once                                       |
| Last look         | `rc-final-review`                                                                                                                | after the fixes and the foundation rows       |
| Trial 3           | `rc-trial-kit`, `rc-trial-init` and `rc-trial-build` (in the repo `basalt-trial-cbbi-3`), `rc-trial-verdict`                     | after the last look and `rc-agent-first`      |
| Release           | `rc-release`, an owner gate                                                                                                      | after the verdict, its fix rows and the notes |

Trial 3 runs as factory Issues in its own repo, so its builder is a normal lead with the packed package and nothing
else: the way the first port will run. `rc-trial-verdict` adds a plan row per defect it cannot fix itself and puts
each into the `after` list of `rc-release`.

The plan ends at the release. Consumer ports (rb first, argo once the setup has held there) are the owner's to file.
