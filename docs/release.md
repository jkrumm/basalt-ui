# Release process

## Who releases

A lead lands its change with its fragment and ends. It does not release: a run per change started more full CI runs
than there were releases, because a proof went stale while its release waited in line. The factory files the release as
its own Issue (`Release basalt-ui…`, one open at a time, naming the waiting changes), and only that Issue's lead runs
`make release`. It needs no permission: the library maintainer role decides (since 2026-12-03).

A change an app asked for (a fragment with `Issues`) waits no longer than eight hours for its release. The factory
keeps that promise by filing the release Issue in time.

Three things are released at once, by the lead that finds or lands them, and its ship note names the exception:

- a broken published version;
- a security fix;
- a half release (§ One run, one merge window).

## Commands

```bash
make release-dry   # preview only — last-tag → next-version, the notes, what a release does before publishing, the bump Issues
make release       # the whole release: see § One run, one merge window
make proofs        # retake the stale proof pictures: see § Proof pictures
```

## One run, one merge window

The release lead releases with this one command, from any worktree of the repo. It runs in the main checkout (a release cuts
from `master` only) and takes the merge lock itself, so do not wrap it in `factory merge-lock` (a wrapped run still
works, but waits for CI and for npm inside the window):

```bash
env YES=1 make -C "$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")" release
```

Run it in the background with its output in a log: the whole run takes 30 to 60 minutes, the window a few of them.

**Before the merge line**, on a throwaway checkout of `origin/master`, nothing moved:

1. the checkout it starts from (`master` or detached, no modified file, no commit origin lacks);
2. the preflight: release notes and lead, a proof that matches the package, the migration ledger, the next version
   (computed from the commits, no workflow run) and the version gate. Nothing to release ends here;
3. a proven head (below): a run it can stand on is waited for, else a full CI run of the head is dispatched.

**Inside the window**, which holds only what needs `master` to stand still:

1. pulls `master` and runs the frozen install;
2. the same checks (the release notes, the proof and the migration ledger), the version read from a dry run, the version gate, and the confirmation;
3. a proven head. When `master` moved in the line and the new head is not proven, the run leaves the window
   at once, waits for the run outside it and joins again; the third time it waits inside, so a release always ends;
4. waits for the publish run of the release before to end, then runs `Make Release` to its end: release commit (with the apps' stamps in it), tag and GitHub release are on `origin`.

**After the window**, with the lock given back: the publish workflow, the wait for npm to serve the version, the signal
for stale proof pictures and the bump Issues. A failure here comes after the publish: do not release again.

A failed step before the publish publishes nothing: fix its cause and run the command again. semantic-release pushes
the release commit before the tag, so a refused tag push leaves a half release: the commit on `master`, no tag, no
GitHub release, nothing on npm. The next run finds it, creates both from the commit's own notes (which publishes) and
cuts nothing new. A release commit that was reverted
since is refused until its revert is reverted. A proof mismatch on `master` only warns here: the release commit was
judged when it was cut. A merge by someone who holds
no lock, during the window, ends the run before the publish.

One channel: `master` publishes to npm `latest`. The `v2` branch is a read-only reference with no
release config.

## Proof pictures

The pictures on basalt-ui.com are retaken outside the release. A stale one (its page changed since it was taken) does
not stop a release; after the publish the release files a signal that names `make proofs` and the stale ids. Its title
is the same for every release, so while its Issue is open a later release adds to it. When intake files nothing (it drops a
repeat of an Issue that closed within a day of its filing), the release warns to run `make proofs`. The console
picture is named by neither: software-factory commits faster than a retake lands, so its drift is a `note:` and
`make proofs` refreshes it with the others. A proof
that no longer matches the package (`proof.ts --check` fails) still refuses the release.

```bash
make -C "$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")" proofs
```

`make proofs` and `make release` start from the main checkout on `master` or detached, so a worktree that holds the
branch does not stop them.

`make proofs` retakes stale proof pictures and lands them by pull request, holding the merge lock only for the last check
and the merge. Like a release, it checks the starting checkout first. It retakes in a throwaway worktree of
`origin/master`, so the starting checkout stays put and other sessions may move it, and opens a pull request (retried up
to a minute while GitHub answers "No commits between"). A sibling checkout gets its frozen install before a picture is
built from it. It runs locally because CI lacks those sibling checkouts.

The run waits for CI (`make merge-guard` with `--wait`) without the lock, which covers only a second `make merge-guard`
and the merge of a head holding `origin/master`. If master moved past the head, or either guard run refuses, it rebases,
pushes and waits again, still without it. The third round merges as the guard allows or stops with its reason. A failed run,
conflicting rebases included, closes its pull request.

## Release notes

Written with each change, by the lead who knows its effect on an app. No release text is derived from commit
subjects, and no model runs in CI: text published to npm and GitHub has been read first.

1. **A fragment per change.** A change under `packages/basalt-ui` that an app or its agent can notice (a
   component, a prop, a token, a lint rule, the CLI, a shipped rule or skill) adds one fragment in the same commit:
   `bunx changie new --kind <Breaking|Added|Changed|Fixed|Removed|Security> --body "<sentence>" --interactive=false`.
   It writes `packages/basalt-ui/.changes/unreleased/<Kind>-<time>.yaml`: one file per change, so parallel leads
   never conflict. The sentence is for an app's developer, in the present tense, with exact names and no file
   paths, Issue numbers or internal words ("Rows keep their selection after a sort."). A rename or removal names its
   `MIGRATING.md` row as `[MIGRATING.md](MIGRATING.md#<anchor>)`, written relative to `packages/basalt-ui/CHANGELOG.md`; the link is made absolute in the GitHub release.
   No fragment for a refactor, a test, CI, internal docs or the fix of a bug that never shipped.
   A change that answers a factory Issue adds `--custom Issues="<ids>"`: the entry ends in a hidden
   `<!-- upstream: <ids> -->` mark that `doctor` check 15 matches against an app's `upstream:<id>` waivers
   (named in the release that fixed it, a failure from the next one). The sentence itself stays free of Issue numbers.
   The marks of 3.1.0 to 3.3.0 were backfilled; 3.0.0 and 2.x have none.
2. **The gate.** `make check-fast` runs `scripts/check-fragment.sh`: a `feat`, `fix`, `perf` or `revert` commit (the types that release) that changes the
   shipped package (`src`, `configs`, `blocks`, `agent`, `bin`, `docs`, `migrations`, `package.json`, `README.md`, `AGENTS.md`; not tests,
   `scripts` or `MAINTAINING.md`) and a branch with no added fragment fails, and the message names the command above.
   The trailer `Changelog: none` in the commit message waives it. CI has no base branch to compare, so the check is
   local; `make release` is the backstop. Both `make check-fast` and CI parse every pending fragment, so a bad one fails on its branch.
   They also read its sentence (`scripts/check-fragment-text.ts`): one line of at most 300 characters with no commit prefix, repo path,
   Issue number or hash, and a `Breaking` one holds its `basalt-ui migrate --from` line.
3. **A break** is a `Breaking` fragment: its sentence says what changed and what to do, with its
   `basalt-ui migrate --from <previous version> --profile <profile>` line. `### Breaking` heads the entry.
4. **A release.** First claim it: `make release-claim` in your worktree, before the lead and the folds. One release is
   prepared at a time; a refusal names who holds it (another worktree's claim, or a lead on `master` that is not
   released yet), and then you leave the release to that lead. A merged lead that was given up is taken over with
   `TAKE_OVER=1 make release-claim`. A pre-commit hook claims or refuses the same way when a
   commit writes the lead. A claim ends with the next tag, with its worktree, or after four hours. Then fold the budget raise files into their ceilings (`bun packages/basalt-ui/scripts/check-budgets.ts --fold`; no ceiling moves). Fold the Astro matrix's raise files into its record (`bun apps/playground-astro/scripts/matrix.ts --fold`; then `packages/basalt-ui/docs/astro.md`'s island costs and the article's figures follow where their tests name them). Read the fragments back, fix wording, merge duplicates and check each Breaking line against the
   last tag. A minor and a major open with a lead in `.changes/unreleased/lead.md`: one to three sentences, written by
   whoever cuts the release from the fragments, saying what the release means for the people who use an app, with no
   version number and no thanks; a major adds a `# title` line. A patch has none and is refused while a lead is pending.
   Commit it through a PR. `make release` and `make release-dry` refuse a master with no fragment (a major may stand
   on its lead) and a minor with no lead; `make release-dry` prints the notes `changie batch --dry-run`
   builds and leaves every fragment in place. Both stop on their own machine: the workflow's dry run only warns, so
   the `Semantic Release` check goes red on a real release alone.
5. **One text per release: `packages/basalt-ui/.changes/<version>.md`**, changie's own file.
   `scripts/release-plugin.ts` runs semantic-release's `generateNotes` on it for the GitHub Release body (a major's title
   sits on the heading and names the release: `v4.0.0 — <title>`) and `prepare` runs `changie batch <version>`, which consumes the fragments, and
   `changie merge`, which rebuilds `packages/basalt-ui/CHANGELOG.md` (shipped in the tarball, never edited by hand) from every
   `.changes/<version>.md`. The release commit holds both, with the consumed fragments as deletions. The commit list
   is no longer part of the notes; the heading links the comparison.

The version stays with semantic-release: it computes it from the commits that touch `packages/basalt-ui`; changie is
always given it, never `auto`. `changie` is an exact dev dependency; use `bunx changie`, never a brew install.

## Breaking changes after 3.0.0

Whether a break may ship and how: `packages/basalt-ui/MAINTAINING.md` § Major lines. What its row needs:

- A row says `"since": "next"`. The release step writes the version it publishes over every `next`,
  renders `MIGRATING.md` and commits both, so nobody guesses a version. `release-migrating.ts --check`
  fails a version that is not released and, once a release ships dated rows, any new entry that does not
  say `next`; `npm publish` refuses a package that still says `next` (`prepublishOnly`, which first builds and runs
  `typecheck`: the build emits declarations with `--noCheck`).
- `basalt-ui migrate --from <version>` selects by `since`: a break whose row is missing never reaches
  an app.
- A row's `from` is one thing `migrate` can match: one `module#Symbol[.member]` (one row per symbol) or
  a module, `basalt-ui <verb> [--flag [value]]` for a CLI call, `peer:<package>` for a declared
  dependency (a peer pin, or a preset change that reaches whoever runs the tool), `file:<path>.tsx` for a
  source file the app holds itself (a shadcn copy; it applies at any `--from`), or one word searched in
  the app's sources. `release-migrating.ts --check` refuses anything else (`parseFrom`,
  `src/cli/migrate/rows.ts`); the words about the break go in `note`.
- A `removed`, `renamed` or `moved` row on a bare symbol fails `migrate --check` while it is imported. A
  name that stays importable is a `replace` row. A `removed-prop` or `renamed-prop` row fails it only on
  a JSX attribute, so it names `Component.attribute`; an object option, a nested path or a type member is a
  `replace` row, unless its module is gone. `release-migrating.ts --check` refuses a removing row on an
  exported name and any row of another kind on a basalt-ui module the exports map does not list;
  `migrating-imports.test.ts` adds what the export surface does not hold (`./core/*` and types).
- A release that breaks leads its notes with a `### Breaking` group: one `Breaking` fragment per break, each with its
  `basalt-ui migrate --from <previous version> --profile <profile>` line.

## Bump Issues

A step of `make release`, once npm serves the version: `scripts/bump-issues.ts` prints one line per app with the
verdict and the reason, and files a factory Issue in each app a migration entry of the release matches. Its last line
reads `<n> filed (migration), <m> left to the weekly bump`.

- **Apps** are the repos under `~/SourceRoot` with any `package.json` on basalt-ui 3.x, read from the default branch on
  origin. This repo, the `basalt-trial-*` repos and 2.x pins are none: a 2.x app's move is a port.
- **Relevant** means the range from the last tag to the new one changes a source file behind an export the app imports
  (a barrel is followed name by name; `import type` edges inside the package are not walked), changes `packages/basalt-ui/agent` (every app is relevant), adds a
  `migrations/` entry the app matches as `migrate` reads it, fixes an Issue the app cites in an `upstream:<id>` waiver, or fixes one of the app's own asks.
  A CLI-only change is none of these.
- **At once**: an Issue is filed (`relevant:`) only if a migration entry of this release's own range matches the app. Not since the app's pin: every later release would file again until the app had bumped. Its facts cover everything since the pin.
- **Weekly**: every other relevant app (own ask, fixed waiver, changed imports, agent layer) prints `weekly:` with that reason, and nothing is filed or amended. The factory's drift job knows the asks and the waivers and files one basalt-ui bump per app and week. An app that needs a fix today bumps itself.
- **Own asks** are the Issues fixed after the app's pin (from the changie fragments) that the app filed, read with `factory issue show`: the filer is `agent:<repo>` or a plan row `<repo>:…`, or the Issue stands in a `<repo>/…` plan. A session filer names a folder, not an app, and is not read. The bump Issue lists them by id and title, asks to use each or give a one-line reason, and adds an acceptance line for it. An Issue read that fails is a `FAIL` line for that app.
- **One open Issue per repo**, titled `Bump basalt-ui to the latest 3.x release`: a later release that matches too amends it. Its facts
  name the version, the matched items, the migration rows and waivers since the app's pin, and the steps. Each `migrate`
  command is written out whole (`--from`, `--profile`, the directory it runs in; never a package of another major). The filing key
  is `basalt-bump-<repo>-<version>`, so a rerun files nothing twice. Sync and doctor are requested only when the app has a tracked `.basalt/manifest.json`.
- **A lead's token** may not file or amend Issues: the step files a signal per app, titled `basalt-ui <version>`. Intake's fingerprint keeps a release version, so two releases stay two signals. A signal's text is at most 20000 characters: past that, the step shortens the text (changed exports to a count; migration items to their names, then to a count), keeping every own ask and `migrate` command whole. The step reads intake's answer: outcome `filed` or `amended` is done; `dropped` (a repeat of an Issue closed within the window), `held` or `incident` is a `FAIL` line and exit 1, and a drop names the rerun.
- A repo it cannot judge or file is a `FAIL` line and exit 1. The release stays published; rerun
  `git fetch --tags && bun scripts/bump-issues.ts --from <previous tag> --to <new tag>`.
- `--dry-run` prints the verdicts and the facts and files nothing; `make release-dry` runs it against `HEAD`.

## Parts no page shows

Each release reads recently shipped parts and files one signal for those no public page shows. After the bump Issues, `bun scripts/shown.ts --file` does this, and a failure only warns.

- Recently shipped means shipped between 30 and 7 days ago: PascalCase keys of `consumers.json`, still present today, that the newest tag older than 7 days has and the newest tag older than 30 days lacks.
- A part's page is the first one reaching an app file that imports it from `basalt-ui` or `basalt-ui/*`; a shipped block the page reaches and the demo's root layout count too, because the page draws them. Demo pages (`apps/playground/src/routes`, without test fixtures) precede site pages (`apps/marketing/src/pages`, without `lab/` and `404`).
- A part drawn only by a content collection's article reads as `no page`, because no page imports the article.
- `--part <Name>` prints one part's page. Without `--file`, nothing is filed. `--file --dry-run` prints the signal.

## The wrapper

`scripts/release.sh` is the front door to two workflows, and replaces neither. **Make Release**
(`workflow_dispatch`) runs semantic-release — it computes the version from the commits, tags, and
creates the GitHub release, using a PAT that bypasses branch protection. Its release commit holds
`packages/basalt-ui`, the refreshed workspace `bun.lock` and the apps' stamps (`prepare` ends in `make sync-self`; the workflow skips `isolated-basalt-ui` (`LEFTHOOK_EXCLUDE`), which refuses the mix). It carries no `[skip ci]`: the push runs CI on it, and the site follows at its next scheduled deploy (AGENTS.md § Deploy). **Publish to npm** fires on `release: published` and is the one holding
the OIDC identity that pushes to the registry **with provenance**.

The wrapper adds what a bare dispatch can't: a preflight (on `master` or detached, clean tree, pulled, the release notes, a proof
that matches the package, and `release-migrating.ts --check`), a dry run **always** first with the computed version and notes read back
before the real one is offered, one confirmation on the number itself, a follow-through to the
_publish_ run, and then a POLL of the registry until it actually serves that version — so a green
exit means "on npm", not "the release job finished". It polls for up to 3600 s, fails on an unexpected version, and exits 3 ("still propagating", not a failure: do not release again) when the registry still serves the previous version at the deadline.

**A proven head** (`scripts/release-proof.ts`). Only a full CI run counts, the nightly or a dispatch: a pull request's
and a push's run hold only part of the two browser matrices. A head is proven by a green full run on it, or by one on a
first-parent ancestor when all of these hold:

- that run ended at most 60 minutes before (45 at every check ahead of the last one, so a proof does not run out half way);
- no full run and no push run on `master`, for a commit after that one up to the head, ended in failure;
- the head's own push run is green (a skipped matrix counts). An unfinished one is waited for.

A full run going on the head, or on an ancestor and started under 60 minutes before, is waited for. A list or a history
that cannot be read leaves only the green full run on the head. The log and the dry run name the run stood on. The
proof is checked once more right before the publish.

A break in those last commits that only the wide matrix sees can ship: they passed their own push run, the nightly still
runs, and the cure is the next patch release.

`YES=1 make release` skips only the prompt. The wrapper's version gate is described in
`packages/basalt-ui/MAINTAINING.md` § Major lines; its constants live in `scripts/release.sh`.

**When to release:** § Who releases. Release only through `make release`, never by dispatching the workflow by hand:
`release.yml` is `workflow_dispatch`-only so that merged never means published. Say which version went out and why.

**Commit type discipline (affects npm versioning):**

- `feat:` / `fix:` — minor/patch release when published.
- `ci:` — CI/CD, lefthook, workflow changes; never triggers a release.
- `chore:` / `docs:` / `refactor:` — no release.

Which commit footers (`feat!:`, `BREAKING CHANGE:`) are allowed, and when a breaking change may
bump a major: `packages/basalt-ui/MAINTAINING.md` § Major lines; constants in `scripts/release.sh`.
