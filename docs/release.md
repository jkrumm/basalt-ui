# Release process

```bash
make release-dry   # preview only — prints last-tag → next-version, the bump type and the notes
make release       # dry run, show the bump, confirm, publish, wait for npm
```

One channel: `master` publishes to npm `latest`. The `v2` branch is a read-only reference with no
release config.

## Release notes

The notes are written before the release, committed and reviewed like code. No model runs in CI: a
free endpoint is rate limited, a key in a public repo's workflow is one more secret, and text
published to npm and GitHub should have been read first.

1. Run the `release-notes` skill (`.claude/skills/release-notes/SKILL.md`): it writes
   `packages/basalt-ui/releases/next.md` in plain language, grouped by area, with a
   `<!-- covers: <sha> -->` line naming the newest package commit it read, and a `# title` line
   that the heading carries after the day and the GitHub release takes as its name
   (`releaseNameTemplate` in `.releaserc.json`). Ship it through a PR.
2. `make release` and `make release-dry` refuse a missing or empty next.md, and one that a later
   `feat`, `fix`, `perf` or `revert` commit on the package has outdated; they list those commits.
3. semantic-release publishes next.md as the CHANGELOG.md entry and the GitHub release body, followed
   by the package's commit list in a collapsed block (cut at 60,000 characters). A major (`x.0.0`)
   links the full comparison in one line instead: its list runs to thousands of commits.
4. Its release commit moves the text to `releases/<version>.md` and leaves next.md empty.

`scripts/release-plugin.ts` does 3 and 4. It also path-filters the version: only commits touching
`packages/basalt-ui` bump it or appear in the list.

## Breaking changes after 3.0.0

Decided by the owner on 2026-11-29: breaking changes still ship in 3.x, as `feat:` with a
`migrations/` row, and no further major is planned while the only consumers are his own apps.

- A row says `"since": "next"`. The release step writes the version it publishes over every `next`,
  renders `MIGRATING.md` and commits both, so nobody guesses a version. `release-migrating.ts --check`
  fails a version that is not released and, once a release ships dated rows, any new entry that does not
  say `next`; `npm publish` refuses a package that still says `next` (`prepublishOnly`).
- `basalt-ui migrate --from <version>` selects by `since`: a break whose row is missing never reaches
  an app.
- A row's `from` is one thing `migrate` can match: one `module#Symbol[.member]` (one row per symbol) or
  a module, `basalt-ui <verb> [--flag [value]]` for a CLI call, `peer:<package>` for a declared
  dependency (a peer pin, or a preset change that reaches whoever runs the tool), or one word searched in
  the app's sources. `release-migrating.ts --check` refuses anything else (`parseFrom`,
  `src/cli/migrate/rows.ts`); the words about the break go in `note`.
- A `removed`, `renamed` or `moved` row on a bare symbol fails `migrate --check` while it is imported. A
  name that stays importable is a `replace` row. A `removed-prop` or `renamed-prop` row fails it only on
  a JSX attribute, so it names `Component.attribute`; an object option, a nested path or a type member is a
  `replace` row, unless its module is gone. `release-migrating.ts --check` refuses a removing row on an
  exported name and any row of another kind on a basalt-ui module the exports map does not list;
  `migrating-imports.test.ts` adds what the export surface does not hold (`./core/*` and types).
- A release that breaks leads its notes with a `### Breaking` group. Each bullet says what changed and
  carries its `basalt-ui migrate --from <previous version> --profile <profile>` line.

## The wrapper

`scripts/release.sh` is the front door to two workflows, and replaces neither. **Make Release**
(`workflow_dispatch`) runs semantic-release — it computes the version from the commits, tags, and
creates the GitHub release, using a PAT that bypasses branch protection. **Publish to npm** fires on `release: published` and is the one holding
the OIDC identity that pushes to the registry **with provenance**.

The wrapper adds what a bare dispatch can't: a preflight (on `master`, clean tree, in sync, the
release notes, and `release-migrating.ts --check`), a dry run **always** first with the computed version and notes read back
before the real one is offered, one confirmation on the number itself, a follow-through to the
_publish_ run, and then a POLL of the registry until it actually serves that version — so a green
exit means "on npm", not "the release job finished". That last step is load-bearing and was added
after it wasn't: v1.30.1 printed `✔ … published — registry reports 1.30.0` and exited 0, because
the read was a single unretried `npm view` interpolated into the success message and never compared
to anything. It now retries (`--prefer-online`, so a cached metadata document can't answer) for up
to 3600 s, `die`s on an unexpected version, and exits 3 ("still propagating", not a failure) when the
registry still serves the previous version at the deadline: 2.24.0 took ~25 min to be served.

The CI preflight wants the run that ran everything on the head: a pull request's and a push's run hold only part of the
two browser matrices. That run is the nightly on the head, or one you dispatch with
`gh workflow run ci.yml --ref master -f sha=<sha>` (the preflight prints the command).

`YES=1 make release` skips only the prompt. The wrapper's version gate is described in
`packages/basalt-ui/MAINTAINING.md` § Major lines; its constants live in `scripts/release.sh`.

**Releasing is allowed — through `make release`, and only there.** No per-release permission is
needed; the wrapper is itself the gate. Never dispatch the workflow by hand. Releasing is a
decision, not a step that follows merging — `release.yml` is `workflow_dispatch`-only precisely so
merged never means published: don't queue a release unasked. Release when there is a reason to —
a consumer is blocked, a fix is wanted downstream — and say which version went out and why.

**Commit type discipline (affects npm versioning):**

- `feat:` / `fix:` — minor/patch release when published.
- `ci:` — CI/CD, lefthook, workflow changes; never triggers a release.
- `chore:` / `docs:` / `refactor:` — no release.

Which commit footers (`feat!:`, `BREAKING CHANGE:`) are allowed, and when a breaking change may
bump a major: `packages/basalt-ui/MAINTAINING.md` § Major lines; constants in `scripts/release.sh`.
