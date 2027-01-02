# apps/marketing — basalt-ui.com

basalt's own site, and the proof of the `site` profile: Astro 7 pages built from `basalt-ui/static`
parts, rendered to HTML with no client JavaScript (the pages with islands say so in `src/AGENTS.md` and `src/route-rules.md`). FPP and the owner's other content sites copy what
works here, so a shortcut taken on this site becomes theirs. Root `AGENTS.md` holds the repo rules
(Bun, commits, never a bare `bun fmt`); root lint and `bun run fmt` skip this app, so lint it with `bun run lint` here. This file adds what only this app needs.

## How it is wired

The Astro integration, the layout, the docs route, the guides and the landing blocks are wired in
`src/AGENTS.md` (section How it is wired): read it before changing `astro.config.mjs`, a layout or a guide.

## Rules for a page

Before changing a page, component, island, layout or guide under `src/`, Read `src/AGENTS.md`: client directives, provider scope, slots and the prefetch rule.

## Validate

```bash
bun run build                                  # astro build, then the agent-skills index (needs packages/basalt-ui built first)
bun run typecheck                              # astro check, also part of the root typecheck
bun run measure -- --check [--browser]         # site-budgets.json: zero JS on static pages, island cost, CSS, LCP, CLS, and a layout shift of 0 on every guide
bun run reading [-- --strict]                  # every built reading page at 1440: a fence with no code block, a column off the header's left edge, a header unlike /docs/introduction's; findings, exit 0 unless --strict
```

## Proof objects

The landing page shows only what two scripts wrote: `scripts/proof.ts` the pictures of built pages and the real `init`,
`doctor` and `lint` output (`src/data/proof.json`, `src/assets/proof/`, committed because the image has no browser),
`scripts/facts.ts` the counts read from the package (`src/data/facts.json`, ignored: `dev`, `typecheck`, `build` and
`proof.test.ts` write it first). Never type a count or a transcript into a page.

```bash
bun scripts/proof.ts            # build, then retake everything (needs the Playwright shell: make browser-shell)
bun scripts/proof.ts --only <id>  # retake one picture; the other pictures and the rest of proof.json stay
bun scripts/facts.ts            # write facts.json again (a running dev server picks it up): no build, no browser
bun scripts/proof.ts --check    # the committed pictures and transcripts are whole, and a warning per stale picture, per watched path a sibling checkout lacks and per console fixture the software-factory contract no longer parses
bun scripts/proof.ts --check --strict  # a stale picture, a missing watched path or a drifted console fixture fails the run
bun scripts/proof.ts --stale    # retake only the pictures whose source changed, a note's picture included
```

A picture is stale when its route's files (or the other repo's app folder since the recorded commit, read from the checkout without fetching: the room against `origin/master`, the console, the reader, the draw workspace, the mail client and the start page, which are built from their working tree and recorded at `HEAD`, against `HEAD`, so commit an edit there before the retake; a repo that is not checked out is skipped and named) changed; CI warns
on every pull request and `make proofs` retakes it (after the sibling checkout's frozen install) and lands it; `make release` only files a signal naming it. A fixture a route imports is not watched: retake
that picture with `--only <id>`. `--rehash` records today's files as current without a retake.
A `moving` shot (the console: its repo commits faster than a retake lands) prints a `note:` instead of the warning and fails no
`--strict`; `--stale` retakes it with the others, so `make proofs` runs for it only beside another stale picture (`--only console` by hand).

A picture's page has one of seven sources (`scripts/proof/sources.ts`). Another repo is found under
`PROOF_SOURCE_ROOT` (default `~/SourceRoot`), and the commit it was built from is the picture's `source` in
`proof.json`. No picture shows real data.

- `playground`: this checkout's built playground.
- `fpp-room`: the Free Planning Poker room on its interface harness's own fixture, never a live room, built from a
  temporary worktree of free-planning-poker `origin/master` and removed after the run.
- `console`: the Software Factory console, built in the software-factory checkout (`apps/console/dist`, gitignored; the
  live console serves its own release). Every `/v1` call is answered from `scripts/proof/console-fixtures.ts`, made-up
  projects and figures parsed with the checkout's contract; a path without a fixture fails the capture. When the
  contract moves, fix the fixture, never the contract.
- `obsidian`: the basalt-ui-obsidian demo over the made-up notes in `scripts/proof/vault/`, built into a temp
  `--outDir`. Never its `make build` or default `VAULT_DIR`: that reads a private vault and writes the served
  `dist`. The reader is dark only, so its light files show the dark app. After a capture, `make -C
  <root>/basalt-ui-obsidian verify` still passes.
- `draw`: the basalt-ui-draw web app over its own seeded sample drawings (it keeps drawings in the browser; no server,
  no real data), built into a temp `--outDir` and recorded at `HEAD`.
- `mail`: the basalt-ui-mail demo over the invented mail it starts with (in-memory, no server), built into a temp
  `--outDir` and recorded at `HEAD`; `/?c=first` opens the first conversation.
- `startpage`: the basalt-ui-startpage public demo over its invented page (never a running one), built with its
  `vite.demo.config.ts` into a temp `--outDir`, its icons written beside it, and recorded at `HEAD`.

## Budgets

`site-budgets.json` holds the base ceilings. To raise a ceiling, add
`site-budget-raises/<row>/issue-<n>.json` with `{"by": 100, "reason": "why the measured cost grew"}`.
`by` is a positive delta in the row's units (bytes, milliseconds, or fractional CLS). CI adds all
raises for the row to its base; leave the base and docs alone so parallel raises compose. Static
module JS and guide CLS stay at zero. CI runs the check on every pull request. The image builds
`packages/basalt-ui` before the site (`Dockerfile`), so a workspace change carries its `COPY` edit.

This is a sibling install (`basalt.sibling` in `package.json`): its presets and manifest follow the
shipped rules. `make sync-self` resyncs it with the shipped sources the root links point to; CI fails when `basalt-ui sync` would
rewrite a committed file here. The tokens are the stock ones inside `basalt-ui/static.css`.

<!-- basalt:begin 3.96.1 -->

## basalt-ui (managed — do not hand-edit)

Refreshed by `basalt-ui sync`, profile `site`. Edit `DESIGN.md`, not this block.

**Precedence** (highest wins): `DESIGN.md` > the `basalt-v3-*` rules > the `basalt-v3-site` and `basalt-v3-landing` skills > any other design advice. Posture follows the page kind: `basalt-v3-site` rule. On a path under `marketing` in `.basalt/manifest.json` the order is DESIGN.md, then the owner's verdicts, then the `basalt-v3-*` rules.

**Installed:** the `basalt-v3-*` rules in `.claude/rules/` (Claude Code loads each by its paths; any other agent reads the one whose paths match before it edits); the `/basalt-v3-site` and `/basalt-v3-landing` skills in `.claude/skills/` (Claude Code); the `basalt-v3-site-reviewer` subagent.

**Run the local bin** (`./node_modules/.bin/basalt-ui`; in a workspace the app package's), never `bunx`, `init` included. **The edit hook.** None: a sibling install registers none, since the repo root's hooks are the other install's. Run `basalt-ui lint --changed` in `apps/marketing` after each edit; `bun run check` there is the gate.

**A defect in basalt-ui:** send it with a minimal reproduction (file, command, output) to the tracker in `bugs.url` of `node_modules/basalt-ui/package.json`. Never patch it locally: no edit under `node_modules`, no local copy of a part, a waiver only where no shipped part fits, its reason citing `upstream:<id>`.

<!-- basalt:end -->
