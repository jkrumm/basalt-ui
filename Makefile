.DEFAULT_GOAL := help
.PHONY: help check check-fast ci-gate check-pre check-pre-fast check-post gen-check quality-matrix-fast astro-matrix astro-matrix-run astro-matrix-fast verify deploy logs marketing-image pre test test-fast layout layout-fast build evidence compare release release-dry sync-self regen merge-guard quality-matrix browser-shell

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
# `check` and `check-fast` differ in TWO steps: the layout suite (`check` runs all of it, `check-fast` the files the
# branch's changes reach, scripts/layout-select.ts) and the unit suite (the tests the changes reach, scripts/unit-select.ts).
# A pull request's CI run runs the same two on the selection its head reaches (scripts/ci-plan.ts, over the same selectors), and master's
# CI run runs both in full for the newest head only.
# `CI_SPLIT=1` is CI's `gate` job: `make check CI_SPLIT=1` runs only the steps of `check` that no other CI job runs
# (`ci-gate`), because the `checks`, `unit` and `layout` jobs run the rest. The step stays `make check`, the target
# project.yaml `checks.full` names, so the one gate has one name; locally `check` is unchanged.
check: ## Local CI gate: gen sync checks + build + pre + playground build + layout + coverage/doc-drift + pack-test (CI_SPLIT=1: only the steps no other CI job runs)
ifeq ($(CI_SPLIT),1)
	@$(MAKE) --no-print-directory ci-gate
else
	@$(MAKE) --no-print-directory check-pre browser-shell
	@$(call slot,layout) sh -c 'bun run test:layout $(bail) && bun run test:layout:harness $(bail)'
	@$(MAKE) --no-print-directory check-post
endif

# The lead's local check (project.yaml `checks.fast`): everything of `check` but the layout and unit suites is the same;
# those run only the files the branch's changes reach, and CI (checks.ci) runs the rest: the same selection on the pull request head, and the whole
# suite on master.
check-fast: ## Local check for a lead: `check` with only the layout, unit, matrix cells and Astro parts the branch's changes reach (a pull request's CI runs the same selection; master's CI runs everything)
	@$(MAKE) --no-print-directory check-pre-fast
	@$(MAKE) --no-print-directory layout-fast
	@$(MAKE) --no-print-directory check-post QUALITY_STEP=quality-matrix-fast ASTRO_STEP=astro-matrix-fast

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

# `check` runs the quality matrix and the Astro matrix always; `check-fast` each only when the branch touched one of its inputs.
QUALITY_STEP ?= quality-matrix
ASTRO_STEP ?= astro-matrix-run
check-post:
	@$(MAKE) --no-print-directory $(QUALITY_STEP)
	@$(MAKE) --no-print-directory $(ASTRO_STEP)
	@bun packages/basalt-ui/scripts/check-coverage.ts --check
	@bun packages/basalt-ui/scripts/check-agent-doc-drift.ts
	@bun packages/basalt-ui/scripts/check-contract-frozen.ts
	@bun packages/basalt-ui/src/ui/guard-completeness.ts
	@bun test ./packages/basalt-ui/src/ui/primitive.contract.test.tsx ./packages/basalt-ui/tests/ui/contract
	@$(MAKE) --no-print-directory playground-doctor expression-doctor
	@cd packages/basalt-ui && bun run pack-test

# apps/playground and apps/expression are sibling `init --profile app` installs: sync places their gitignored root copies and must
# leave every committed file in them as it is (a stale preset or AGENTS block fails here), then doctor passes all twelve checks.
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
# harness self-test when any of them runs. No layout input changed: no slot is taken, nothing runs. A run that failed
# leaves the files of its failed tests behind (scripts/failed-first.ts, node_modules/.cache), and the next run starts
# with them: a fix is proven in seconds, and one that is not whole fails there, not at the end of the minutes it took to reach.
LAYOUT_BUN = bun --config=./packages/basalt-ui/tests/layout/bunfig.toml test --timeout 60000 $(bail)
layout-fast: browser-shell ## Run only the layout files the branch's changes reach (BASE=<ref>, default origin/master)
	@files="$$(bun scripts/layout-select.ts --base $(or $(BASE),origin/master))" || exit $$?; \
	if [ -z "$$files" ]; then exit 0; fi; \
	files="$$(bun scripts/failed-first.ts order layout-fast $$files)"; \
	$(call slot,layout-fast) bun scripts/failed-first.ts run layout-fast file -- sh -c '$(LAYOUT_BUN) '"$$(echo $$files)"' && bun run test:layout:harness $(bail)'

# The unit tests the branch's changes reach (scripts/unit-select.ts): bun's module graph through `bun test --changed`
# plus the always-on set of tests that read files. A pull request's CI run runs the same selection; master's CI run and `make check` run the whole suite. Its slot is `unit-fast`, not
# `unit`: project.yaml lets the `unit` step run on the step host, whose copy of the tree has no git diff of the working
# tree, so `--changed` would see no change there and skip tests; `unit-fast` is declared nowhere and runs on the mini.
# The scheduler's ceiling is 1792 MiB, not the step's 2048 MiB peak budget: the estimates it sums sit under the measured
# RSS of parallel chunks, so the same budget is kept with ~12% headroom for that overshoot. On the mini no grant is set, so
# the run is serial and the ceiling never applies: its peak is the largest single process. That was gen-ui.test.ts at
# 2.3 GiB (2026-11-29: p90 2280 MiB), which parsed the real tree eight times; it parses it twice now and holds 1.2 GiB.
# The largest process now is gen-llms.test.ts at 1.75 GiB.
UNIT_FAST_PEAK_MIB = 1792
test-fast: ## Run only the unit tests the branch's changes reach (BASE=<ref>, default origin/master)
	@$(call slot,unit-fast) env UNIT_PEAK_MIB=$(UNIT_FAST_PEAK_MIB) bun scripts/unit-test.ts --changed --base $(or $(BASE),origin/master)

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
# BASALT_MATRIX_SHARD=<i>/<n> runs one share of the cells (tests/quality/matrix/shard.ts; master's CI run runs the sampled matrix as eight shards,
# a pull request's the routes its changes reach as one job).
# BASALT_MATRIX_ROUTES=<route,route> keeps only those routes' cells, before the shard divides them (tests/quality/matrix/routes.ts).
BASALT_MATRIX_SHARD ?=
BASALT_MATRIX_ROUTES ?=
quality-matrix: browser-shell ## Quality matrix in a real browser: make quality-matrix [QUALITY_MATRIX=sampled|full] [BASALT_MATRIX_SHARD=<i>/<n>]
	@$(call slot,quality-matrix) sh -c 'BASALT_MATRIX=$(QUALITY_MATRIX) BASALT_MATRIX_SHARD=$(BASALT_MATRIX_SHARD) BASALT_MATRIX_ROUTES=$(BASALT_MATRIX_ROUTES) bun --config=./packages/basalt-ui/tests/quality/matrix/bunfig.toml test --timeout 180000 $(bail) packages/basalt-ui/tests/quality/matrix'

# The sampled matrix is 426 cells (2026-11-22: 55 routes at two cells, 158 pages at two hover cells) and 4.8 s a cell under
# host load (measured 2026-11-21: 318 cells in 1515 s), so over 30 minutes whole. Master's CI run runs it whole as eight shards, for the
# newest head only; a pull request's CI run runs what `check-fast` runs; a lead never runs it whole. `check-fast` asks scripts/matrix-select.ts (merge base with BASE, default origin/master,
# through the working tree, untracked files included), which reads the playground's import graph (scripts/import-graph.ts):
# the routes whose render imports a changed file run (BASALT_MATRIX_ROUTES, the log names them and why), up to 48 cells; a
# module of the shell, a token sheet, a manifest or a file the graph cannot place runs the 24-cell smoke set; the matrix's
# own tests and support, or no merge base, runs it whole. A source module the harness imports runs the smoke set and the
# pages that import it (the smoke set alone past half the pages); no page reached, nothing. `make quality-matrix` and `make check` run it whole.
# A route that already passed at the same content (scripts/green-cache.ts: the files its render reaches, the matrix's own code and
# the manifests, unchanged) is not run again; a pass is recorded only when the step exits 0. The whole-matrix targets never read it.
# A route that failed runs alone first on the next run (scripts/failed-first.ts), the others after it: a fix is proven in a few
# cells before the rest of the routes' cells run, and one that is not whole fails there (in a slot the run stops at that first
# failure, as the single run does with --bail; without `factory` the rest runs too and every failure is reported).
quality-matrix-fast: ## Quality matrix: only the routes the branch's changes reach, the smoke set for a shared change, whole for a harness change (BASE=<ref>, default origin/master)
	@sel="$$(bun scripts/matrix-select.ts --base $(or $(BASE),origin/master))" || exit $$?; \
	case "$$sel" in \
		skip) exit 0;; \
		routes\ *) pages="$${sel#routes }"; \
			todo="$$(bun scripts/green-cache.ts plan quality "$$pages")" || todo="$$pages"; \
			if [ -z "$$todo" ]; then exit 0; fi; \
			first="$$(bun scripts/failed-first.ts first quality-matrix "$$todo")"; \
			rest="$$(bun scripts/failed-first.ts rest quality-matrix "$$todo")"; \
			rc=0; \
			for part in "$$first" "$$rest"; do \
				if [ -z "$$part" ]; then continue; fi; \
				bun scripts/failed-first.ts run quality-matrix route -- $(MAKE) --no-print-directory quality-matrix BASALT_MATRIX_ROUTES="$$part" || { rc=$$?; $(if $(bail),break,:); }; \
			done; \
			if [ "$$rc" -ne 0 ]; then exit $$rc; fi; \
			bun scripts/green-cache.ts record quality "$$todo";; \
		*) $(MAKE) --no-print-directory quality-matrix;; \
	esac

# The Astro matrix (docs/validation.md § Astro matrix): apps/playground-astro renders every part in every render mode
# on the built package; scripts/measure.ts measures each page in the headless shell and scripts/matrix.ts judges the run
# against docs/v3/verdicts/astro-matrix.json, which holds verdicts and byte budgets, never a measured size: a part that
# was static-clean and is not, a page past its budget or a page without an island that loads a script fails. The whole
# measured run is apps/playground-astro/.astro-matrix/matrix.md (CI keeps it as an artifact). UPDATE=1 records new parts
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
	@$(call slot,astro-matrix) bun apps/playground-astro/scripts/measure.ts $(if $(ASTRO_PARTS),--parts $(ASTRO_PARTS))
	@bun apps/playground-astro/scripts/matrix.ts $(if $(filter 1,$(UPDATE)),--update $(if $(REASON),--reason "$(REASON)"))
	@bun --filter @basalt-ui/playground-astro build:site
	@$(call slot,astro-matrix) bun apps/playground-astro/scripts/site-pages.ts

# The Astro matrix for the parts the branch's changes reach (BASE=<ref>, default origin/master; scripts/matrix-select.ts
# --astro, the quality matrix's rule over the parts' demo modules, up to 24 parts): the package's build config, a token
# sheet or the layout runs the 7-part smoke set, one part per family; the matrix's scripts, registry or record run it
# whole; no part reached, nothing. A pull request's CI run runs the same parts; master's CI run runs every part.
astro-matrix-fast:
	@sel="$$(bun scripts/matrix-select.ts --astro --base $(or $(BASE),origin/master))" || exit $$?; \
	case "$$sel" in \
		skip) exit 0;; \
		parts\ *) parts="$${sel#parts }"; \
			todo="$$(bun scripts/green-cache.ts plan astro "$$parts")" || todo="$$parts"; \
			if [ -z "$$todo" ]; then exit 0; fi; \
			$(MAKE) --no-print-directory astro-matrix-run ASTRO_PARTS="$$todo" || exit $$?; \
			bun scripts/green-cache.ts record astro "$$todo";; \
		*) $(MAKE) --no-print-directory astro-matrix-run;; \
	esac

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
	@cd apps/playground && ./node_modules/.bin/basalt-ui tokens:css --accents violet,rose,orange,green,teal --out src/accents.css > /dev/null
	@cd apps/expression && ./node_modules/.bin/basalt-ui tokens:css --accents violet,rose,orange,green,teal --out src/accents.css > /dev/null
	@git status --short

# A lead runs this right before it merges its pull request: PR CI green for the exact HEAD, generated files in sync, master not moved under it.
merge-guard: ## Refuse unless PR CI is green for HEAD, generated files are in sync and master did not move under the branch (MERGE_GUARD_ARGS=--wait waits for the head's CI first)
	@bun scripts/merge-guard.ts $(MERGE_GUARD_ARGS)

gen-check: ## Generated docs in sync: gen-docs --check (JSDoc gate), then gen-recipes --check
	@bun packages/basalt-ui/scripts/gen-docs.ts --check
	@bun packages/basalt-ui/scripts/gen-recipes.ts --check
	@bun packages/basalt-ui/scripts/gen-parts.ts --check
