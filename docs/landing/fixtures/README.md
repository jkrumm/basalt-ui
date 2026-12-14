# Landing fixtures

Negative fixtures for the landing rubric: the two pages the owner rejected on 2026-12-14. Each was scored 91 by the jury and rejected by him, so each is kept as the page as it was judged, shot with `basalt-ui shot`, the same metrics the rubric reads.

| Folder | Page | Shot on | Version the page showed |
|-|-|-|-|
| `basalt-ui-com-3.29.0` | https://basalt-ui.com/ | 2026-12-14, live (`--base`) | basalt-ui 3.29.0 (the live page contains "3.29.0") |
| `fpp-beta-2026-12-14` | https://next.free-planning-poker.com/ | 2026-12-14, built from free-planning-poker `f3b90cdc` (`--dist`) | free-planning-poker `f3b90cdc` |

The beta host no longer shows "estimations on version one" (checked 2026-12-14), so its fixture is the judged commit built locally.

A negative fixture: it must score under 65; never refresh it.

## Commands

Run from `apps/marketing`. Its `.basalt/manifest.json` declares a site root, so the round reads the content rubric (`rubric: "content"`); from the repo root the same run reads the app rubric. `--out` must sit inside the app, so shoot into `.shot-fixtures/` and move the folder here. Build the CLI first: `bun run build` in `packages/basalt-ui`.

```sh
# basalt-ui.com, live
cd apps/marketing
node ../../packages/basalt-ui/bin/basalt-ui.mjs shot / --base https://basalt-ui.com --landing / --film --states rest --out .shot-fixtures/basalt-ui-com-3.29.0
```

```sh
# FPP beta, built from the judged commit
git -C ~/SourceRoot/free-planning-poker archive f3b90cdc | tar -x -C /tmp/fpp-7220
(cd /tmp/fpp-7220 && bun install --frozen-lockfile --ignore-scripts && ASTRO_TELEMETRY_DISABLED=1 bun run --filter '@fpp/site' build)
cd apps/marketing
node ../../packages/basalt-ui/bin/basalt-ui.mjs shot / --dist /tmp/fpp-7220/apps/site/dist/beta --landing / --film --states rest --out .shot-fixtures/fpp-beta-2026-12-14
```

Then, in each `.shot-fixtures/<name>`: `rm -f board.html last.json .gitignore` (the tool writes a `*` ignore that hides the folder from git), move it into `docs/landing/fixtures/`, and delete the `.basalt/last-shot.json` the run wrote.

The guard is `scripts/evidence/fixtures.test.ts`.
