.DEFAULT_GOAL := help
.PHONY: help check check-fast ci-gate check-pre check-pre-fast check-post gen-check astro-matrix astro-matrix-run verify deploy logs marketing-image pre test test-fast layout layout-fast build evidence compare release release-dry sync-self regen merge-guard quality-matrix browser-shell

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
# A browser step that has failed once is a slot minute spent for nothing: where the steps run in a slot (`factory`
# installed) they stop at the first failing test, as the unit suite stops at its first failing process
# (scripts/unit-test.ts). CI has no `factory` and runs the same files through its own steps: a master run reports every job's failures,
# a pull-request run cancels its other jobs at the first red one.
bail = $(if $(shell command -v factory 2>/dev/null),--bail,)

# The local gate: the validation CI runs (.github/workflows/ci.yml), all in one target. Builds FIRST
# on purpose — the playground's typecheck and `bun run pre`'s lint resolve
# `basalt-ui/*` through the package's `exports` — both read `dist`, not the working tree, so a gate
# that built last would grade the previous build (packages/basalt-ui/MAINTAINING.md, "a gate reading
# dist"). `pack-test` rebuilds anyway; the point of the first build is what `pre` reads.
# `check-fast` is `check` without its browser suites (layout, quality matrix, Astro matrix) and with the unit tests
# narrowed to the ones the branch reaches (scripts/unit-select.ts). A pull request's CI run runs those three suites on
# what its head reaches (scripts/ci-plan.ts, over scripts/layout-select.ts and scripts/matrix-select.ts) next to the
# same unit selection, `make merge-guard` refuses a head without that run green, and master's CI run runs everything,
# for the newest head only. So a browser suite in `check-fast` would prove the same head a second time, in a slot of
# the mini. `CI_SPLIT=1` is CI's `gate` job: `make check CI_SPLIT=1` runs only the steps of `check` that no other CI job runs
# (`ci-gate`), because the `checks`, `unit` and `layout` jobs run the rest. The step stays `make check`, the target
# project.yaml `checks.full` names, so the one gate has one name; locally `check` is unchanged.
check: ## Local CI gate: gen sync checks + build + pre + playground build + layout + coverage/doc-drift + pack-test (CI_SPLIT=1: only the steps no other CI job runs)
ifeq ($(CI_SPLIT),1)
	@$(MAKE) --no-print-directory ci-gate
else
	@$(MAKE) --no-print-directory check-pre browser-shell
	@$(call slot,layout) sh -c 'bun run test:layout $(bail) && bun run test:layout:harness $(bail)'
	@$(MAKE) --no-print-directory quality-matrix
	@$(MAKE) --no-print-directory astro-matrix-run
	@$(MAKE) --no-print-directory check-post
endif

# The lead's local check (project.yaml `checks.fast`): the static gates, the builds, the unit tests the branch reaches
# and the pack test. It runs no browser suite: CI runs those on the pull request head.
check-fast: ## Local check for a lead: static gates, builds, the unit tests the branch reaches, pack-test; the browser suites run in the pull request's CI
	@$(MAKE) --no-print-directory check-pre-fast
	@$(MAKE) --no-print-directory check-post

# What CI's `gate` job runs as `make check CI_SPLIT=1` (.github/workflows/ci.yml): the steps of `check` that no other CI job runs. The `checks`
# job runs the formatters, lint, typecheck, budgets, coverage, drift and contract-frozen gates (the `gate` job runs the pack test after `ci-gate`), the `unit` job
# the unit suite (which includes the contract tests), the `layout` shards the layout suite, the `quality-matrix` job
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
	@bun packages/basalt-ui/src/ui/guard-completeness.ts

check-pre:
	@$(MAKE) --no-print-directory check-build
	@bun run pre
	@bun --filter @basalt-ui/playground build
	@bun --filter @basalt-ui/expression build

# `check-pre` with the unit step of `pre` narrowed to the tests the branch reaches (`pre:static` is `pre` without it).
check-pre-fast:
	@$(MAKE) --no-print-directory check-build
	@bun run pre:static
	@$(MAKE) --no-print-directory test-fast
	@bun --filter @basalt-ui/playground build
	@bun --filter @basalt-ui/expression build

check-build:
	@bun packages/basalt-ui/scripts/gen-oxlint.ts --check
	@$(MAKE) --no-print-directory gen-check
	@bun scripts/check-legacy-names.ts
	@cd packages/basalt-ui && bun run build

# The static steps after the suites: `check` and `check-fast` both run them.
check-post:
	@bun packages/basalt-ui/scripts/check-coverage.ts --check
	@bun packages/basalt-ui/scripts/check-agent-doc-drift.ts
	@bun packages/basalt-ui/scripts/check-contract-frozen.ts
	@bun packages/basalt-ui/src/ui/guard-completeness.ts
	@bun test ./packages/basalt-ui/src/ui/primitive.contract.test.tsx ./packages/basalt-ui/tests/ui/contract
	@$(MAKE) --no-print-directory playground-doctor expression-doctor
	@cd packages/basalt-ui && bun run pack-test

# apps/playground and apps/expression are sibling `init --profile app` installs: sync places their gitignored root copies and must
# leave every committed file in them as it is (a stale preset or AGENTS block fails here), then doctor passes every check.
define app-doctor
@cd apps/$(1) && before="$$(git diff -- . | shasum)" && ./node_modules/.bin/basalt-ui sync > /dev/null \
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

# The marketing/docs site deploys continuously on every push to master via RollHook
# (.github/workflows/deploy.yml), so there is nothing to run by hand here. npm publishing is a
# release process, not a deploy — it lives in `make release`.
deploy: ## No-op — the site is deployed by CI on push (npm publishing is `make release`)
	@echo "deployed by CI on push"

# Bounded tail, never -f: reads the production marketing container's logs and returns. The compose
# service name matches the deploy image (basalt-ui-marketing, .github/workflows/deploy.yml).
logs: ## Print the last 200 lines of the production container's logs, then exit
	@ssh vps 'docker logs --tail 200 $$(docker ps -q --filter "label=com.docker.compose.service=basalt-ui-marketing" | head -n1)'

# The production image build without the push: CI deploys on every apps/marketing/** change, and a root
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

# The browser of the layout and quality-matrix suites is BASALT_TEST_BROWSER=shell|chrome (tests/support/test-browser.ts).
# `chrome` is the installed Google Chrome and downloads nothing; `shell` is Playwright's chromium-headless-shell,
# fetched here and nowhere else (a no-op when the pinned revision is already in the Playwright cache). `check`,
# `layout`, `layout-fast` and `quality-matrix` depend on it, so a local gate never skips for a missing shell.
browser-shell: ## Install Playwright's chromium-headless-shell (BASALT_TEST_BROWSER=shell)
	@bun x playwright-core install --only-shell chromium

layout: browser-shell ## Run the layout regression suite (real CSS geometry, headless shell)
	@$(call slot,layout) sh -c 'bun run test:layout $(bail) && bun run test:layout:harness $(bail)'

# The layout files the branch's changes reach (scripts/layout-select.ts prints them and why, on stderr), plus the
# harness self-test when any of them runs. No gate runs it: it is for a lead who writes a layout test or reproduces a
# red layout job of CI. No layout input changed: no slot is taken, nothing runs. A run that failed
# leaves the files of its failed tests behind (scripts/failed-first.ts, node_modules/.cache), and the next run starts
# with them: a fix is proven in seconds, and one that is not whole fails there, not at the end of the minutes it took to reach.
LAYOUT_BUN = bun --config=./packages/basalt-ui/tests/layout/bunfig.toml test --timeout 60000 $(bail)
layout-fast: browser-shell ## Run only the layout files the branch's changes reach (BASE=<ref>, default origin/master)
	@files="$$(bun scripts/layout-select.ts --base $(or $(BASE),origin/master))" || exit $$?; \
	if [ -z "$$files" ]; then exit 0; fi; \
	files="$$(bun scripts/failed-first.ts order layout-fast $$files)"; \
	$(call slot,layout-fast) bun scripts/failed-first.ts run layout-fast -- sh -c '$(LAYOUT_BUN) '"$$(echo $$files)"' && bun run test:layout:harness $(bail)'

# The unit tests the branch's changes reach (scripts/unit-select.ts): bun's module graph through `bun test --changed`
# plus the always-on set of tests that read files. A pull request's CI run runs the same selection; master's CI run and `make check` run the whole suite. Its slot is `unit-fast`, not
# `unit`: its runs are shorter and smaller than the suite's, and the factory learns both by name. The files are picked
# in front of the slot (`--pick`), on the lead's working tree, as `layout-fast` does, and the run takes the list: the step
# may run on the step host (project.yaml `steps.unit-fast`), whose copy is a commit of that tree.
# The scheduler's ceiling is 1792 MiB, not the step's 2048 MiB peak budget: the estimates it sums sit under the measured
# RSS of parallel chunks, so the same budget is kept with ~12% headroom for that overshoot. On the mini no grant is set, so
# the run is serial and the ceiling never applies: its peak is the largest single process. That was gen-ui.test.ts at
# 2.3 GiB (2026-11-29: p90 2280 MiB), which parsed the real tree eight times; it parses it twice now and holds 1.2 GiB.
# The largest process now is gen-llms.test.ts at 1.75 GiB.
UNIT_FAST_PEAK_MIB = 1792
test-fast: ## Run only the unit tests the branch's changes reach (BASE=<ref>, default origin/master)
	@set -f; pick="$$(bun scripts/unit-test.ts --changed --base $(or $(BASE),origin/master) --pick)" || exit $$?; \
	$(call slot,unit-fast) env UNIT_PEAK_MIB=$(UNIT_FAST_PEAK_MIB) bun scripts/unit-test.ts $$pick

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
evidence: ## Measure bundle/screens/lighthouse/...: make evidence LABEL=<label> [DIST=<dir>] [ROUTES=<file>] [LANES=a,b]
	@test -n "$(LABEL)" || { echo "usage: make evidence LABEL=<label> [DIST=<dir>] [ROUTES=<file>] [LANES=a,b]"; exit 2; }
	@$(if $(or $(if $(LANES),,x),$(EVIDENCE_LANES)),bun scripts/evidence/index.ts --label "$(LABEL)" $(if $(DIST),--dist "$(DIST)") $(if $(ROUTES),--routes "$(ROUTES)") $(if $(EVIDENCE_LANES),--lanes "$(EVIDENCE_LANES)"))
	@$(if $(if $(LANES),$(findstring quality,$(LANES)),x),$(MAKE) --no-print-directory quality-matrix QUALITY_MATRIX=full)

# The quality matrix (quality-contract section 4; packages/basalt-ui/tests/quality/matrix): every
# playground route in real Chrome against the seeded offenders. QUALITY_MATRIX=sampled is what `make
# check` runs (1800 light en + 390 dark pseudo-locale per route); `make evidence` runs `full` (x both
# schemes) unless LANES excludes `quality`. Needs the built package and playground deps, like `check`.
QUALITY_MATRIX ?= sampled
# BASALT_MATRIX_SHARD=<i>/<n> runs one share of the cells (tests/quality/matrix/shard.ts; master's CI run runs the sampled matrix as four shards,
# a pull request's the routes its changes reach as one job).
# BASALT_MATRIX_ROUTES=<route,route> keeps only those routes' cells, before the shard divides them (tests/quality/matrix/routes.ts).
BASALT_MATRIX_SHARD ?=
BASALT_MATRIX_ROUTES ?=
# BASALT_MATRIX_CONCURRENCY=<n> runs n cells at once (CI: 3); unset, one at a time, which is what the mini's memory budget counts.
# On the factory's step host (project.yaml `steps.quality-matrix`) the step sizes itself from its grant, as the unit suite
# does: CI's 3 when it has 3 cores and 2560 MiB (measured there 2026-11-30: whole and sampled 85 min one at a time, 31 min
# and a 2055 MiB peak at 3). The cells are the same either way.
MATRIX_GRANT = c="$(BASALT_MATRIX_CONCURRENCY)"; if [ -z "$$c" ] && [ "$${FACTORY_STEP_CORES:-0}" -ge 3 ] && [ "$${FACTORY_STEP_MEM_MIB:-0}" -ge 2560 ]; then c=3; fi
quality-matrix: browser-shell ## Quality matrix in a real browser: make quality-matrix [QUALITY_MATRIX=sampled|full] [BASALT_MATRIX_SHARD=<i>/<n>]
	@$(call slot,quality-matrix) sh -c '$(MATRIX_GRANT); BASALT_MATRIX=$(QUALITY_MATRIX) BASALT_MATRIX_SHARD=$(BASALT_MATRIX_SHARD) BASALT_MATRIX_ROUTES=$(BASALT_MATRIX_ROUTES) BASALT_MATRIX_CONCURRENCY=$$c bun --config=./packages/basalt-ui/tests/quality/matrix/bunfig.toml test --timeout 180000 $${c:+--max-concurrency=$$c} $(bail) packages/basalt-ui/tests/quality/matrix'

# The sampled matrix is 426 cells (2026-11-22: 55 routes at two cells, 158 pages at two hover cells) and 4.8 s a cell under
# host load (measured 2026-11-21: 318 cells in 1515 s), so over 30 minutes whole. Master's CI run runs it whole as four
# shards, three cells at once, for the newest head only; a pull request's CI run runs the cells scripts/matrix-select.ts names for its head.
# A lead never runs it whole: a red CI job is reproduced with BASALT_MATRIX_ROUTES=<the failing routes>.

# The Astro matrix (docs/validation.md § Astro matrix): apps/playground-astro renders every part in every render mode
# on the built package; scripts/measure.ts measures each page in the headless shell and scripts/matrix.ts judges the run
# against docs/v3/verdicts/astro-matrix.json, which holds verdicts and byte budgets, never a measured size: a part that
# was static-clean and is not, a page past its budget or a page without an island that loads a script fails. The whole
# measured run is apps/playground-astro/.astro-matrix/matrix.md (CI keeps it as an artifact). Both builds run first; the
# measure, the check and the site pages share one slot, because the check reads what the measure wrote and the step
# host (project.yaml `steps.astro-matrix`) sends no file back: a green run there leaves no .astro-matrix here (a red one
# runs again on the mini and leaves it). UPDATE=1 writes the committed record, so it stays on the mini. UPDATE=1 records new parts
# and flipped verdicts and raises every budget the run exceeds, which needs REASON="<why>"; a size inside its budget
# never rewrites the record.
# `astro-matrix` builds the package first; `check` has built it already and runs `astro-matrix-run`.
astro-matrix: browser-shell ## Astro playground: build, measure every part per render mode, check the budgets in docs/v3/verdicts/astro-matrix.json (UPDATE=1 REASON="<why>" raises them)
	@cd packages/basalt-ui && bun run build
	@$(MAKE) --no-print-directory astro-matrix-run

# ASTRO_PARTS=<id,id> measures only those parts and their families' pages; the check then judges those alone, and
# UPDATE=1 on it rewrites only their lines.
ASTRO_PARTS ?=
REASON ?=
astro-matrix-run:
	@bun --filter @basalt-ui/playground-astro build
	@bun --filter @basalt-ui/playground-astro build:site
	@$(if $(filter 1,$(UPDATE)),FACTORY_SLOT_REMOTE=0 MATRIX_REASON="$(REASON)") $(call slot,astro-matrix) sh -c 'bun apps/playground-astro/scripts/measure.ts $(if $(ASTRO_PARTS),--parts $(ASTRO_PARTS)) && bun apps/playground-astro/scripts/matrix.ts $(if $(filter 1,$(UPDATE)),--update $(if $(REASON),--reason "$$MATRIX_REASON")) && bun apps/playground-astro/scripts/site-pages.ts'

# Design-parity board (scripts/evidence/compare.ts): crops each mapped playground pattern beside the local
# Keel reference (.design-parity/keel/) into .design-parity/<LABEL>/ unless OUT is given. Images and board.html
# never enter git; compare.json lands in .evidence/design-parity/<LABEL>/ (gitignored). Builds the playground unless DIST is given.
compare: ## Side-by-side design-parity board: make compare LABEL=<label> [OUT=<dir>] [DIST=<dir>] [PATTERNS=a,b]
	@test -n "$(LABEL)" || { echo "usage: make compare LABEL=<label> [OUT=<dir>] [DIST=<dir>] [PATTERNS=a,b]"; exit 2; }
	@bun scripts/evidence/compare.ts --label "$(LABEL)" $(if $(OUT),--out "$(OUT)") $(if $(DIST),--dist "$(DIST)") $(if $(PATTERNS),--patterns "$(PATTERNS)")

release-dry: ## Preview the next release — dry run only, publishes nothing
	@scripts/release.sh dry

release: ## Dry run, show the version bump, confirm, then publish to npm
	@scripts/release.sh

sync-self: ## Link basalt-ui's own shipped rules + skills into this repo's /.claude/ (dogfood), then resync the three sibling installs (apps/marketing, apps/playground, apps/expression)
	@bun packages/basalt-ui/scripts/sync-self.ts
	@cd apps/marketing && ./node_modules/.bin/basalt-ui sync
	@cd apps/playground && ./node_modules/.bin/basalt-ui sync
	@cd apps/expression && ./node_modules/.bin/basalt-ui sync

# The one command after a rebase (docs/factory-leads.md): every committed file a script derives from the tree, written
# again. No slot, no browser: the dogfood links, the marketing install's manifest digests, the Astro matrix's .md and
# the oxlint presets. A measured number is no committed record, so nothing here measures. The marketing sync renders
# its presets from the built package, and a rebase leaves dist behind the source, so it builds first (about 45 s).
regen: ## After a rebase: rewrite every generated file (sync-self, the marketing manifest, the Astro matrix .md, the oxlint presets); no slot, no browser
	@cd packages/basalt-ui && bun run build > /dev/null
	@$(MAKE) --no-print-directory sync-self
	@bun apps/playground-astro/scripts/matrix.ts --render
	@bun packages/basalt-ui/scripts/gen-oxlint.ts
	@bun packages/basalt-ui/scripts/gen-parts.ts
	@bun packages/basalt-ui/scripts/release-migrating.ts --render
	@cd apps/playground && ./node_modules/.bin/basalt-ui tokens:css --accents violet,rose,orange,green,teal --out src/accents.css > /dev/null
	@cd apps/expression && ./node_modules/.bin/basalt-ui tokens:css --accents violet,rose,orange,green,teal --out src/accents.css > /dev/null
	@git status --short

# A lead runs this right before it merges its pull request: PR CI green for the exact HEAD, generated files in sync, master not moved under it.
merge-guard: ## Refuse unless PR CI is green for HEAD, generated files are in sync and master did not move under the branch (MERGE_GUARD_ARGS=--wait waits for the head's CI first)
	@bun scripts/merge-guard.ts $(MERGE_GUARD_ARGS)

gen-check: ## Generated docs in sync: gen-docs --check (JSDoc gate), gen-recipes, gen-parts, one digest line in MIGRATING.md
	@bun packages/basalt-ui/scripts/gen-docs.ts --check
	@bun packages/basalt-ui/scripts/gen-recipes.ts --check
	@bun packages/basalt-ui/scripts/gen-parts.ts --check
	@bun packages/basalt-ui/scripts/release-migrating.ts --check-header
