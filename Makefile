.DEFAULT_GOAL := help
.PHONY: help check check-fast check-tauri check-fragment check-fragment-yaml ci-gate check-astro-bytes check-site-bytes slot-astro-bytes slot-site-bytes check-pre check-pre-static check-playground-builds check-build check-build-stamped check-gates check-gates-built check-pack check-static check-static-first check-unwrapped check-cheap check-pre-first check-pre-rest gen-check astro-matrix astro-matrix-run verify deploy logs marketing-image pre test test-fast layout layout-fast build evidence bench release release-claim release-dry retain-output sync-self regen merge-regenerate merge-guard quality-matrix browser-shell

help: ## List targets
	@grep -hE '^[a-z-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

# The heavy steps run in one of the host's test slots when `factory` is installed, so two leads' runs never
# overlap: the browser steps (each a Chrome tree on a shared 32 GB host) and the unit suite (`make test`, the
# last step of `bun run pre`, which the factory bills to the lead when it runs outside a slot). Without `factory`
# (CI) the bare command. It fails open: a server that is down or a full house runs the suite anyway. The step is
# named after the project, never the worktree directory: the factory learns a step's peak by name, so a per-worktree
# name is a step with no learned peak on its first run. `$(call slot,<step>)` is the prefix.
SLOT_PROJECT = basalt-ui
slot = $(if $(shell command -v factory 2>/dev/null),factory slot run --name "$(SLOT_PROJECT) $(1)" --,)
# The static work of `make check` takes the host's test slots under its own names, and no recipe under one takes a slot of its own
# (a slot run nested in a slot takes no step name). `check-fast`'s static gates (`check-static`) take none. `pack` is declared in
# project.yaml `steps`, so the factory may run it on a step host: the remote copy returns an exit code and no file, and it runs
# whatever command is slotted under the name. So `pack` takes only `check-pack`, a verdict alone. What a later step reads (the package's dist
# and llms.txt, the apps' builds in `check`) is written under `build` and `playground-builds`, declared with `writes`, so the step host copies it back;
# `gates` reads and writes nothing a later step needs. `pre` (check-pre-static) is declared nowhere and stays a slot of its own: it takes
# `steps.defaults` only, so it may be tried on a step host, where a red is confirmed before anyone sees it.
# A browser step that has failed once is a slot minute spent for nothing: where the steps run in a slot (`factory`
# installed) they stop at the first failing test, as the unit suite stops at its first failing process
# (scripts/unit-test.ts). CI has no `factory` and runs the same files through its own steps: a master run reports every job's failures,
# a pull-request run cancels its other jobs at the first red one.
bail = $(if $(shell command -v factory 2>/dev/null),--bail,)
# Runs the parts in $$parts (scripts/layout-parts.ts, one command a line) one after another, each behind the slot prefix $(1),
# and stops at the first red one.
layout-run = sh -c 'set -f; printf "%s\n" "$$1" | while IFS= read -r part; do $(1) $$part </dev/null || exit $$?; done' sh "$$parts"

# The whole layout suite takes 18 to 53 minutes and each browser suite beside it more (docs/validation.md): test-slot time a
# pull request's CI spends on the same head again. So where `factory` is installed, `make check` and `make layout` run the browser suites on what the
# branch reaches (layout-fast, the quality matrix and the Astro matrix selections, as a pull request's CI does) and CI, master
# and the nightly keep the whole ones. CHECK_WHOLE=1 asks for the whole suites anyway (a policy of the person, not a doubt).
CHECK_NARROW = $(if $(CHECK_WHOLE),,$(if $(shell command -v factory 2>/dev/null),1,))

# The Tauri scaffold check (scripts/tauri-select.ts says when), on macOS only, so CI's Linux runners cannot run it. Two
# steps: everything but the app's window is `tauri-headless`, which runs natively on the MacBook step host (project.yaml
# `steps`); the window part opens the app on a logged-in Mac, and `--mac` keeps it on this one.
tauri-headless-slot = $(call slot,tauri-headless)
tauri-window-slot = $(if $(shell command -v factory 2>/dev/null),factory slot run --mac --name "$(SLOT_PROJECT) tauri" --,)

check-tauri: ## Scaffold `init --tauri` and check it, when the branch changed what it writes (macOS only; BASE=<ref>, default origin/master)
	@verdict="$$(bun scripts/tauri-select.ts --base $(or $(BASE),origin/master))" || exit $$?; \
	echo "check-tauri: $$verdict"; \
	case "$$verdict" in skip:*) exit 0 ;; esac; \
	if [ "$$(uname -s)" != Darwin ]; then echo "check-tauri: not checked on $$(uname -s), it needs a logged-in Mac"; exit 0; fi; \
	$(tauri-headless-slot) bash packages/basalt-ui/scripts/tauri-scaffold-check.sh wry --headless && \
	$(tauri-window-slot) bash packages/basalt-ui/scripts/tauri-scaffold-check.sh wry --window

# The local gate: the validation CI runs (.github/workflows/ci.yml), all in one target. Builds FIRST
# on purpose — the playground's typecheck and `bun run pre`'s lint resolve
# `basalt-ui/*` through the package's `exports` — both read `dist`, not the working tree, so a gate
# that built last would grade the previous build (packages/basalt-ui/MAINTAINING.md, "a gate reading
# dist"). `pack-test` rebuilds anyway; the point of the first build is what `pre` reads.
# `check-fast` is `check` without its browser suites (layout, quality matrix, Astro matrix) and with the unit tests
# narrowed to the ones the branch reaches (scripts/unit-select.ts). A pull request's CI run runs the unit tests and those
# three suites nearest to its change, within its budget (scripts/ci-plan.ts), `make merge-guard` refuses a head without
# that run green, and the batch run and the nightly take everything. So a browser suite in `check-fast` would prove the
# same head a second time, in a slot of the mini. `CI_SPLIT=1` is CI's `gate` job: `make check CI_SPLIT=1` runs only the steps of `check` that no other CI job runs
# (`ci-gate`), because the `checks`, `unit` and `layout` jobs run the rest. The step stays `make check`, the target
# project.yaml `checks.full` names, so the one gate has one name; locally `check` is unchanged.
check: ## Local CI gate: gen sync checks + build + pre + playground build + layout + matrices + coverage/doc-drift + pack-test (CI_SPLIT=1: only the steps no other CI job runs)
	@$(MAKE) --no-print-directory check-fragment-yaml
	@bash scripts/check-fragment.test.sh
	@bash scripts/release-claim.test.sh
ifeq ($(CI_SPLIT),1)
	@$(MAKE) --no-print-directory ci-gate
else
	@$(MAKE) --no-print-directory check-pre browser-shell
ifeq ($(CHECK_NARROW),1)
	@$(MAKE) --no-print-directory layout-fast
	@$(MAKE) --no-print-directory quality-matrix QUALITY_MATRIX=reached
	@$(MAKE) --no-print-directory astro-matrix-run
else
	@$(MAKE) --no-print-directory layout
	@$(MAKE) --no-print-directory quality-matrix QUALITY_MATRIX=sampled
	@$(MAKE) --no-print-directory astro-matrix-run ASTRO_PARTS=all
endif
	@$(call slot,gates) $(MAKE) --no-print-directory check-gates
	@$(call slot,pack) $(MAKE) --no-print-directory check-pack
endif
	@$(MAKE) --no-print-directory check-tauri

# The lead's local check (project.yaml `checks.fast`): the static gates, the builds, the unit tests the branch reaches
# It runs no browser suite and no pack test: CI runs those, the gate job the pack test, on the pull request head. check-tauri,
# which no CI runner can run, adds its desktop spec and app window when the starter or init changed. It does
# read the byte budgets CI's Astro matrix and site jobs judge (byte-budgets.ts), so a part over one is red here.
# Red-first: a failed run costs what ran before its first red, so the builds and the cheap gates that fail most often (lint and
# the type checks, the app doctors, the agent-layer and contract gates) run before the unit step, the longest one. The package is built here, because
# the static gates and the unit step read its dist, and a step host's copy of the unit step carries it. The static gates
# then run side by side with the byte budgets and the unit step (check-fast-side).
# It builds no app: nothing it runs reads one, and CI builds both. The old app builds are removed, because a later layout run
# would serve them as they were before the change; it builds a missing one itself. `make quality-matrix` run by hand does not:
# in a fresh tree run `make check-playground-builds` first.
check-fast: ## Local check for a lead: static gates, builds, the unit tests the branch reaches; the browser suites and the pack test run in the pull request's CI, check-tauri here
	@$(MAKE) --no-print-directory check-unwrapped
	@$(MAKE) --no-print-directory check-fragment
	@$(MAKE) --no-print-directory check-cheap
	@bun scripts/build-stamp.ts --fresh || $(MAKE) --no-print-directory check-build-stamped
	@rm -rf apps/playground/dist apps/expression/dist
	@$(MAKE) --no-print-directory -k $(SIDE_BY_SIDE) check-fast-side
	@$(MAKE) --no-print-directory check-tauri

# The long parts of `check-fast`, side by side: -k keeps the others running past a red and still exits non-zero.
# A dry run takes them one after another, so what it prints has one order. macOS ships a make with no output sync.
SIDE_BY_SIDE = $(if $(findstring n,$(firstword -$(MAKEFLAGS))),,-j3 $(if $(filter output-sync,$(.FEATURES)),--output-sync=target))
check-fast-side: check-fast-static check-fast-unit
check-fast-static:
	@$(MAKE) --no-print-directory check-static
check-fast-budgets:
	@bun scripts/byte-budgets.ts
# The factory runs one step of an attempt at a time, so the two that take slots keep their order: a budget red saves the
# unit run, and the static gates, in no slot, run beside both.
check-fast-unit: check-fast-budgets
	@$(MAKE) --no-print-directory test-fast

# `check-fast` takes a slot per step. Inside an outer `factory slot run` those are the outer slot's: the whole check is one
# run, it queues no step, places none on a step host, and a red anywhere books every minute of it as failed. Refused for a
# lead only: the factory's own dependency fixer runs it slotted and reads the exit code.
check-unwrapped:
	@if [ "$$FACTORY_SLOT_ACTIVE" = 1 ] && [ "$$FACTORY_ROLE" = lead ]; then \
		echo "check-fast takes its own test slots: run \`make check-fast\` bare, not under \`factory slot run\`" >&2; exit 2; fi

# The gates that take about a second and read only the tree, in front of every slot. All of them run, so one red run names
# every one that is red.
check-cheap:
	@rc=0; \
	bun run fmt:check || rc=1; \
	bun scripts/check-legacy-names.ts || rc=1; \
	bun run check-literals || rc=1; \
	bun packages/basalt-ui/scripts/check-coverage.ts --check || rc=1; \
	bun packages/basalt-ui/scripts/gen-core-exports.ts --check || rc=1; \
	exit $$rc

# The release-notes gate (docs/release.md): a feat or fix commit that changes what an app can notice in packages/basalt-ui
# adds a changie fragment. The commit check is local; the YAML check also runs in CI, independently of git history.
check-fragment: ## Release-notes gate: a feat/fix commit under packages/basalt-ui needs a changie fragment (check-fast only; its self-test runs in check)
	@bash scripts/check-fragment.sh origin/master
	@$(MAKE) --no-print-directory check-fragment-yaml

check-fragment-yaml:
	@node_modules/.bin/changie batch 999.0.0 --dry-run >/dev/null
	@bun scripts/check-fragment-text.ts

# What CI's `gate` job runs as `make check CI_SPLIT=1` (.github/workflows/ci.yml): the steps of `check` that no other CI job runs. The `checks`
# job runs the formatters, lint, typecheck, budgets, coverage and drift gates (the `gate` job runs the pack test after `ci-gate`), the `unit` job
# the build gate and the unit suite (which includes the contract tests), the `layout` shards the layout suite, the `quality-matrix` job
# the quality matrix (`make quality-matrix`, sampled), so `check` whole would run each of those twice. Together the jobs
# cover every step of `check`. It builds first, as `check` does: the lint-style gates read dist and the playground build.
ci-gate:
	@cd packages/basalt-ui && bun run build
	@bun --filter @basalt-ui/playground build
	@bun --filter @basalt-ui/expression build
	@$(MAKE) --no-print-directory gen-check
	@bun run check-literals
	@bun run check-recipes-lint
	@bun run check-readme-types
	@bun run check-playground-lint
	@bun run check-test-waits
	@bun packages/basalt-ui/scripts/check-managed-lint.ts

check-pre:
	@bun scripts/check-legacy-names.ts
	@$(MAKE) --no-print-directory check-build-stamped
	@$(call slot,pre) $(MAKE) --no-print-directory check-pre-static
	@$(MAKE) --no-print-directory test
	@$(MAKE) --no-print-directory test-build
	@$(call slot,playground-builds) $(MAKE) --no-print-directory check-playground-builds

# `check-fast`'s static gates, on the package's built dist, in no slot. They run one after another and the largest
# (`check-budgets`) peaks at 2.3 GiB on an empty build cache, 1.3 GiB on a warm one. The budgets and the app doctors fail far
# more often than the rest and cost less, so they come first.
# What check-cheap has judged on this same tree (format, literals, coverage) is not run a second time.
# check-fast's sub-make hands check-static its -j3 job server, and a gate that seeds a file (an app doctor) must not run
# beside one that reads it (lint). So a make that was asked for check-static is serial; the makes beside it stay parallel.
ifneq ($(filter check-static,$(MAKECMDGOALS)),)
.NOTPARALLEL:
endif
check-static: check-lint-types check-static-first check-gates-built check-pre-rest
check-static-first:
	@bun run check-test-waits
	@bun run check-budgets

# The static parts of `check`. `check-fast` runs check-lint-types; its check-static runs check-pre-rest and, of check-pre-first,
# what check-cheap has not.
check-pre-static: check-pre-first check-lint-types check-pre-rest
# `bun lint` and `bun check` take seconds: `check-fast` runs them first in the `static` step; `make check` runs them bare (check-pre-static).
check-lint-types:
	@bun run lint
	@bun run types:bun
check-pre-first:
	@bun run pre:first
check-pre-rest:
	@bun run pre:rest
check-playground-builds:
	@bun --filter @basalt-ui/playground build
	@bun --filter @basalt-ui/expression build

# check-fast skips it when scripts/build-stamp.ts finds its inputs and its dist as the last green one left them.
# The stamp stays on this host: a step host returns none, so its begin and commit wrap the slotted build here.
check-build-stamped:
	@bun scripts/build-stamp.ts --begin
	@$(call slot,build) $(MAKE) --no-print-directory check-build
	@bun scripts/build-stamp.ts --commit

# The package build under its own label (project.yaml `steps.build` writes back the dist and llms.txt it writes).
check-build:
	@bun packages/basalt-ui/scripts/gen-oxlint.ts --check
	@$(MAKE) --no-print-directory gen-check GEN_CHECK_FLAGS=--write-llms
	@cd packages/basalt-ui && bun run build:dist

# The gates that read the built package and the tree, not a browser or the unit suite. `check` runs them all after its
# suites; `check-fast` runs check-gates-built before its unit step, because its check-cheap has run the other two.
check-gates: check-gates-built
	@bun packages/basalt-ui/scripts/check-coverage.ts --check

check-gates-built:
	@$(MAKE) --no-print-directory playground-doctor
	@$(MAKE) --no-print-directory expression-doctor
	@bun --smol packages/basalt-ui/scripts/check-agent-doc-drift.ts
	@bun packages/basalt-ui/scripts/check-managed-lint.ts
	@bun test ./packages/basalt-ui/src/ui/primitive.contract.test.tsx

# The byte budgets of `check-fast` (scripts/byte-budgets.ts picks them and takes their slots): what CI's `astro-matrix` and
# `site` jobs judge, without pictures. Each builds what it measures, so a step host needs the package's dist alone.
# Each budget read in its host test slot: byte-budgets.ts calls these, so the slot's name is the declared step's.
slot-astro-bytes:
	@$(call slot,astro-bytes) $(MAKE) --no-print-directory check-astro-bytes ASTRO_PARTS=$(ASTRO_PARTS)

slot-site-bytes:
	@$(call slot,site-bytes) $(MAKE) --no-print-directory check-site-bytes

check-astro-bytes: browser-shell
	@out="$$(bun --filter @basalt-ui/playground-astro build 2>&1)" || { echo "$$out"; exit 1; }
	@bun apps/playground-astro/scripts/measure.ts --bytes $(if $(filter-out all,$(ASTRO_PARTS)),--parts $(ASTRO_PARTS))

# The built site goes again: left behind, the unit step after this one runs the tests that only a built site switches on, and
# they expect to run from the app's directory. The heap is pinned so the build's peak does not follow the memory of the
# host it lands on: node sizes its default from that, and the step's budget is 2048 MiB.
check-site-bytes:
	@out="$$(NODE_OPTIONS="$$NODE_OPTIONS --max-old-space-size=1536" bun --filter marketing build 2>&1)" || { echo "$$out"; rm -rf apps/marketing/dist; exit 1; }
	@rc=0; bun apps/marketing/scripts/measure.ts --check > /dev/null || rc=$$?; rm -rf apps/marketing/dist; exit $$rc

# The heap is pinned: node sizes its default from the memory ceiling of the step host's container (the step's learned peak
# times 1.5), and under 1.7 GiB that is about 870 MB, where the build's tsc6 dies of it.
check-pack:
	@cd packages/basalt-ui && NODE_OPTIONS="$$NODE_OPTIONS --max-old-space-size=1536" bun run pack-test

# apps/playground and apps/expression are sibling `init --profile app` installs: sync places their gitignored root copies and must
# leave every committed file in them as it is (a stale preset or AGENTS block fails here), then doctor passes every check.
# `--force` because the placed copies are gitignored and the manifest's digest is the committed latest stock: a checkout that
# last synced before a stock change reads every such copy as "edited locally" and a plain sync leaves it. A tracked file edited
# by hand is still caught: force rewrites it and the git diff moves. A file of the app's own at a shipped path (no digest, so
# `sync --check` says it shadows one) is never forced over: it fails first.
define app-doctor
@cd apps/$(1) && { ./node_modules/.bin/basalt-ui sync --check 2>&1 | grep 'shadows a shipped' && exit 1 || true; } \
		&& before="$$(git diff -- . | shasum)" && ./node_modules/.bin/basalt-ui sync --force > /dev/null \
		&& { [ "$$(git diff -- . | shasum)" = "$$before" ] || { echo "basalt-ui sync changed apps/$(1):"; git diff --stat -- .; exit 1; }; } \
		&& ./node_modules/.bin/basalt-ui doctor
endef

playground-doctor: ## The playground's install: basalt-ui sync changes no committed file, then basalt-ui doctor passes
	$(call app-doctor,playground)

expression-doctor: ## The expression app's install: basalt-ui sync changes no committed file, then basalt-ui doctor passes
	$(call app-doctor,expression)

# Production probe, NOT the local gate (`make check`). `curl -fsS` exits non-zero on any 4xx/5xx or
# connection failure, so a green run means basalt-ui.com answered 2xx. The site is a static nginx
# image; there is no application `/health` endpoint to hit.
verify: ## Probe production — exit 0 means https://basalt-ui.com/ is live and healthy
	@curl -fsS --max-time 15 -o /dev/null https://basalt-ui.com/
	@echo "OK https://basalt-ui.com/"

# The marketing/docs site deploys twice a day via RollHook (.github/workflows/deploy.yml), so there is nothing to run by hand here. npm publishing is a
# release process, not a deploy — it lives in `make release`.
deploy: ## No-op — the site is deployed by CI twice a day (npm publishing is `make release`)
	@echo "deployed by CI twice a day"

# Bounded tail, never --follow: reads the production marketing service's logs through RollHook and returns. The
# service name matches the deploy image (basalt-ui-marketing, .github/workflows/deploy.yml).
logs: ## Print the last 200 lines of the production container's logs, then exit
	@rollhook logs --service basalt-ui-marketing --tail 200 --format plain

# The production image build without the push: CI deploys the image twice a day, and a root
# bun.lock change reaches the image too, so a lockfile refresh is checked here before it lands.
# arm64 by default: the colima VM cannot hold amd64 emulation plus astro build; CI builds linux/amd64.
PLATFORM ?= linux/arm64
marketing-image: ## Build the marketing image locally to reproduce a deploy failure (PLATFORM=linux/amd64 is CI's)
	@docker build --platform $(PLATFORM) -f apps/marketing/Dockerfile -t basalt-ui-marketing:local .

pre: ## fmt:check + lint + typecheck + budgets + literals + the unit suite in a slot (run before committing)
	@bun run pre

# One `bun test` over the whole suite peaked at 6.1 GiB; scripts/unit-test.ts runs it as consecutive processes.
test: ## Run the unit suite in a host test slot (scripts/unit-test.ts: `bun test` processes, one after another by default, peak under 2 GiB)
	@$(call slot,unit) bun scripts/unit-test.ts

test-build: ## The build gate: the ts-morph script tests (scripts/build-gate.ts), one process each, in a slot; needs a built package
	@$(call slot,test-build) bun scripts/unit-test.ts --build-gate

# The browser of the layout and quality-matrix suites is BASALT_TEST_BROWSER=shell|chrome (tests/support/test-browser.ts).
# `chrome` is the installed Google Chrome and downloads nothing; `shell` is Playwright's chromium-headless-shell,
# fetched here and nowhere else (a no-op when the pinned revision is already in the Playwright cache). `check`,
# `layout`, `layout-fast` and `quality-matrix` depend on it, so a local gate never skips for a missing shell.
browser-shell: ## Install Playwright's chromium-headless-shell (BASALT_TEST_BROWSER=shell)
	@bun x playwright-core install --only-shell chromium

layout: browser-shell ## Run the layout regression suite (real CSS geometry, headless shell); in a slot only the files the branch reaches, CHECK_WHOLE=1 for all
ifeq ($(CHECK_NARROW),1)
	@echo "layout: in a slot only the files the branch reaches: running layout-fast (CHECK_WHOLE=1 runs the whole suite)" >&2
	@$(MAKE) --no-print-directory layout-fast
else
	@parts="$$(bun scripts/layout-parts.ts $(bail) --all)" || exit $$?; \
	$(call layout-run,$(call slot,layout))
endif

# The layout files the branch's changes reach (scripts/layout-select.ts prints them and why, on stderr), plus the
# harness self-test when any of them runs. They, the harness and the browser tier run in parts,
# each in a slot of its own (scripts/layout-parts.ts); a part of layout files runs as up to three serial shards
# (scripts/ci-lanes.ts local), each shard one browser and one build of each fixture. No gate runs it: it is for a lead who writes a layout test or reproduces a
# red layout job of CI. No layout input changed: no slot is taken, nothing runs. A run that failed
# leaves the files of its failed tests behind (scripts/failed-first.ts, node_modules/.cache), and the next run starts
# with them: a fix is proven in seconds, and one that is not whole fails there, not at the end of the minutes it took to reach.
layout-fast: browser-shell ## Run only the layout files the branch's changes reach (BASE=<ref>, default origin/master)
	@files="$$(bun scripts/layout-select.ts --base $(or $(BASE),origin/master))" || exit $$?; \
	if [ -z "$$files" ]; then exit 0; fi; \
	files="$$(bun scripts/failed-first.ts order layout-fast $$files)"; \
	parts="$$(bun scripts/layout-parts.ts $(bail) $$files)" || exit $$?; \
	bun scripts/failed-first.ts run layout-fast -- $(call layout-run,$(call slot,layout-fast))

# The unit tests the changes reach (scripts/unit-select.ts): the import graph plus the always-on set of tests that read
# files, measured against the last green run of this worktree when its proof covers the branch (scripts/unit-proof.ts,
# written after a green run only), else against the merge base. A pull request's CI run and master's both run the whole suite, as does `make check`. Its slot is `unit-fast`, not
# `unit`: its runs are shorter and smaller than the suite's, and the factory learns both by name. The files are picked
# in front of the slot (`--pick`), on the lead's working tree, as `layout-fast` does, and the run takes the list: the step
# may run on the step host (project.yaml `steps.unit-fast`), which needs no history to run them.
# Each part of a split run (`steps.unit-fast.split`) holds a place of its own, so the width and budget here are per part.
# On the mini at most two processes at once (the harness file beside one other group), longest first (scripts/unit-parallelism.ts `longestFirst`, scripts/ci-weights.json),
# while their estimated peaks, 1.3 times the Linux figures on macOS (`MAC_RESIDENT_FACTOR`), stay under 2048 MiB, the step's
# peak budget: one chunk beside a small heavy file. At 2816 MiB the step peaked at 2.2 to 2.6 GiB (2026-12-02, with the
# ts-morph files since moved to the build gate still in the suite; the step's p90 was 2561). The whole suite took 178 s at 2816 against 606 s one at a time (2026-12-01). On a step host the budget stays 1792 MiB,
# under the step's 2048 MiB peak, which runs the chunks one at a time: two at once on that host, at its lowest CPU
# priority, pushed a test past its timeout.
UNIT_FAST_PEAK_MIB = 1792
UNIT_FAST_WIDTH = 3
UNIT_FAST_WIDTH_PEAK_MIB = 2048
test-fast: ## Run only the unit tests the branch's changes reach (BASE=<ref>, default origin/master)
	@set -f; pick="$$(bun scripts/unit-test.ts --changed --base $(or $(BASE),origin/master) --pick --record)" || exit $$?; \
	$(call slot,unit-fast) env UNIT_PEAK_MIB=$(UNIT_FAST_PEAK_MIB) UNIT_WIDTH=$(UNIT_FAST_WIDTH) UNIT_WIDTH_PEAK_MIB=$(UNIT_FAST_WIDTH_PEAK_MIB) bun scripts/unit-test.ts $$pick && bun scripts/unit-proof.ts

build: ## Build the published package (dist-first tsup + declarations)
	@cd packages/basalt-ui && bun run build

# `quality` is a lane of `make evidence` that scripts/evidence does not know: it is taken out of LANES
# before the script sees it, and the script is skipped when `quality` was the only lane asked for.
comma := ,
space := $(subst ,, )
EVIDENCE_LANES = $(subst $(space),$(comma),$(strip $(filter-out quality,$(subst $(comma),$(space),$(LANES)))))

# Measurement harness (scripts/evidence): builds the package + playground unless DIST is given, serves
# the dist on an ephemeral port, runs every lane, writes .evidence/<LABEL>/ and the summary
# .evidence/summaries/<LABEL>.md (all gitignored). ROUTES = file with one path per line (external dists). LANES = comma list: a subset run writes
# <LABEL>.<lanes>.md beside the full summary instead of replacing it.
evidence: ## Measure bundle/screens/...: make evidence LABEL=<label> [DIST=<dir>] [ROUTES=<file>] [LANES=a,b]
	@test -n "$(LABEL)" || { echo "usage: make evidence LABEL=<label> [DIST=<dir>] [ROUTES=<file>] [LANES=a,b]"; exit 2; }
	@$(if $(or $(if $(LANES),,x),$(EVIDENCE_LANES)),bun scripts/evidence/index.ts --label "$(LABEL)" $(if $(DIST),--dist "$(DIST)") $(if $(ROUTES),--routes "$(ROUTES)") $(if $(EVIDENCE_LANES),--lanes "$(EVIDENCE_LANES)"))
	@$(if $(if $(LANES),$(findstring quality,$(LANES)),x),$(MAKE) --no-print-directory quality-matrix QUALITY_MATRIX=full)

# The quality matrix (quality-contract section 4; packages/basalt-ui/tests/quality/matrix): playground routes in real
# Chrome against the seeded offenders. QUALITY_MATRIX picks the cells:
#   reached  the default: what the branch's changes reach (scripts/matrix-select.ts), at most 60 cells (a changed tour stop or new route past it); nothing reached
#            runs nothing. A lead's run, and what a pull request's CI run runs.
#   sampled  the core cells (core.ts) when BASALT_MATRIX_ROUTES is empty (`make check`); with routes,
#            their cells, and the core beside them under BASALT_MATRIX_CORE=1 (how CI hands on its selection). Naming
#            BASALT_MATRIX_ROUTES alone picks this: that is how a red cell is reproduced.
#   whole    every route at two cells and every page at two hover cells: the nightly run's, never a lead's.
#   full     every route x both viewports x both schemes: `make evidence` runs it unless LANES excludes `quality`.
# Needs the built package and playground deps, like `check`.
QUALITY_MATRIX ?= $(if $(BASALT_MATRIX_ROUTES),sampled,reached)
# BASALT_MATRIX_SHARD=<i>/<n> runs one share of the cells (tests/quality/matrix/shard.ts; the nightly runs the whole matrix as four shards).
# BASALT_MATRIX_ROUTES=<route,route> names routes (tests/quality/matrix/routes.ts), applied before the shard divides.
BASALT_MATRIX_SHARD ?=
BASALT_MATRIX_ROUTES ?=
BASALT_MATRIX_CORE ?=
# BASALT_MATRIX_CONCURRENCY=<n> runs n cells at once (CI: 3). Unset on the mini: one. A heavy page takes a renderer of 0.7
# to 1 GiB (/charts at 390), so two at once put the core at 1964 to 2243 MiB against the 2048 MiB peak budget, one at
# 1548 MiB (421 s against 240 s). A step host runs two, or CI's three when its grant (FACTORY_STEP_CORES,
# FACTORY_STEP_MEM_MIB) holds them. The cells are the same either way.
MATRIX_GRANT = c="$(BASALT_MATRIX_CONCURRENCY)"; if [ -z "$$c" ]; then c=1; if [ -n "$${FACTORY_STEP_CORES:-}" ]; then c=2; if [ "$$FACTORY_STEP_CORES" -ge 3 ] && [ "$${FACTORY_STEP_MEM_MIB:-0}" -ge 2560 ]; then c=3; fi; fi; fi
# The cells are picked in front of the slot, on the lead's working tree: the step host's copy is no checkout to diff.
quality-matrix: browser-shell ## Quality matrix in a real browser: make quality-matrix [QUALITY_MATRIX=reached|sampled|whole|full] [BASALT_MATRIX_ROUTES=<list>] [BASE=<ref>]
	@run="$(QUALITY_MATRIX)"; pick="BASALT_MATRIX_ROUTES=$(BASALT_MATRIX_ROUTES) BASALT_MATRIX_CORE=$(BASALT_MATRIX_CORE)"; \
	if [ "$$run" = reached ]; then run=sampled; pick="$$(bun scripts/matrix-select.ts --base $(or $(BASE),origin/master))" || exit $$?; fi; \
	if [ "$$pick" = skip ]; then exit 0; fi; \
	$(call slot,quality-matrix) env $$pick BASALT_MATRIX=$$run BASALT_MATRIX_SHARD=$(BASALT_MATRIX_SHARD) sh -c '$(MATRIX_GRANT); BASALT_MATRIX_CONCURRENCY=$$c bun --config=./packages/basalt-ui/tests/quality/matrix/bunfig.toml test --timeout 180000 --max-concurrency=$$c $(bail) packages/basalt-ui/tests/quality/matrix'

# The Astro matrix (docs/validation.md § Astro matrix): apps/playground-astro renders every part in every render mode
# on the built package; scripts/measure.ts measures each page in the headless shell and scripts/matrix.ts judges the run
# against docs/v3/verdicts/astro-matrix.json, which holds verdicts and byte budgets, never a measured size: a part that
# was static-clean and is not, a page more than 2 KiB past its budget or a page without an island that loads a script fails. The whole
# measured run is apps/playground-astro/.astro-matrix/matrix.md (CI keeps it as an artifact). ASTRO_PARTS picks the parts:
#   unset     what the branch's changes reach (scripts/matrix-select.ts --astro); nothing reached runs nothing
#   <id,id>   those parts and their families' pages, judged alone (UPDATE=1 rewrites only their lines)
#   none      no part: only the site pages (with ASTRO_SITE=1)
#   all       every part and the site pages: `make check` (CHECK_WHOLE=1, or without factory) and the nightly run
# The playground is built once, for the parts. The site (a second Astro build, then site-pages.ts) is built when every
# part runs or ASTRO_SITE=1, which the selection sets when the site's own files changed. The builds run first; the
# measure, the check and the site pages share one slot, because the check reads what the measure wrote and the step
# host (project.yaml `steps.astro-matrix`) sends no file back: a green run there leaves no .astro-matrix here (a red one
# runs again on the mini and leaves it). UPDATE=1 writes committed files, so it stays on the mini. UPDATE=1 records new parts
# and flipped verdicts, and writes every budget the run exceeds to docs/v3/verdicts/astro-matrix-raises/issue-<n>.json
# (REASON="<why>"), never into the record; a size inside its budget writes nothing.
# `astro-matrix` builds the package first; `check` has built it already and runs `astro-matrix-run`.
astro-matrix: browser-shell ## Astro playground: build, measure the parts the branch reaches (ASTRO_PARTS=all|<id,id>), check the budgets in docs/v3/verdicts/astro-matrix.json (UPDATE=1 REASON="<why>" raises them)
	@cd packages/basalt-ui && bun run build
	@$(MAKE) --no-print-directory astro-matrix-run

ASTRO_PARTS ?=
ASTRO_SITE ?=
ASTRO_SHARD ?=
REASON ?=
astro-matrix-run:
	@pick="ASTRO_PARTS=$(ASTRO_PARTS) ASTRO_SITE=$(ASTRO_SITE)"; \
	if [ -z "$(ASTRO_PARTS)" ]; then pick="$$(bun scripts/matrix-select.ts --astro --base $(or $(BASE),origin/master))" || exit $$?; fi; \
	if [ "$$pick" = skip ]; then exit 0; fi; \
	eval "$$pick"; \
	measure=1; parts=""; site="$$ASTRO_SITE"; steps=""; first=1; \
	case "$$ASTRO_PARTS" in all) site=1; \
		if [ -n "$(ASTRO_SHARD)" ]; then parts="--shard $(ASTRO_SHARD)"; case "$(ASTRO_SHARD)" in 1/*) ;; *) first=""; site=0 ;; esac; fi ;; \
		none) measure="" ;; *) parts="--parts $$ASTRO_PARTS" ;; esac; \
	if [ -n "$$measure" ]; then \
		bun --filter @basalt-ui/playground-astro build || exit $$?; \
		steps="$${first:+bun apps/playground-astro/scripts/interaction-check.ts && }bun apps/playground-astro/scripts/measure.ts $$parts $(if $(filter 1,$(UPDATE)),,$(bail)) && bun apps/playground-astro/scripts/matrix.ts $(if $(filter 1,$(UPDATE)),--update $(if $(REASON),--reason \"\$$MATRIX_REASON\"))"; \
	fi; \
	if [ "$$site" = 1 ]; then \
		bun --filter @basalt-ui/playground-astro build:site || exit $$?; \
		steps="$${steps:+$$steps && }bun apps/playground-astro/scripts/site-pages.ts"; \
	fi; \
	if [ -z "$$steps" ]; then exit 0; fi; \
	$(if $(filter 1,$(UPDATE)),FACTORY_SLOT_REMOTE=0 MATRIX_REASON="$(REASON)") $(call slot,astro-matrix) sh -c "$$steps"

# Human reference bench (scripts/evidence/bench-capture.ts): ten landing pages shot with `basalt-ui shot --film` into the
# gitignored .design-parity/bench/<date>/; only docs/archive/landing/bench.json is committed. BENCH_DATE=<yyyy-mm-dd> picks a fresh folder.
bench: ## Shoot the human reference bench: make bench [BENCH_DATE=<yyyy-mm-dd>]
	@$(call slot,bench) bun scripts/evidence/bench-capture.ts

retain-output: ## Harness-output retention: dry run by default, APPLY=1 removes (keeps the newest 3 per tree)
	@bun scripts/evidence/retain.ts $(if $(APPLY),--apply)

release-claim: ## Claim the next release before writing its lead, or see who holds it
	@bash scripts/release-claim.sh

release-dry: ## Preview the next release, what it does before the publish and its bump Issues — changes nothing
	@scripts/release.sh dry

release: ## The whole release: preflight, full CI, then under the merge lock: confirm, publish, bump Issues
	@scripts/release.sh

proofs: ## Retake the stale proof pictures and land them by a pull request (takes the merge lock itself, for the merge alone)
	@scripts/proofs.sh

sync-self: ## Link basalt-ui's own shipped rules + skills into this repo's /.claude/ (dogfood), then resync the three sibling installs (apps/marketing, apps/playground, apps/expression)
	@bun packages/basalt-ui/scripts/sync-self.ts
	@cd apps/marketing && ./node_modules/.bin/basalt-ui sync
	@cd apps/playground && ./node_modules/.bin/basalt-ui sync
	@cd apps/expression && ./node_modules/.bin/basalt-ui sync

# The one command after a rebase (docs/factory-leads.md): every committed file a script derives from the tree, written
# again. No slot, no browser. First every generator that writes source, in the order they read each other (css/generate
# writes static.css, which gen-site-classes reads; gen-parts reads the docs, and the sibling manifests hold the digest of
# parts.md and copies of the oxlint presets, so both run before sync-self). A measured number is no committed record, so nothing here measures. The
# marketing sync renders its presets from the built package, and a rebase leaves dist behind the source, so it builds
# before it (about 30 s in all).
regen: ## After a rebase: rewrite every generated file (sources, docs, parts.md, sync-self, the marketing manifest, the Astro matrix .md, the oxlint and stylelint presets); no slot, no browser
	@bun packages/basalt-ui/scripts/gen-table-css.ts
	@bun packages/basalt-ui/scripts/gen-chart-css.ts
	@bun packages/basalt-ui/src/css/generate.ts
	@bun packages/basalt-ui/src/lint/generated/gen-site-classes.ts --write
	@bun packages/basalt-ui/src/core/cn-theme.gen.ts
	@bun packages/basalt-ui/src/lint/generated/gen-zone-a.ts --write
	@bun packages/basalt-ui/scripts/gen-ui.ts
	@bun packages/basalt-ui/scripts/gen-basalt-names.ts
	@bun packages/basalt-ui/scripts/gen-astro-parts.ts
	@bun packages/basalt-ui/scripts/gen-contract.ts
	@bun packages/basalt-ui/scripts/check-rule-tags.ts --write
	@bun packages/basalt-ui/scripts/gen-recipes.ts
	@bun packages/basalt-ui/scripts/gen-docs.ts
	@bun packages/basalt-ui/scripts/gen-parts.ts
	@bun packages/basalt-ui/scripts/gen-oxlint.ts
	@bun packages/basalt-ui/scripts/gen-core-exports.ts
	@bun packages/basalt-ui/scripts/gen-platforms.ts
	@bun packages/basalt-ui/src/lint/stylelint/gen.ts
	@cd packages/basalt-ui && bun run build > /dev/null
	@$(MAKE) --no-print-directory sync-self
	@bun apps/playground-astro/scripts/matrix.ts --render
	@bun packages/basalt-ui/scripts/release-migrating.ts --render
	@cd apps/playground && ./node_modules/.bin/basalt-ui tokens:css --accents violet,rose,orange,green,teal --out src/accents.css > /dev/null
	@cd apps/expression && ./node_modules/.bin/basalt-ui tokens:css --accents violet,rose,orange,green,teal --out src/accents.css > /dev/null
	@git status --short

# `factory land` runs this after each rebase and commits what it changed among the `merge=generated` files of .gitattributes
merge-regenerate:
	@bun install --frozen-lockfile >/dev/null
	@$(MAKE) --no-print-directory regen

# A lead runs this right before it merges its pull request: PR CI green for the exact HEAD, generated files in sync, master not moved under it.
merge-guard: ## Refuse unless PR CI is green for HEAD, generated files are in sync and master did not move under the branch (MERGE_GUARD_ARGS=--wait waits for the head's CI first)
	@bun scripts/merge-guard.ts $(MERGE_GUARD_ARGS)

gen-check: ## Generated files in sync: gen-docs --check (JSDoc gate), gen-ui (primitive docs), table.css's phone tiers, gen-recipes, gen-parts, the eight css/ entries, one digest line in MIGRATING.md
	@bun packages/basalt-ui/scripts/gen-check.ts $(GEN_CHECK_FLAGS)
	@bun packages/basalt-ui/scripts/gen-recipes.ts --check
	@bun packages/basalt-ui/scripts/gen-parts.ts --check
	@bun packages/basalt-ui/src/css/generate.ts --check
	@bun packages/basalt-ui/scripts/release-migrating.ts --check-header
