---
name: release-notes
description: Write or update packages/basalt-ui/releases/next.md, the notes the next basalt-ui release publishes. Use when preparing a release, or when `make release` or `make release-dry` says the notes are missing, empty or older than a commit.
---

`releases/next.md` is published as written: it heads the CHANGELOG.md entry and the GitHub release body, with the commit list collapsed under it, or on a major one line linking the full comparison (`scripts/release-plugin.ts`). You write it from the tree, commit it and ship it through a PR like code. No model runs in CI.

## Read

```bash
git fetch origin --tags
tag=$(git describe --tags --abbrev=0 --match 'v*' origin/master)
git log -1 --format=%H origin/master -- packages/basalt-ui   # the commit you cover
git log --format='%h %s' "$tag..origin/master" -- packages/basalt-ui
git diff "$tag..origin/master" -- packages/basalt-ui/migrations/areas
git diff --stat "$tag..origin/master" -- packages/basalt-ui/docs packages/basalt-ui/agent
```

An existing next.md already covers everything up to its `covers` sha: read `<sha>..origin/master` and add to it. Open a commit's diff when its subject does not say what changes for a user. Only changes under `packages/basalt-ui` exist here.

## Write

```markdown
<!-- covers: <the sha from git log -1> -->

# Rows you can pick from the keyboard

One or two sentences: what this release is.

### Table

- Rows can be picked with the keyboard.
```

- The `# title` line names what the release ships, in a few words a reader would repeat. It lands after the day on the changelog heading and in the GitHub release name (`v1.4.0 — Rows you can pick from the keyboard`).
- The reader uses the package and has never seen this repo. Write what they notice: what is new, what behaves differently and what they do about it, fixes worth knowing.
- A release that breaks leads with `### Breaking`, before every area. It breaks when a row marked `"since": "next"` (`rg -n -A3 '"since": "next"' packages/basalt-ui/migrations/areas`) makes an app edit something or look different: a rename, a removal, a rewrite, a newly required prop, a moved value, key or attribute. One bullet per break, on one line: what changed, what to do, and its command with the last tag's version, `` `basalt-ui migrate --from <x.y.z> --profile <profile>` ``. Do not repeat a break under its area. The first 3.0.0 is the story instead.
- Group by area, only the areas with something to say: Shell and pages, Tables, Cards and charts, Forms and controls, Tokens and styling, CLI, Agent layer, Setup and install.
- A changed behavior says how to adapt. A renamed or removed name links its row: `[MIGRATING.md](MIGRATING.md)` (the link is made absolute at release).
- No commit hashes, Issue or PR numbers, internal file paths or test and tooling changes.
- Short: one line per bullet, one idea per bullet. Merge the commits behind one change into one bullet; leave out what a user cannot notice. A minor fits a screen.
- Headings are `###`, bullets are single lines: the changelog page reads exactly that.
- Plain verbs and exact names. No adjectives like "powerful" or "seamless", no "we are excited". Say what it does.
- Verify each claim in the docs or the source. Do not describe what a commit subject only suggests.
- A major (or any release too big to digest commit by commit) is the story instead, and it celebrates: lead with what an app can now be built into and how it looks, not with the stack under it. Then how to start, what an app on the old major does (one short section pointing at `basalt-ui migrate`, MIGRATING.md and the `basalt-app` skill), and what may still move. Mechanics an agent reads in the docs stay out.

## Check

1. `bun scripts/release-plugin.ts notes <next version> <last tag>` renders what would be published. Read it once as the user.
2. Commit as `docs: release notes for <version>` (a package commit, its own), open the PR.
3. After the merge, `make release-dry` must pass its notes check. A `feat`, `fix`, `perf` or `revert` commit on the package landing after the `covers` sha makes it refuse again and name the commit.
