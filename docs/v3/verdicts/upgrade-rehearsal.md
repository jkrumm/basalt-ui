# Upgrade rehearsal: a 2.x install to a 3.x one

Plan row `rc-upgrade-door`, run on 2026-11-30. A fresh clone of the first app to port, in a scratch directory with its push URL disabled, its own checkout untouched. It is a workspace on 2.29.0: a code-routed Vite 7 app in one package, `basalt-ui` declared there and at the root. Installed: the packed tarball of this branch (it still carries version 2.29.0, as 3.0.0 is not released). No page was ported.

**Result: `init` exits 0 and `doctor` ends on `All 13 checks passed` (exit 0).** A second `init` changes no file, and `sync --check` is clean.

## Commands, in order

`<bin>` is `./<app>/node_modules/.bin/basalt-ui`, run at the repo root.

| #   | Command                                                         | Exit | Seconds |
| --- | --------------------------------------------------------------- | ---- | ------- |
| 1   | `bun install` (the app as it stands)                            | 0    | 3       |
| 2   | in `<app>`: `bun add --dev vite@^8 @vitejs/plugin-react@^6`     | 0    | 1       |
| 3   | in `<app>`: `bun add --exact <tarball>`                         | 0    | 1       |
| 4   | at the root: `bun add --dev --exact <tarball>`                  | 0    | 1       |
| 5   | `<bin> init --profile app` (installs the peers, ends in doctor) | 0    | 11      |
| 6   | `<bin> doctor`: 9 passed, 4 failed                              | 1    | 7       |
| 7   | hand work: the two removed-verb calls and the lint script       |      |         |
| 8   | `<bin> doctor`: 11 passed, 2 failed                             | 1    | 5       |
| 9   | hand work: `DESIGN.md` rewritten from the template              |      |         |
| 10  | `<bin> doctor`: 12 passed, 1 failed                             | 1    | 5       |
| 11  | hand work: the Vite config, the stylesheet entry, the router    |      |         |
| 12  | `<bin> doctor`: 13 passed                                       | 0    | 5       |

**Minutes:** under 1 minute of commands to the passing `doctor`. The hand edits (steps 7, 9 and 11) took an agent about 2 minutes in the first pass; the timed run replayed them. The porting that follows is not counted.

## What `init` did

It took the root from the 2.x `basalt.roots`. It retired 18 files as 2.x placed them (17 agent files and the seeded `.oxlintrc.json`), dropped the one `guard-hook` entry, kept the edited `DESIGN.md`, left the app's Vite config and stylesheet, and wrote the 3.x manifest. With `.basalt/` deleted by hand first, a second copy took the same root with no `--root`, retired the same 18 files and dropped the same hook entry.

## Every doctor line of the first run

All eleven are hand work, and each names a step of `basalt-app` setup.

| Check            | Lines | What it asked for                                            | Step             |
| ---------------- | ----- | ------------------------------------------------------------ | ---------------- |
| 5 lint-scan      | 1     | something invokes `basalt-ui lint`                           | Lint script      |
| 11 budgets       | 2     | `DESIGN.md` holds a color value, and names the 2.x library   | DESIGN.md        |
| 12 app-wiring    | 3     | the router's pending, error and not-found components         | Router entry     |
| 12 app-wiring    | 1     | the Vite plugin list                                         | Vite plugins     |
| 12 app-wiring    | 1     | the stylesheet entry                                         | Stylesheet entry |
| 12 app-wiring    | 1     | a 2.x scheme selector in a stylesheet                        | Scheme selectors |
| 13 2.x-leftovers | 2     | a package script and the CI workflow still run `check-theme` | 2.x command      |

## After the passing doctor

The pages still import 2.x, so the app does not type-check or build, which is expected. `migrate --from 2.29.0 --profile app` selects 148 rows on the untouched copy: 22 icon rows (the 21 names the app takes and the package row), the 8 `--mantine-*` variables with their catch-all row, and 52 `@mantine` rows. After the wiring edits `migrate --check` exits 1 on 32 removed symbols still imported: the page port.

## Found by the rehearsal, fixed in the same change

| Found                                                                                                  | Fix                                                                                   |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `init` wrote the token files, then refused the 2.x manifest and pointed to `migrate`                   | `init` reads it; a manifest neither version reads stops the run before any write      |
| `migrate` never printed a row for an `@mantine` or icon import: its census read basalt-ui imports only | the census binds the 2.x libraries rows name; they never fail `--check`               |
| A code-routed app could not pass `doctor`: only `createBasaltRouter` marked one, which 3.x removes     | a route tree built with `addChildren` is code-routed too, and needs no splitting flag |
| The same `init` command run twice declared the repo root as a second root                              | with no `--root`, `init` keeps the roots the manifest records                         |
| One `package.json` left on 2.x makes the presets load 2.x, and nothing said so                         | doctor check 13 names that file                                                       |

## What the playbook had to learn

Each is in `migrate.md` or `setup.md` of this change.

1. The order for a 2.x install: Vite 8, then 3.x in every `package.json` that declares basalt-ui, then `init`, then the doctor loop.
2. One setup step for each new doctor line: 2.x install, 2.x file, 2.x hook, 2.x command, 2.x lint config, 2.x config, Scheme selectors, DESIGN.md.
3. The wiring lines close without porting a page; only the compiler and the build wait for the port.
4. The router step for a route tree built in code.
5. A 2.x scaffold nobody edited is deleted and written again by `init`, not ported.
