# The port brief

The brief for moving one real app to basalt-ui 3. The owner files the port in the app's repo: copy this page there as
`PORT-BRIEF.md`, fill in the table, and point the port's plan rows or Issues at it. After it,
[the verdict brief](verdict-brief.md) judges what the port taught the package. It is a procedure, not a script: add
what the app needs, and keep what is under "What is fixed" and "Done".

| Fill in                       | Value                                                                |
| ----------------------------- | -------------------------------------------------------------------- |
| App and repo                  |                                                                      |
| basalt-ui version it runs now |                                                                      |
| Shape                         | one of the four in the migrate playbook                              |
| Steps                         | one Issue, or one per area or route                                  |
| Must still work               | the product's own acceptance: pages, flows, stored state, deep links |
| The app's own gate            | one command that lints, builds and tests                             |

## What is fixed

- **The package comes from npm only.** A published 3.x version: no tarball, no `file:` or link dependency, no reading
  the basalt-ui source repo. Work from what the installed package gives: its README, docs, CLI and the rules and
  skills the CLI places. The point is to learn what a consumer gets.
- **Follow the migrate playbook** of the `basalt-app` skill. It owns the shapes, the order of the areas and, for a
  large app, the sibling mechanics.
- **Keep `FRICTION.md`** at the repo root and write it as you go, not from memory at the end. One entry each time the
  package (code, CLI, docs, rules, skills, lint, types, a migration row) surprised you, blocked you, lacked something
  or made you guess: the version, what you tried, what happened, what you did instead, and the minutes it cost. Note
  too what worked without a second thought. Be literal: this log matters as much as the port.
- **A workaround is allowed and logged, never a reason to stop.** Blocked by the package: write the entry, take the
  best workaround (app-local code, a waiver with its reason on the line, `basalt-ui eject` with its reason, a
  dependency patch) and go on. Nobody waits for a basalt-ui release. The entry names where the workaround lives, so
  it can be removed later.
- **Keep `MIGRATION.md`**, the playbook's ledger, until the verdict has read it, also after the cutover.

## Done

- `basalt-ui lint`, `basalt-ui doctor` and the app's own gate are green, and `migrate --check` exits 0.
- Everything under "Must still work" does, or is named as not met with the reason.
- The main pages have been looked at with `basalt-ui shot`, at a desktop and a phone width, in light and dark.
- `FRICTION.md` and `MIGRATION.md` are on the default branch, and `FRICTION.md` ends with the workarounds still in.
