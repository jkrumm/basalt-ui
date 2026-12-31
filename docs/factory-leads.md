# Factory leads (v3)

- PR-only, rebase-merge only (never squash). Merge only when `make merge-guard` is clear: PR CI is green for that
  exact head, and a branch behind `origin/master` shares no changed file with master's new commits while master is
  green; otherwise rebase, push and wait for PR CI (`MERGE_GUARD_ARGS=--wait make merge-guard` polls the head's CI
  first, 45 min by default, `--wait-minutes <n>`). Local `make check` does not replace PR CI (where `factory` is installed it runs the browser suites on what the branch reaches; `CHECK_WHOLE=1` runs them whole).
- `packages/basalt-ui/**` and non-package changes are separate commits in one PR; what `make regen` writes is its own
  non-package commit. Never edit `CHANGELOG.md`.
- **After a rebase, run `make regen`** (under a minute, the package build; no slot, no browser): it rewrites every
  generated file the tree derives, the dogfood links in `.claude/`, apps/marketing's manifest digests and presets, the
  Astro matrix `.md`, the phone tiers of `table.css` and the oxlint presets.
  Commit what it writes, then land. `factory land` does this itself (`make merge-regenerate`): `.gitattributes` marks
  each wholly generated file `merge=generated`, so a conflict in one (`MIGRATING.md`'s digest) neither stops the
  rebase nor costs a new review. A new wholly generated file gets its line there. Nothing measured is committed, so a rebase never needs a matrix run: the Astro
  record holds budgets, and a size inside its budget changes no file (`docs/validation.md` § Astro matrix). On a
  conflict in a generated file, take either side and run `make regen`; `make merge-guard` refuses a stale one.
  `table.css` is generated only in its card and columns tiers (`scripts/gen-table-css.ts`): merge its other rules by hand.
  Never give `MIGRATING.md` `merge=union`, in `.gitattributes` or in the clone's `info/attributes`: it keeps both digest
  lines, which `make gen-check` refuses.
  apps/marketing's manifest merges key by key (`scripts/merge-json.ts`, a git merge driver `bun install` registers),
  so two branches that edit neighbouring skill files do not conflict in its digests.
- `make check` builds first; `bun run pre` is the inner loop (its unit step runs in a slot). A fresh worktree needs `bun install` and a package build.
- `make check-fast` runs no browser suite. The layout, quality-matrix and Astro-matrix jobs of the pull request's CI run on
  what the branch reaches; the unit suite runs whole on the pull request's CI too; a merge that run proved, or a push the master tip already contains (unless it changes what every Astro part measures), runs no job but `proven` and `warm` on master (`scripts/ci-proven.ts`), a push of the release lead or plan rows alone the job `notes`, a release commit the static jobs and the unit suite, any other master push the whole unit and layout suites and the matrices' core, and the nightly
  everything (a red run on master files a signal; `docs/validation.md` § What a CI run runs). Do not run them locally before
  a push. When a CI job fails, rerun only what failed (`make quality-matrix
  BASALT_MATRIX_ROUTES=<route,route>`; `make astro-matrix ASTRO_PARTS=<id,id>`; the failing layout file or
  `make layout-fast`), fix and push (`docs/validation.md` § The two quality matrices).
- The wave process is retired. Work comes from Issues and the plan rows `docs/plan/<plan>/<key>.yaml` (done ones under `done/`; `docs/plan.yaml` is empty). Leads rest on
  `docs/v3/CONTRACT.md`; `docs/v3/ARCHITECTURE.md` and `docs/v3/DIRECTION.md` are history and bind nothing; superseded specs live in git history and on `v2`.
- On a rebase conflict in a shared aggregator (export-surface shards, `consumers.json`, `bun.lock`) keep both sides or re-run its generator (`export-surface.mjs --update`, `gen-ui`, `bun install`).
- Verify a change with this repo's apps (`apps/playground`, `apps/expression`, `apps/playground-astro`, `apps/marketing`), never against pinned consumers.
- A plan row whose facts are only `brief: <path>` (and an optional `note`): that file on master is your complete
  brief. Read it first, ship by stating each of its `acceptance` lines met or not met, and where it conflicts with
  `docs/v3/CONTRACT.md`, the contract wins and the PR says so.

## Screenshots and visual checks without a dev server

A "screenshot", "before/after picture" or "visual check" acceptance line is met by `basalt-ui shot` on a built playground. Nothing here starts a server: `--dist` serves the built directory itself.

```bash
make build                                              # the package; the playground reads its dist
bun --filter @basalt-ui/playground build                # apps/playground/dist
cd apps/playground && ./node_modules/.bin/basalt-ui shot /kit/forms/choices --dist dist --out shots-<n>
./node_modules/.bin/basalt-ui shot detect --out shots-<n>   # no browser: the deterministic pass
```

Run the builds and the shot in a slot (`FACTORY_SLOT_REMOTE=0 factory slot run --name 'basalt-ui shot' -- <cmd>`: both write files a step host would not return). Rebuild before each round: the playground shows the package's dist, not its source.

- `--out` must not exist yet; each round takes a fresh `shots-<n>` (gitignored by `apps/playground/.gitignore`).
- Pictures land in `apps/playground/shots-<n>/png/`, named `<route>__<section or anchor>__<light|dark>__<viewport>__<state>.png`: `rest`, `hover`, `focus` for each anchor at 1800x1200 and 390x844, plus each section's contact sheets, `__sheet-<n>.png` (several for a tall one; `metrics.json` `anchors[].sheets` lists them). `board.html` and `metrics.json` sit beside them; `detect.json` lands there from the detect pass.
- ChoiceCard, as proof: the route `/kit/forms/choices` shows the `card` variant in its "Choice cards" section (the fourth section), so the focus ring is `apps/playground/shots-<n>/png/kit-forms-choices-0db3ad__section-4-562f24__light__1800x1200__focus.png` (and the `dark` and `390x844` siblings).
- A before/after pair: shoot before the change (`--out shots-before`), change and rebuild, shoot again (`--out shots-after`). Name both paths in the ship.
- `shot detect` exits 2 on a P0 or P1 finding (an off-scale value, document overflow, a state crop equal to rest); P2 and P3 are listed and do not fail.
- A route that needs a real app is `--api` and `--local-storage` on the same command (see `basalt-ui shot --help`); the playground needs neither.

If a route cannot be shot this way, a visual acceptance line is met by the layout test for the file (`packages/basalt-ui/tests/layout/*.layout.test.ts`, run with `make layout-fast`) and the quality matrix (`make quality-matrix BASALT_MATRIX_ROUTES=<route>`), and the ship says which.
