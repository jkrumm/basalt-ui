# Validation

The full gate, the layout suite and the browser and memory rules. Read this before running the layout suite or the package build, or when a `make check` failure is not explained by the root file.

`pre` runs the unit suite; the **layout** suite (real CSS geometry in Playwright's headless shell, 127 files and
~2300 tests, about half a second each, nearly all of it opening a page: 18 min measured on a loaded host) stays out of it and is reached by `make layout`, by `make check`, by a pull request's CI, or
by hand in part by `make layout-fast`, as up to three shards side by side (`scripts/ci-lanes.ts local`: packed by measured seconds, one browser and one fixture build per shard, `tests/layout/harness/shared.ts`) (`scripts/layout-select.ts` picks the files by name and by list: a changed layout test and fixture,
the tests named for a changed `src/` file, its folder, the fixture that imports it, or a test that reads it by path (the tier sheet `src/table/table.css`) or imports a helper that does; a change no name places runs a
6-file smoke set; a changed playground route, demo or auth file runs the spacing, cursor and fill sweeps, which open every page, `PAGE_SWEEPS`; a changed `src/table/` file runs the kit pages that render a table, `TABLE_PAGES`; a change no page can see, such as docs, scripts or unit tests, runs none). The pick is a heuristic, so master's CI
holds the full suite. `make check` builds FIRST on
purpose — `pre`'s lint (it loads `basalt-ui/lint`) and the playground's typecheck both resolve through `dist`, so a
check that built last would grade the previous build.

**The dist-reads-not-src footgun spans two builds you have to trust in order:** the playground's
typecheck resolves `basalt-ui/*` through `node_modules` → `dist/**/*.d.ts` even though Vite aliases
it to `src/` for the running app, so a new/widened export is invisible to `bun run typecheck` until
`bun run build` runs. `packages/basalt-ui/MAINTAINING.md` names the third footgun (a CLI verb reading `dist`) in the
same family — build before trusting a typecheck or a lint run that spans both packages.

**Pack-test (the dist gate, runs in CI):** `bun pm pack` + scratch-install of the tarball. The
playground runs its scripts from `src/` (its styles and `basalt()`'s graph come from `dist/`) — the
pack-test is what proves the published artifact resolves. Its last step, `scripts/pack-consumers.sh`,
is the install path from an empty directory: a create-vite app through `init --profile app`, a build
with no further install, a server render of the start page, an eject round trip ending in `doctor`,
and a removed framework peer that fails `doctor` and the build gate until the gate's own line restores it, then an Astro project through `init --profile site` and `astro build` (no module script on
a static page, one island on the island page).

`make check` is the local equivalent of CI (`.github/workflows/ci.yml`): it runs the generation sync
checks, builds first, then `pre` (fmt:check + lint + typecheck + check-budgets + unit
tests), the layout suite, the coverage and agent-doc-drift gates, and the pack-test. CI runs the same gates as parallel jobs of one matrix (checks, unit, the layout suite sharded by measured seconds (`scripts/ci-weights.json`), `quality-matrix` (`make quality-matrix`, one job of at most 60 cells at `BASALT_MATRIX_CONCURRENCY=3`; the whole matrix is four jobs, `BASALT_MATRIX_SHARD=<i>/4` keeping every fourth cell, `tests/quality/matrix/shard.ts`), `site` (builds basalt-ui.com, runs `basalt-ui sync` and `doctor` on apps/marketing, then `measure.ts --check --browser` against `apps/marketing/site-budgets.json`), and `gate`, which runs `make check CI_SPLIT=1` (= `make ci-gate`) and then the pack test: only the steps of `make check` no other job runs, namely the
generated-file gates, the literal, recipe, README and playground-lint checks, guard-completeness and the test
ledger, then the pack test) behind one final `ci` job, so the run-level result `make merge-guard` reads still means
everything passed. Every step of `make check` runs once in a full run. The `ci` job also asserts that each layout shard ran as many files as the plan gave it, and on a whole run that the plan covers every `*.layout.test.ts` file (`scripts/check-layout-shards.ts --planned` over the shard logs), and that the quality-matrix shards ran every cell of every matrix file they were given (`scripts/check-matrix-shards.ts`: each shard's file count and its `matrix-shard <i>/<n> ran=K total=T` line, T the cells the selector counted for a selection); a step added to `check`
belongs to `ci-gate` unless the `checks`, `unit` or `quality-matrix` job already runs it. `make check` runs them in sequence and is unchanged without `CI_SPLIT=1`; `make check-fast` (a lead's check, `project.yaml` `checks`) is the same without the three browser suites (layout, quality matrix, Astro matrix) and with the unit step narrowed to the files the branch's changes reach (`make test-fast`, below). The browser suites of a lead's change run in its pull request's CI, on what the head reaches (below), and `make merge-guard` demands that run green; master's CI runs the whole unit and layout suites and the matrices' core, and the nightly run everything. `make check` exits
non-zero on the first failure and writes only gitignored output (`dist/`, `*.tgz`). `pre` alone is
the fast inner loop. Its last step, the unit suite, is `scripts/unit-test.ts`: consecutive `bun test` processes (the five
ts-program files alone, the rest in chunks of 40), peak ~2.2 GiB resident where one process held 6.1 GiB. It runs through
`make test` in a host test slot named `basalt-ui unit` (`factory slot run`, one name per project, never per worktree), like the layout suite; never run a bare whole-repo `bun test`
from a lead session, scope it to the files you touched (`bun test <path>`) and leave the full suite to `pre`.

The static steps of `make check-fast` and `make check` (lint, typecheck, budgets, the builds, the contract and doc gates, the app doctors, the pack test) run as one `basalt-ui static` slot step per stretch (`static` in the Makefile): the recipe under it runs no slot of its own, and the unit steps keep their own slots. The `basalt` hook (`lint --hook post-edit`) is not slotted: it scans only the edited file, about 0.7 s per edit on the mini.

**`make check-fast` runs red-first.** A failed run costs what ran before its first red, and the longest step is the unit one, so the order is: the release-notes gate, the first static stretch (the builds, `pre:static`, then `check-gates`: the two app doctors, the coverage, agent-doc-drift, contract-frozen and guard-completeness gates, the contract tests), the unit tests the branch reaches, and a second stretch (the app builds, then the pack test when `scripts/pack-select.ts` picks it). `make check` keeps its order and runs `check-post` (`check-gates`, then the whole pack test). The pack test builds, packs and scratch-installs the tarball, several minutes in a slot, and CI's `gate` job runs it on every pull request head (`make merge-guard` demands that run), so a lead's own run proves the same head twice unless the diff can change the tarball: a build, pack or install input (the manifest, the lockfile, tsup and tsconfig, `agent/`, `blocks/`, `configs/`, `bin/`, `migrations/`, the pack scripts, `src/cli/`, `src/lint/`), a shipped file added or deleted, a `src/` file deleted or renamed, or an added import of an undeclared or entry-owned package (in `tokens`, `charts` and the root barrel, any import out of the folder). `bun scripts/pack-select.ts` prints `yes` or `no` and the reason; a base it cannot resolve says `yes`. A component, hook, stylesheet or document change leaves the pack test to CI.

**A failed run stops early.** A slot minute spent after the first failure is lost, so the steps that run in a slot stop at it:
`scripts/unit-test.ts` starts no further process and kills the running ones, and keeps the files of the failed process in
`node_modules/.cache/unit-test-failed.json`; the next run puts the processes holding them first (`scripts/unit-order.ts`), so a
fix is proven in one process before the rest runs, and a green run deletes the file. The layout, layout-fast and
quality-matrix steps pass `--bail` when `factory` is installed (the Makefile's `bail`), so they end at the first failing
test. A failed run therefore shows the first failure, not all of them: fix it and run again. `layout-fast` also remembers
what failed (`scripts/failed-first.ts`, `node_modules/.cache/failed-layout-fast.json`): the next run puts the failed test
files first, so a fix that is not whole fails in seconds instead of at the late test that took minutes to reach; a green
run forgets. CI runs its own steps, never
passes `--bail`: within a job it reports every failure, and a master or dispatch run reports every job's, while a pull-request run cancels its other jobs at the first red one, so its list may be incomplete. A passing run runs the same files either way.

## Steps off the mini

Five steps may run off the mini (`project.yaml` `steps`, each a Makefile `$(call slot,<name>)`): the factory's step host builds `tools/step-image/Dockerfile`
(Ubuntu 24.04, bun, the `.nvmrc` Node, jq, Chrome, `playwright-core`'s chromium-headless-shell, DejaVu as the fallback
face, as on ubuntu-latest; it builds for linux/amd64 and linux/arm64) and runs the step's command in it with its `carry`
paths brought along. The make recipe's other lines (builds, `browser-shell`, the test picks) run on the caller's host, and
the host sends no file back.

| Step             | Make target                        | In front of the slot                              | In the slot                                                                        |
| ---------------- | ---------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `unit`           | `test`                             |                                                   | the whole unit suite                                                               |
| `unit-fast`      | `test-fast`                        | the pick (`unit-test.ts --changed --pick`)        | the picked run, `bun test --changed=<merge base sha>` for the rest                 |
| `layout-fast`    | `layout-fast`                      | the pick (`layout-select.ts`), failed files first | the picked files and the harness                                                   |
| `quality-matrix` | `quality-matrix`                   | the pick (`matrix-select.ts`)                     | the picked cells, two at once, three when the grant has 3 cores and 2560 MiB       |
| `astro-matrix`   | `astro-matrix`, `astro-matrix-run` | the pick (`--astro`), the Astro build or builds   | measure, judge, site pages (`UPDATE=1` writes the record, so it stays on the mini) |

A green run on the step host leaves no `.astro-matrix/` or failed-test memory in the caller's checkout; a red there runs
again on the mini, which leaves both. `quality-matrix` reads each app's `.basalt/sources.css` (gitignored, written by the
app's build), so it is carried. Measured there 2026-11-30: the whole layout suite 53 min one file at a time, the whole
quality matrix (then 426 cells) 31 min at three cells (2055 MiB peak), the whole Astro matrix 8 min. A whole quality
matrix or a whole layout suite is no lead step. Natively on arm64 (the MacBook's VM, 4 granted cores, run by hand
2026-12-01): `unit-fast` 285 s against 626 s on the VPS for the same selection, the whole unit suite 241 s, the whole
layout suite 506 s in three shards, the core quality cells 176 s, the whole Astro matrix 438 s, all green. A host runs
the image natively only when its `FACTORY_STEP_HOSTS` entry says `linux/arm64`.

The host reuses its worktree, so the playground's route tests write `routeTree.gen.ts` on every
run and never trust the one they find. A red run there with no test names is reproduced from the host's copy (`~/factory-steps/basalt-ui/<slot>`: the
failed process's files are in its `node_modules/.cache/unit-test-failed.json`). For the unit steps the
host grants cores and memory (`FACTORY_STEP_CORES`, `FACTORY_STEP_MEM_MIB`) and `scripts/unit-test.ts` runs up to
`min(cores, memory / 1 GiB, 6)` processes at once, while the sum of their estimated peaks (`HEAVY_MIB`, measured per file) stays under 2 GiB, the step's peak budget (`UNIT_PEAK_MIB` overrides; the CI job sets 16384) (`scripts/unit-parallelism.ts`); unset, as on the mini and a bare `make test`, it
stays serial; the CI unit job sets 4 cores and 16 GiB and runs at width 4. On 2026-12-01 a run at width 3 held 2535 MiB on the step host: a chunk reckoned at 900 MiB held 1619 beside a 920 MiB process. With the files behind the heavy chunks in processes of their own and the estimates set from the step host the factory read 1468 to 1839 MiB over three runs (2597 on the same tree before). Each process line now prints its own peak; a parallel run adds the estimate and, on Linux, says `over` when it is too low (its subprocesses not counted): put the file behind it into `HEAVY_MIB`, or raise that entry. Peak measured serially 2026-11-21: 1.78 GiB for the largest process (gen-llms); since 2026-11-22 `gen-llms` reads its signatures, option types and glossary from one shared TypeScript program (`packages/basalt-ui/scripts/llms-signatures.ts`; the program alone went from 1.5 to 0.95 GiB and 7 to 3 s with `llms.txt` byte-identical, and the `gen-llms.test.ts` process peaked at 1.4 GiB then; measured again 2026-11-29 it holds 1.6 to 1.75 GiB, the `HEAVY_MIB` value of 1750 MiB), a process `bun run build`, `pack-test` and the doc-drift gate each start; six in parallel measured 3.9 GiB (2026-11-17), which the budget now bounds. Every process runs with `--timeout 30000`, because a host 1.7x slower under parallel load took 5 to 8 s
for tests that take under 3 s on the mini. `FACTORY_SLOT_HOST=vps make <target>` pins one run there, `FACTORY_SLOT_REMOTE=0` keeps one on the mini.

## What a CI run runs (`.github/workflows/ci.yml`, `scripts/ci-plan.ts`)

One workflow, three modes. The first job, `plan`, asks the selectors and writes the plan as job outputs and as the run's summary, which names every selected file, route and part and why.

| Run                                 | Static jobs (checks, gate, node-cli, site) | Unit and layout                                                              | Quality matrix and Astro matrix                                                            |
| ----------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| a pull request head                 | whole                                      | what the changes reach: `scripts/unit-test.ts --changed`, `layout-select.ts` | what the changes reach (`matrix-select.ts`): one job of at most 60 cells, at most 24 parts |
| master (a push)                     | whole                                      | the whole suites, the layout one in four jobs                                | the core cells in one job, one Astro part per family                                       |
| the nightly (01:23 UTC), a dispatch | whole                                      | the same                                                                     | every cell in four jobs, every part and the site pages (jobs named `whole …`)              |

Nothing reached starts no job. A layout selection earns one job per 600 s of tests (as the weights sum them). A layout job runs three shards side by side (`scripts/ci-lanes.ts`), each its own `bun test` process, browser and log: a layout test mostly waits for its page, so three finish in a third of the time on the runner's four cores (`docs/v3/verdicts/ci-cost.md`). It builds the package and both apps and compiles the fixture's Tailwind sheet before they start, and no shard rewrites one of them (`BASALT_LAYOUT_PREPARED`: `one-look/tokens-install` then packs the built `dist` instead of building it again under the other shards' feet); a layout test that writes a file of the checkout reads that variable. The shards are packed by measured seconds (`scripts/ci-weights.json`, the median of each file's seconds over green runs: a layout file's from the `layout-seconds` lines that end a layout job's log, a unit file's from the unit job's log; `bun scripts/ci-plan.ts weights <run-id>...` writes both again from runs that ran everything, and a run that ends its shards more than 20 percent apart warns). The `checks` job runs the typecheck programs side by side (`bun run --parallel 'typecheck:*'`; `bun run typecheck` runs the same scripts one after another, which is what the mini's memory budget counts). The final `ci` job fails when the plan or any job did not succeed, or when a shard ran fewer files or cells than the plan gave it.

**A red pull-request run stops its other jobs.** Every job after `plan` is an entry of one matrix (`parts`, the list is `planJobs` in `scripts/ci-plan.ts`), because GitHub's `fail-fast` stops only the jobs of its own matrix: on a pull request the first red job cancels the ones still queued or running, and the run ends `failure` because `ci` fails on the matrix's result. A suite with nothing selected has no entry, and a step belongs to its job through `if: matrix.kind == '<kind>'` (`scripts/ci-plan.test.ts` holds the two lists together). A `gh run cancel` from a step is not used: the run would end `cancelled`, which `make merge-guard` passes over as superseded, so a red head would read as one with no run. Master, the nightly and a dispatch never stop early.

- **Master** shares one concurrency group: the run in flight finishes and a newer push replaces the one waiting, so the newest head always gets a run and a burst of merges costs one or two. A red run on master files a signal (`project.yaml`, `signals.github.checks`); the factory reads the newest master head only, so a push run also writes its verdict there as the commit status `full-suite` and the nightly, or a dispatch of master's newest head, as `nightly-matrix`. The nightly's matrix jobs are named `whole …`, so a push's green core heals no red of theirs. The summary of a red run names the first failing test or cell and the commits since the last green run that proved as much (`scripts/ci-report.ts`). A regression a selection missed in the unit or layout suites is found minutes after the merge, one in the matrices by the next night.
- **`make merge-guard`** accepts the pull request's selected run: it is CI green on the exact head. `scripts/release.sh` (`ci_green`) demands the run that ran everything on the head it releases: the nightly on that head, or a dispatch, `gh workflow run ci.yml --ref master -f sha=<sha>`.
- **Static lanes** for a change that touches only documents or `apps/marketing` are not taken: such changes are a small share of merged pull requests, and the static jobs are about eight runner-minutes.

## Unit tests the branch reaches (`make test-fast`)

`make check-fast` runs `pre:static` and then `make test-fast` instead of the whole unit suite: `scripts/unit-test.ts --changed`
(the same processes and the same bunfig). `scripts/unit-select.ts` picks the files in two parts: every file outside the
`always-on` set runs through `bun test --changed=<merge base>` (bun's own module graph: the tests that import, through any
chain, a changed file), and the always-on set runs whole. That set is the tests an import graph cannot see because they
read files or spawn tools: every test outside `apps/` and the `packages/basalt-ui/src/<folder>/` folders (`apps/` runs whole once a file of the package changed: it imports the package by name, which resolves to `dist`, never to the changed `src`; so does a `src/<folder>/` test that lists a directory, since it sweeps files it never imports) (the root `tests/`,
`scripts/`, `packages/basalt-ui/{scripts,tests}`, `tools/`, the files directly in `src/`), minus the `SLOW` list (8 to 90 s
each, covered by a script gate of `check-fast` or reached by the graph), plus any test whose text names a changed file by
its file name or its last two folders (`fixtures/hook`, `src/cli`), `SLOW` ones included: they read fixtures and spawn bins, which are not imports. A change to a `package.json`, `bun.lock`, `bunfig.toml`, a `tsconfig`, `tests/setup/` or the unit scripts
runs the whole suite. The price is stated in the script: a test that covers code the branch did not touch fails in master's full CI run,
not here. A pull request's CI run runs the same `--changed` selection; only master's CI run and `make check` run the whole suite (`scripts/unit-test.ts`, `make test`). Measured
2026-11-18 on the mini under load: the always-on set is 97 files, about 104 s of the ~330 s the 200 files outside `src/`
and `apps/` cost, against a whole suite of 412 s. On the mini `test-fast` runs up to three processes at once (`UNIT_WIDTH`, while their estimated peaks stay under 2048
MiB, the step's peak budget: it was 2816 until 2026-12-02, when `check-fast` peaked at 2.2 to 2.6 GiB with `gen-llms-assert` beside `migrating-imports`), the longest first by each file's measured seconds, so they end together; which files share a process does not
change. A step host sizes the run from its grant under the 1792 MiB budget, which keeps the chunks one at a time there. `test-fast` takes the slot `unit-fast`, never `unit`: the factory learns
a step's time and peak by name. It picks in front of the slot, on the working tree, and the run takes the merge base sha
and the always-on files, so it picks the same tests on the step host (§ Steps off the mini), whose copy is a commit of
that tree (2026-11-30: the same files per process on both).

**The surface tests are always on only when a change can reach what they read.** `gen-llms.test.ts`, `gen-llms-assert.test.ts`, `migrating-imports.test.ts` and `tests/agent-doc-drift.test.ts` parse the whole package with ts-morph or the TypeScript checker (1.2 to 1.75 GiB each, which also keeps the step to one heavy process at a time) and made up about 57 of the ~100 s the always-on set costs. They check that the generated llms.txt, MIGRATING.md and the agent docs agree with the package's export surface, which only an export or a document change moves (`check-agent-doc-drift` in `make check-fast` also holds the agent-doc half; a `package.json` change selects the whole suite). They join the always-on set when the branch changes a document (`*.md`, `llms.txt`), a file under the package's `scripts/`, `agent/`, `docs/`, `migrations/`, `configs/` or `blocks/`, `src/surfaces.ts` or `src/cli/`, or when it adds, removes or edits an `export` line of the package's `src/`, deletes a source file or adds one that exports (`exportsChangedSince` in `scripts/unit-select.ts`; git unable to say counts as yes). Otherwise they run only when `--changed` or a file name selects them, and master's full run holds the rest.

## Memory ceiling of a test process

Every bunfig the suites run under preloads `tests/setup/memory-ceiling.ts` first: a thread of its own reads the
process's memory four times a second (on macOS the physical footprint, which counts compressed and swapped pages;
resident size falls while the kernel compresses a runaway heap) and kills the process over 4 GiB, with the command and
the reason on stderr. `BASALT_TEST_MEM_CEILING_MIB` sets the ceiling, 0 switches it off. It covers a bare
`bun test <file>` as much as the processes of `scripts/unit-test.ts`, because the runaway it was built for was a bare run.

The cause it bounds: a test whose code never yields. On 2026-11-23 a lead ran
`bun test apps/playground/src/demo/kit-routes.test.tsx` against a form that got a fresh `defaultValues` object on every
render; the run printed nothing, `--timeout` never fired (it is a timer on the stuck thread) and the process reached
60 GiB of footprint on the 32 GiB mini before the ten-minute command timeout and a manual stop ended it. Replayed
2026-11-30: about 150 MiB a second, 6.1 GiB after 37 s. To find such a test, run the file one test at a time with `-t`.

A whole suite in one process is past the ceiling too, so `bun run test` runs `scripts/unit-test.ts`, which takes
paths to narrow it (`bun run test apps/playground`). A failed
`toEqual` on a DOM node is the one matcher the short node printer of `tests/setup/dom.ts` does not reach (262 MB of
message for a dialog with an input): compare an element with `toBe` or `toBeNull`.

## The two quality matrices

The **whole** quality matrix is every route at two cells (1800 light English, 390 dark pseudo-locale), every page at two
hover cells (502 on 2026-12-01), and every playground route at 390 in each shipped language: the layout checks alone
(`fit`, `labelCut`, `labelOverlap`, the overflow sweep), the language set through the playground's own switch. It runs once a night on master. A pull request, a push to master, `make check` and a
lead run at most 60 cells in one job. The **core** (`tests/quality/matrix/core.ts`, 51 cells, each with what it guards) is
one cell per guarded thing: a component family or shell layout at the view where it breaks, and one page per hover
behaviour, plus one cell per shipped language (a pull request runs no other language cell of the routes it
reaches). It was picked from the red runs of 2026-11-01 to 2026-11-30 (35 of 502 cells ever failed). A new family or hover
behaviour adds its line there; `core.test.ts` holds the list to 60 and to routes that exist.

`make quality-matrix` and `make astro-matrix` run what the branch reaches, so a lead names nothing; `make check-fast` runs
neither. `scripts/matrix-select.ts` picks from the merge base and prints why on stderr (`--base <ref>`, default
`origin/master`, through the working tree, so it also answers what a branch will reach); a pull request's CI run asks the
same question of its head, and `make merge-guard` refuses a head without that run:

| Changed file                                                                                                                                                  | Quality matrix                                         | Astro matrix (`--astro`) |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------ |
| none of the matrix's inputs                                                                                                                                   | skip                                                   | skip                     |
| the matrix's own code (`tests/quality`, `tests/support`, `src/testing/quality.ts`; the Astro scripts, config, registry)                                       | the core                                               | the smoke set            |
| a new route file (its path is not in the merge base)                                                                                                          | its page (a layout: every page under it), past any cap | those parts              |
| an additive registry, scenario-info or `demo/series.ts` diff                                                                                                  | the new scenario routes                                | (not an input)           |
| a module some pages import, through any chain                                                                                                                 | those routes, every cell of each                       | those parts              |
| a module the app shell or the Astro layout reaches (a token sheet, `table.css`, a shared primitive), a manifest, a deleted file, a file the graph cannot read | the core                                               | the smoke set            |
| the site (`apps/playground-astro/site`, its config, `site-pages.ts`)                                                                                          | (not an input)                                         | also the site pages      |
| a source no page imports (a test, a CLI module, a package gate)                                                                                               | nothing                                                | nothing                  |

The graph is `scripts/import-graph.ts`: Bun's transpiler scans each module's imports (type-only ones dropped), `basalt-ui/<subpath>` resolves through the package's `exports` to the source the unbundled build mirrors, CSS `@import`s are followed; a route renders its own file and every layout above it, a scenario page the scenario route plus its registry entry's module. The matrix serves two apps, the playground and the expression app (`apps/expression`, the expression trial scenarios): each is bundled and served on its own port, `scripts/matrix-select.ts` models both, and the route names every scenario keeps (`/scenarios/expr-n87`) say which app serves them. A local import that resolves to no file fails `scripts/matrix-select.test.ts`, so a gap in the resolver cannot read as "no page reached". It follows modules, not symbols: an import from a barrel (`basalt-ui/page`) reaches everything the barrel re-exports, which is why most of the chart and card internals sit in the shell's reach and select the core.

A reached set runs whole while its cells fit 60 (its parts 24 in the Astro matrix); past that, the core plus an even sample of the reached pages up to the cap; a reach of more than half the pages is the core alone. The Astro smoke set is one part per family (7). `QUALITY_MATRIX=sampled` runs the core, `ASTRO_PARTS=all` every part and the site. `make astro-matrix-run ASTRO_PARTS=<id,id>` measures those parts and their families' pages, and `matrix.ts` judges only what it measured and refuses to record a partial run.

**The overflow sweep is a cell's last step** (`tests/quality/matrix/assertions.ts`), and stays last. After `quality.overflow`'s resizes, headless Chrome can deadlock the renderer's main thread in a later `elementFromPoint`: the cell sits in `focusNotObscured` until its 90 s timeout, and the failure reads `focusNotObscured: evaluate: Target page, context or browser has been closed` (master runs 46459145941, 46476895356, 46496378283, on three routes; sometimes with a ring read mid-fade first). On a hosted runner the sweep-first order hung 16 times in 7208 cells of two routes, sweep-last 0 times in 8435. In the hung renderer the main thread waits in `pthread_cond_wait` with every other thread idle, and no longer answers `Debugger.pause`; `--disable-gpu`, installed Chrome, transitions off, and two frames before the hit test each still hung.

**When CI's matrix fails:** the `quality-matrix` job log names the failing cells; rerun only those routes locally, `make quality-matrix BASALT_MATRIX_ROUTES=/table,/scenarios/expr-n87` (the Astro one: `make astro-matrix-run ASTRO_PARTS=<id,id>`), fix, push, and let CI run again. The same holds for a red `layout` job: `make layout-fast`, or `bun test` on the failing file with the layout bunfig, in a slot (`factory slot run -- <command>`). Never run the whole matrix locally before a push.

## Layout suite

- **The layout suite needs the headless shell.** It runs in CI and `make check`, in part by `make layout-fast`, never in `pre` or `make check-fast`.
  The layout suite, the quality matrix and the print controls run on Playwright's chromium-headless-shell
  (`make browser-shell` installs it, a no-op when cached; CI caches it); `BASALT_TEST_BROWSER=chrome` runs them on
  installed Chrome instead (`tests/support/test-browser.ts`). Screenshots a person judges (`scripts/evidence`,
  `src/cli/shot`, the playground shots) stay on installed Chrome.
- **The spacing guard** (`tests/layout/spacing-guard.layout.test.ts`, measurements in `spacing-guard/geometry.ts`) opens every stop of the playground's tour (read from the nav model, so a new stop needs no edit) at 1800 and at 390 with classic 11 px scrollbars, which the headless shell and a trackpad Mac hide, and fails on real geometry, tolerance 1 px: a surface or a scroll region inside it with unequal insets left and right (scrollbar included), a node drawn over a scrollbar, a scrollbar for four pixels of overflow or none (an always-on `overflow: scroll`, except the empty vertical track of a reserved gutter), siblings in a row on different top edges, a declared gap off the spacing ladder, and a framed child that starts 1 to 7 px off the plain sibling above it. It launches its own browser without Playwright's `--hide-scrollbars`. A scroller with inset content takes `[scrollbar-gutter:stable_both-edges]`; `ScrollArea` and `VirtualList` reserve the bar's room by default. Each rule has a seeded offender in the same file; a rule that finds nothing on a tour page is proved by that offender, not by the pages. A chart legend's gap is its hit-target arithmetic and is exempt. The classic bars go on after the page settled, and an element that declares `scrollbar-width: none` gets none (`markBarless`): forced onto the segmented track, Chrome added a stray horizontal bar or not depending on which layout pass met the track's vertical one.
- **The layout suite is a memory budget.** The harness closes each test's browser context in `afterEach`
  (a page from `beforeAll` lives until the file's browser closes); before that, one run held 13 GB of
  Chrome. Measured on the mini (2026-11-16, peak `footprint` phys_footprint of the browser tree, 2 s samples):
  layout suite 244 MiB on the shell (5 processes, 642 s) against 614 MiB on Chrome (11 processes, 768 s); quality
  matrix 447 MiB (5, 185 s) against 981 MiB (8, 505 s); pass sets identical. `make check` and `make layout` run it through `factory slot run` when `factory` is installed, so two
  leads' browser steps never overlap, and `project.yaml` declares a `browser` lane for rows that add browser work.
- **The quality matrix's `bun test` process is the other half of its peak.** Measured 2026-11-19 (summed resident size of the process tree, 1 s samples): 1872 MiB peak, about 850 MiB of it bun and 1000 MiB the Chrome tree. Three causes, all in the bun process: the playground was bundled by `Bun.build` in it (the two bundles' working set stayed resident; `tests/quality/matrix/build-playground.ts` now runs as a child that exits), every closed browser context stayed in the harness's list, and `quality.axe` ran axe's default partial-result protocol, which Playwright's connection holds at ~50x the payload (5 MB on `/table`, +300 MiB of resident memory per scan; `setLegacyMode(true)` returns the finished result in the page instead). Peak after: 1430 MiB. A matrix test that returns a large value from `page.evaluate` pays that factor again.
- **`make check-fast` peaked at 3 GiB (p90 3047 MiB, 2026-11-19) in two places, neither a browser.** Measured 2026-11-20 (`/usr/bin/time -l`, the largest process): `check-agent-doc-drift.ts` 2965 MiB, because `checkBSrc` held every source file as an array of one-character strings and compiled a `RegExp` per line and name on top of the 1.4 GiB checker program that `gen-llms` builds on import (now 1.6 GiB, 4 s); and `shell/commands/shortcut-overlay.test.tsx` 2.9 GiB in one test, because `waitFor(() => expect(overlay()).toBeNull())` printed the whole open overlay's DOM into the failure message on every poll (now 141 MiB, 0.4 s). The cause was Bun's formatting of the received node, 10 MB for a two-element body: the happy-dom preload (`tests/setup/dom.ts`) now prints a node as its opening markup, held by `tests/dom-inspect.test.ts`, so a polling matcher on an element is cheap again. The root `typecheck` runs its package typechecks (basalt-ui, playground, marketing) and the evidence `tsc` one after another (about 2.0 GiB summed in parallel, and no wall time saved by it). The package's own `tsc` (the largest program) peaked at 2.7 GiB on four checkers and 1.9 to 2.2 GiB with `--singleThreaded` (2026-12-02, `/usr/bin/time -l`); `GOMEMLIMIT=1700MiB` on it holds 1.67 GiB at the same 8 s, where 1200 MiB thrashes the collector (23 s). `make check-post` runs the doc-drift gate under `bun --smol`: 1.9 GiB to 1.66 GiB, same 4 s.

## Astro matrix

The site pages beside it (`apps/playground-astro/site/`, built by `bun run build:site`, checked by `scripts/site-pages.ts` as the last step of `make astro-matrix-run` when every part runs or the site changed, `ASTRO_SITE=1`) hold a layout shift of 0 on every guide and on `/showcase/`: each is loaded in a viewport as tall as the page, so every shift is in view and every island hydrates at once, with its scripts held back so the static picture paints first. A shift counts from the moment every face is loaded, and one under 0.0001 (a pixel of rounding on a page this tall; the chart jump this gate was written for read 0.0005 and more) is not counted. The measured table is `.astro-matrix/site-pages.md`, kept with the matrix artifact. `apps/marketing/scripts/measure.ts --browser` holds basalt-ui.com's guides to the same 0 (`guideCls` in `site-budgets.json`).

`apps/playground-astro` is the Astro beside the Vite playground: Astro 7 with `@astrojs/react` and Tailwind 4 (`@tailwindcss/vite`), consuming the package's built `dist` the way an Astro site installs it. Every part has one demo module (`src/parts/<family>/<id>.tsx`, data from the Vite playground's fixtures) and an entry in its family's `index.ts` (what it covers, and whether it needs JavaScript: `none`, `enhance` or `required`). `scripts/gen-pages.ts` writes the pages before every build, because a client directive works only on a component imported by name: one page per part and mode (no directive, `client:visible`, `client:idle`, `client:load`, `client:only`), one per family and mode, and a baseline island.

**One command:** `make astro-matrix` builds the package, builds the playground once (`bun --filter @basalt-ui/playground-astro build` alone), measures the parts the branch reaches and checks the result. `scripts/measure.ts` serves `dist` and loads every page in the headless shell inside the `astro-matrix` slot (about 5 minutes for 90 parts): whether the server rendered the part, the static section against the client:only section at 1440 and 390, light and dark (size, text and a pixel diff, side-by-side pictures in `.astro-matrix/shots`), console and hydration errors, the layout shift and LCP of each page, and the gzip bytes of its scripts (the inline island runtime included) and stylesheets. The baseline island's files are the framework runtime; a part's further-island cost is what its page loads beyond them. `scripts/matrix.ts` judges the run against `docs/v3/verdicts/astro-matrix.json` and renders `astro-matrix.md` from that JSON alone; causes read from the source and their plan rows are `src/parts/findings.ts`.

**The loop:** CI's `astro-matrix` job runs `make astro-matrix-run` for the parts a pull request's changes reach, one part per family on a push to master and every part in the nightly run, and `make check` runs every part (`make check-fast` runs none; § The two quality matrices: `ASTRO_INPUTS` in `scripts/matrix-select.ts` is the package, whose build the matrix measures, the Vite playground's demo fixtures, the app, the record, the root manifest and the lockfile). The record (`docs/v3/verdicts/astro-matrix.json`) holds what is judged, never a measured size: per part its verdicts and three gzip budgets (the most JavaScript any hydrating mode's page loads, the further-island share of it, and CSS), per family its JavaScript budget per mode, the island runtime's budget, and the reason of each raise. A budget is set at the measured size plus 1 KiB (`BYTE_SLACK` in `scripts/matrix.ts`) and never lowered, so a build that measures inside it rewrites nothing and two branches that change the package rebase over each other with no re-record. Every run writes the whole measured table (each size, LCP, CLS, pixel diffs, the side-by-side pictures in `shots/`, the exports no demo renders) to `apps/playground-astro/.astro-matrix/matrix.md`; CI keeps that directory as the job's `astro-matrix` artifact. The check fails when a part the record calls static-clean is not (more than 4 changed pixels in a view, `PIXEL_TOLERANCE`), when a page's JavaScript, further-island JavaScript or CSS is past its budget, when a page without an island loads any script, or when the `.md` is not the JSON's (a unit test in `scripts/matrix.test.ts` and `matrix.ts --check-render` check that too, with no browser). A part that grows past its budget on purpose raises it: `make astro-matrix-run ASTRO_PARTS=<id> UPDATE=1 REASON="<why>"` rewrites that part's line and the `.md`; the review sees the raise and its reason. `UPDATE=1` also records a new part and a flipped verdict; an improvement is reported, never failed, and never rewrites a budget. A fix row from the matrix proves itself the same way: its acceptance names the parts the record must show static-clean.
