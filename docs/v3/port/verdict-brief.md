# The verdict brief

One Issue in basalt-ui per finished port, filed by the owner. It reads what the port learned and decides what the
package changes. It judges the package, not the app, and never changes the app to hide a defect.

## Read

- The app's `FRICTION.md`, `MIGRATION.md` and code, with every workaround, waiver, eject and patch. A `waived`
  ledger line or a workaround without a friction entry is an entry too.
- The output of `basalt-ui lint --stats` in the app.
- The port's sessions (`factory issue show`, `factory read session`): which skills and references loaded, and where
  the builder guessed.
- The app in a browser, when an entry is about something you can see. Reproduce before fixing.

## Sort every entry, one of four

| Disposition | When                                        | What the verdict does                                                    |
| ----------- | ------------------------------------------- | ------------------------------------------------------------------------ |
| Fixed now   | The library changes, in under an hour       | Fixes it in this Issue's PR, with a guard where one can fail             |
| A plan row  | The library changes, and it takes longer    | Adds the row to `docs/plan.yaml` with its brief                          |
| The roadmap | An ask that does not change the library yet | Adds or finds its `docs/ROADMAP.md` row; writes the app under "Asked by" |
| Not ours    | The app, a dependency or the environment    | Says why in one line                                                     |

**The library changes only for a contract defect or a second app that asks.** A contract defect: the package does not
do what `docs/v3/CONTRACT.md`, its types, docs, rules, skills or migration rows say. A second app: the roadmap row
already names another one under "Asked by". Every other ask goes to the roadmap, however good the idea and however
small the change; until a second app asks, the workaround stays in the app.

## Write

`docs/v3/verdicts/port-<app>.md`, short: whether the package did the work, every entry with its disposition, the lint
statistics, the minutes by area, and which of the app's workarounds can go after the release.

## One minor per verdict

The verdict's fixes and the plan rows it adds ship together as one 3.x minor, not one release per finding. A break
goes into it as `feat:` with its migration row. Once the last of those rows has shipped, the release notes are written
(`release-notes` skill); the release follows `docs/release.md` and is never queued unasked. The app then takes the
minor and removes the workarounds it fixes.

## The order

rb is first. The second port is chosen after rb's verdict; no order is fixed beyond that.
