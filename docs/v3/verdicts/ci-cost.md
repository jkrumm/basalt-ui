# What a selected CI run costs (2026-11-30)

Where the job-minutes of `.github/workflows/ci.yml` went, what changed, and what each choice left alone. The rule it
describes is in `docs/validation.md`. No check was removed, moved or skipped: the same layout files, matrix cells, unit
files, Astro parts and typecheck programs run, and both shard proofs read the same log lines as before.

## Job-minutes of a full run

Runs 46341137777 and 46343676322 are one tree: `1d1d266a1` on master, and this change on top of it. The last column is
the push run on master after the merge.

| Job            | Before, run 46304089412 (`dca5616d6`) | Before, run 46316514164 (`65a561dc7`) | Before, run 46341137777 (`1d1d266a1`) | After, run 46343676322 (`583a16633`) | After, run 46365782168 (`5eb7083e7`, master) |
| -------------- | ------------------------------------- | ------------------------------------- | ------------------------------------- | ------------------------------------ | -------------------------------------------- |
| quality matrix | 45.6 in 8                             | 44.1 in 8                             | 47.8 in 8                             | 21.8 in 4                            | 20.9 in 4                                    |
| layout         | 28.3 in 4                             | 29.3 in 4                             | 32.6 in 4                             | 16.2 in 4                            | 15.5 in 4                                    |
| Astro matrix   | 8.1                                   | 7.4                                   | 7.5                                   | 7.9                                  | 8.0                                          |
| unit           | 4.4                                   | 5.3                                   | 5.4                                   | 3.2                                  | 3.3                                          |
| checks         | 3.5                                   | 2.5                                   | 2.8                                   | 2.4                                  | 2.2                                          |
| gate           | 2.2                                   | 2.4                                   | 3.0                                   | 3.0                                  | 2.9                                          |
| site           | 1.6                                   | 1.6                                   | 1.4                                   | 1.6                                  | 1.6                                          |
| node-cli       | 1.6                                   | 1.2                                   | 1.4                                   | 1.7                                  | 1.6                                          |
| plan + ci      | 0.3                                   | 0.4                                   | 0.5                                   | 0.4                                  | 0.4                                          |
| **total**      | **95.7**                              | **94.2**                              | **102.2**                             | **58.1**                             | **56.4**                                     |

A pull request that selects every shard starts the same jobs: 14 after `plan` instead of 18.

| Target                                      | Reached                                                                                                                                                                                                                             |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| master's whole run under 60 job-minutes     | yes: 56.4 on master (46365782168), 58.1 on the branch dispatch (46343676322)                                                                                                                                                        |
| every shard selected: under 10 minutes wall | with free runners: 8.4 minutes, queue included (46343676322; 8.9 to 13.5 before). Not on 46365782168: 12.9 minutes, its jobs waited up to 4.3 minutes for a runner while another pull request's run (46364986186) held part of them |

Both full runs after the change ran every file and cell and were green. What stands in the way of the wall target is the
runner queue and, behind it, the Astro matrix: one job of 8 minutes, the longest of the run.

Two earlier runs of the change cost 55.0 (46333364226) and 57.2 job-minutes (46335463265). Each ran everything and was
red on one cell, `/kit/top-layout` 1800 `ringWalk`, which was red on master itself (run 46329965717) and is fixed there
since `1d1d266a1`. No other cell, layout file or unit file failed in the three runs.

## Where the time went

**A browser step waits.** The shot harness's unit file takes 122 s of wall time for 28 s of CPU, and six layout files
run locally took 385 s of wall time for 206 s of CPU. On a hosted runner (public repo, 4 vCPUs), the same set of work
measured in run 46324871677 (a throwaway branch, one job per row):

| Set                                | 1     | 2     | 3     | 4                    |
| ---------------------------------- | ----- | ----- | ----- | -------------------- |
| layout shard 1/4, `bun test` procs | 448 s | 220 s | 149 s | 137 s, one shard red |
| matrix shard 1/8, `bun test` procs | 320 s | 183 s | 116 s | not run              |
| matrix shard 1/8, cells at once    | 320 s | 164 s | 122 s | 133 s                |

The red shard at 4 could not resolve the fixture's generated Tailwind sheet: every process compiled it into one path.
The lane runner now compiles it once, before the shards start. `one-look/tokens-install` was the other writer of a shared
output: its `bun pm pack` rebuilt the package's `dist`, so beside other shards it packs without the build.

### Per matrix cell kind

Run 46316514164, one cell at a time (110 state cells, 318 hover cells):

| Cell kind                           | Cells | Sum    | Median | p90    |
| ----------------------------------- | ----- | ------ | ------ | ------ |
| state (`quality matrix (sampled)`)  | 110   | 712 s  | 4.7 s  | 13.9 s |
| hover (`hover changes the readout`) | 318   | 1528 s | 3.6 s  | 10.0 s |
| of which hover on trial pages       | 214   | 1262 s |        |        |
| of which hover cells under 1.6 s    | 107   | 102 s  |        |        |

Run 46308316481 agrees (state 765 s, hover 1630 s). The four slowest cells are 30 to 34 s each (`/scenarios/expr-n91`
and `/kit/dashboard` hover, `/ref/mail` state). A cell's own time under three at once includes waiting for the
others, so the after figure is per job: in run 46343676322 the matrix step of the four jobs took 265, 257, 344 and 251 s
for 454 cells (2.5 s a cell of runner time, builds included), against 228 to 367 s for each of eight jobs on the same cells
in run 46341137777 (5.5 s a cell).

### Per layout file

Every file's seconds are in `scripts/ci-weights.json`: at `65a561dc7` before (one file after another, sum 1705 s over
189 files), and at head after (three shards side by side, the median of runs 46333364226, 46335463265 and 46343676322,
sum 2085 s over 190 files). A file takes about a fifth longer beside two others, and a job ends in about half the time.

| File                  | Before | After   |
| --------------------- | ------ | ------- |
| chat-thread           | 111 s  | 115.8 s |
| control-fills         | 73.3 s | 56.7 s  |
| cursor-sweep          | 72.6 s | 66.2 s  |
| popup-fit             | 65.6 s | 70.6 s  |
| shell-phone-nav       | 53.2 s | 54.2 s  |
| spacing-guard         | 44.2 s | 57.4 s  |
| ui-dialogs            | 44 s   | 42.2 s  |
| charts-expr11-readout | 43.1 s | 46.6 s  |

The layout step of a job went from 413 to 468 s (run 46341137777) to 159 to 232 s (run 46343676322).

### Per unit file above 5 s

Sum of the test times bun prints per file in the unit job's log. Before: runs 46316514164 / 46308316481. After: run
46333364226.

| File                            | Before          | After     |
| ------------------------------- | --------------- | --------- |
| cli/shot/harness                | 163.4 / 146.3 s | 167.8 s   |
| shell/commands/command-palette  | 64.9 / 29.9 s   | under 5 s |
| scripts/gen-docs                | 37.9 / 28.8 s   | 25.9 s    |
| table/parts/virtual             | 23.7 / 14.4 s   | 19.9 s    |
| scripts/gen-ui                  | 22.1 / 15.3 s   | 13.9 s    |
| apps/playground demo/kit-routes | 20.6 / 14.9 s   | 15.2 s    |
| scripts/gen-llms                | 18.0 / 10.8 s   | 8.7 s     |
| tests/agent/router-templates    | 10.4 / 7.4 s    | 7.4 s     |
| cli/shot/shot                   | 9.4 / 9.3 s     | 9.6 s     |

Between 5 and 10 s before, and the same or less after: commitlint.config, check-readme-types, tests/cli/hook,
tests/agent/live-5, sync-matrix/doctor/eject-rows, charts/parts/ssr, check-agent-doc-drift, lint/weakened,
cli/lint, cli/sync/site-set, controls/draft, cli/doctor, oxlint-preset-smoke, cli/init, playground demo/dashboard,
agent/sk-7, vite/basalt.fixtures, check-rule-tags, table/parts/views, ui/tooltip.touch.

The unit step went from 282 s (run 46341137777), 279 s (46316514164) and 233 s (46308316481) to 161 to 244 s (161 in run
46343676322, 179 in 46333364226, 244 in 46335463265). It was one chunk of 39 files at
219 s, started late, which held the harness; the harness now has its own process and starts first (170 s), and no other
process passes 53 s.

### Pull requests merged since the selection (1f85db19b)

The green `pull_request` run of each merged head, up to 2026-11-30 00:40 UTC, before this change.

| PR   | Run         | Layout jobs / job-min | Matrix jobs / job-min | Run job-min | Wall min |
| ---- | ----------- | --------------------- | --------------------- | ----------- | -------- |
| 1384 | 46329309135 | 4 / 14.8              | 1 / 4.5               | 36.5        | 5.3      |
| 1383 | 46320449315 | 0 / 0                 | 0 / 0                 | 10.7        | 3.5      |
| 1381 | 46315852135 | 0 / 0                 | 0 / 0                 | 15.5        | 5.2      |
| 1379 | 46304885222 | 0 / 0                 | 0 / 0                 | 10.2        | 3.2      |
| 1378 | 46303434440 | 1 / 0.6               | 1 / 3.9               | 18.7        | 6        |
| 1374 | 46307884573 | 0 / 0                 | 0 / 0                 | 9.6         | 3.4      |
| 1364 | 46301567119 | 0 / 0                 | 0 / 0                 | 12.4        | 12.4     |

PR 1364 is the selection itself. Five of the seven selected no browser job. The one that reached shared code (1384) paid
the whole layout suite.

## What changed

| Change                                                                             | Where                                                     | Saved on a full run                                                                            |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| A layout job runs three shards side by side, each its own process, browser and log | `scripts/ci-lanes.ts`, `scripts/ci-plan.ts`               | layout about 13 job-min                                                                        |
| The matrix runs three cells at once in one process, in four jobs instead of eight  | `matrix.test.ts`, `ci.yml`, `ci-plan.ts`                  | matrix about 25 job-min                                                                        |
| A DOM node in a failed matcher prints as its markup                                | `tests/setup/dom.ts`, held by `tests/dom-inspect.test.ts` | command-palette 40.8 s to 2.6 s on the mini                                                    |
| The shot harness runs in its own unit process                                      | `scripts/unit-test.ts`                                    | unit about 1 to 2 min wall                                                                     |
| The typecheck programs run side by side in CI                                      | `ci.yml`, `typecheck:*` scripts                           | 78 s to 49 s in run 46324871677; the step took 77 s in run 46341137777 and 47 s in 46343676322 |

A lead's local run is unchanged: one matrix cell at a time, one typecheck program after another, which is what the
mini's memory budget counts.

## Looked at and left alone

- **The 318 hover cells.** Each of the four assertions is geometry or text under a
  moving pointer, so no lint rule and no type holds it: `moved` (the plot's box), `tooltip` (the side it takes),
  `chip` (two text boxes overlap) and `card` (text and widths outside the readout; skipped for trial pages already).
  One representative page could stand for the frozen trial pages' kit-only checks (214 cells, 1262 s serial, about 7
  job-minutes at three at once), but which pages exercise which kit path is not recorded anywhere, so a pick would be a
  guess. Left whole: the targets are met without it.
- **One page per describe block** in the six slowest layout files. Their time is already one page per test in
  control-fills (six sweeps over every settings and form route, 10.6 s each) and spacing-guard (one stop of the tour per
  test), cursor-sweep (74 tests of 0.8 s) and popup-fit (52 of 1.2 s) are many short waits, which the shards overlap,
  and a shared page would let one test's state reach the next. Not changed.
- **chat-thread's 90 s stream** (one test, 91 s) is the P12 timeline in real time. It no longer bounds a job: a shard
  carries about 180 s. Not changed.
- **Layout files with no geometry call.** A grep for the geometry reads finds 13 files; `cursor-sweep` is one of them
  only because its reads sit in `cursor-sweep/`, as the Issue warned. The other twelve weigh 46 s together before
  (ai-part-argo 10, ai-part-stream 16.1, settings-sync 9.8, composer-mention 3.9, kit-expr15-chart 2.4, stale-aside
  2.4, shell-invariants 1.3, prose 0.4, two one-look files 0.1 each, row-actions-tour and shell-slots unweighed), 2.7 %
  of the suite and about a quarter of a job-minute with three shards. Too small to move; none was moved.
- **TypeScript 7** (7.0.2, the native compiler, `latest` on npm since 2026-07-08). Per program on the mini, 6.0.3
  against 7.0.2: package 21.6 / 3.9 s, nav guard 3.0 / 0.8, rule tags 1.3 / 0.3, playground 6.4 / 1.8 and 8.8 / 1.6,
  expression 8.3 / 1.1 and 6.0 / 0.7, evidence 2.8 / 0.5. It does **not** report the same diagnostics: two TS2375
  errors that 6.0.3 does not report (`src/cards/bar-list.test.tsx:24`, `tests/layout/fixture/cards-exemplar-fixture.tsx:115`,
  a union spread under `exactOptionalPropertyTypes`). Not adopted. 7.0 also ships no compiler API
  (its release notes), so 6.0.3 would stay beside it: `gen-llms`, `gen-docs`, `gen-ui`, `check-literals` and
  `guard-completeness` import the API, and the notes name Astro projects as staying on 6.0.
- **Incremental build info cache.** Run 46324871677, cold / warm with nothing changed: package 24.1 / 4.3 s,
  playground 6.4 / 2.1 and 6.4 / 2.2, expression 5.6 / 1.8 and 5.1 / 1.7. On the mini one edit to `core/cn.ts` left the
  package program at 18.4 s of a 26.3 s cold run. `astro check` (5.6 and 14.8 s) takes no build info and bounds the
  step beside the package program, and the gate would rest on state restored across runs. Not added.
- **The Astro matrix** (7.3 to 8.1 job-minutes, now the longest job). It measures LCP and layout shift per page, which
  pages loading side by side would move. Not changed; it is what bounds a full run's wall time.
