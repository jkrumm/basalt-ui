---
name: release-notes
description: Check the changie fragments of the next basalt-ui release and write the lead of a minor or major. Use when preparing a release, when `make release` or `make release-dry` says the fragments are missing, or when a change under packages/basalt-ui needs its release-note sentence (`bunx changie new`).
---

The notes of a release are the changie fragments in `packages/basalt-ui/.changes/unreleased`, one written with each change (`docs/release.md`). `scripts/release-plugin.ts` batches them into `.changes/<version>.md`, the one text of the GitHub Release, `packages/basalt-ui/CHANGELOG.md` and npm. No model runs in CI: you read the fragments back before the release, commit any fix through a PR and run the dry run. The commit list is not a source: it needs no reading.

## A fragment, when a change needs one

```bash
bunx changie new --kind <Breaking|Added|Changed|Fixed|Removed|Security> --body "<sentence>" --interactive=false
bunx changie new ... --custom Issues="4586 4625"   # the factory Issues this change answers
```

- `Issues` is set whenever a filed Issue led to the change (a lead names its own, plus any it fixes in passing). It renders as a hidden `<!-- upstream: 4586 4625 -->` mark, and an app's `doctor` retires the waivers that cite one: a missing id leaves them in place for good. Never name an Issue the change does not fix.

- The sentence is for a developer who uses the package and has never seen this repo: what is new, what behaves differently and what they do about it. Present tense, exact names, one line, no file paths, hashes, Issue numbers or internal words. Quote a body that holds `: ` in YAML single quotes (changie does).
- A rename or removal links its row: `[MIGRATING.md](MIGRATING.md#<anchor>)`, written relative to `packages/basalt-ui/CHANGELOG.md` (made absolute in the GitHub release).
- `Breaking` is a break (a row marked `"since": "next"` in `packages/basalt-ui/migrations/areas` makes an app edit something or look different): what changed, what to do, and `basalt-ui migrate --from <previous version> --profile <profile>`. One fragment per break, never repeated under another kind.
- No fragment for a refactor, a test, CI, internal docs, or the fix of a bug that never shipped (`Changelog: none` trailer).
- The gate also reads the sentence (`scripts/check-fragment-text.ts`, in `make check-fast` and CI): at most 300 characters, no commit prefix, repo path, Issue number or hash, and a `Breaking` one without its `basalt-ui migrate --from` line fails.
- Plain verbs. No "powerful", "seamless" or "we are excited". Verify each claim in the docs or the source.

## Before a release

```bash
git fetch origin --tags
tag=$(git describe --tags --abbrev=0 --match 'v*' origin/master)
git ls-tree --name-only origin/master packages/basalt-ui/.changes/unreleased/
git log --format='%h %s' "$tag..origin/master" -- packages/basalt-ui   # only to spot a feat or fix with no fragment
bun scripts/release-plugin.ts notes <next version>                       # what would be published; changes nothing
```

1. A fragment that answers an Issue carries `custom: {Issues: "<ids>"}`: the landing branch (`factory/<id>-<n>`) of the commit that added the fragment names it. Merging two fragments keeps both ids.
2. Read the rendered notes once as the user. Fix a wording, merge two fragments about one change, delete a fragment about something that never shipped (edit the files; they are plain YAML).
3. A `feat`, `fix`, `perf` or `revert` in that log whose effect an app can notice and that no fragment names gets its fragment now.
4. Each `Breaking` line's `--from` equals the last tag's version.
5. Run `make release-claim` before writing a lead; if it refuses, another lead is preparing the release, so leave it to them. A **minor** and a **major** open with a lead in `packages/basalt-ui/.changes/unreleased/lead.md`, and `make release-dry` refuses a minor without one. A minor's lead is one to three sentences on what the release means for the people who use an app, with no version number and no thanks; a title line is optional. A major adds a `# title` line (a few words a user would repeat) and says what the release makes possible: what an app can now be built into, not the stack under it, then how to start and what an app on the old major does (`basalt-ui migrate`, MIGRATING.md, the `basalt-app` skill). A patch has no lead and is refused while a lead is pending.
6. Commit the fixes as `docs: release notes for <version>` (a package commit, its own, with `Changelog: none` only if it is a feat or fix), open the PR. After the merge `make release-dry` prints the notes and leaves every fragment in place.

## Releasing

Only the lead of the release Issue releases, and a lead with one of the exceptions (`docs/release.md` § Who releases). Any other lead lands its change with its fragment and ends.

One command. Do not dispatch CI or take the merge lock yourself: the run waits for CI before the merge line and takes the lock (`docs/release.md` § One run, one merge window). A release retakes no proof pictures: `make proofs` does (§ Proof pictures).

```bash
env YES=1 make -C "$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")" release
```
