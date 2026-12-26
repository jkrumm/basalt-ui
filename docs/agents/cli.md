# basalt-ui CLI: agent notes

## Key commands

`tokens:css`/`fonts:css` are the only commands with no install to resolve, so `bunx` is correct for
them **and only while basalt is not installed here** — once it is, they run through the local bin
like everything else. `init` always runs from the local bin: install `basalt-ui` first. See the note below.

```bash
./node_modules/.bin/basalt-ui init   # FIRST STEP, after `bun add basalt-ui`: the agent layer per harness (--harness), managed AGENTS.md block, DESIGN.md seed, toolchain seeds
basalt-ui --version         # one bare line, exit 0 — which CLI is actually running (also -v / version)
basalt-ui sync              # reconcile managed files (each harness's rules, skills, reviewer, hook entries, AGENTS.md block) + delete the ones this version or a moved placement retired
basalt-ui remove            # take the agent layer out: the ledger run backwards, block and hook entries included
basalt-ui sync --check      # CI freshness gate — exits non-zero if any managed file drifted or a retired one is still present
basalt-ui add <block>       # copy a block (a whole reference page, as source) into src/blocks/<block>/; add --list names them
basalt-ui docs StatCard     # one part's doc or a type its signature names, by name; parts --json lists every part: use when, never when, instead, import
basalt-ui shot / /docs --dist dist --out shots-1 --landing / --film   # a round's pictures; --landing (default /) routes are also shot at both first screens; on a site root a route with no built page fails by name
#   on a selling route metrics.json pages[].words counts prose per 900 px screen; data-shot-picture marks a hand-built picture or a live DOM island as picture, not prose
#   --film records each selling route with motion on into film/ and metrics.json film (every other shot reduces motion); JavaScript-driven motion (motion/react) cannot be seeked, its time frames show what the clock gave; film[].live is the first tagged picture shot in real time at 0, 1, 2.5 and 5 s, with the layout shifts of those seconds (shot detect: motion-1/still-picture, motion-2/jump)
#   data-shot-exclude="<name>" takes a subtree (an embedded editor) out of the craft-1 and craft-2 checks; the document overflow still counts it; detect lists it
#   data-shot-short="<reason>" on a reading pane holding one short document: no empty region inside its box, every other check kept; detect lists it
#   shot detect names cut text on any page (data-shot-cut="<reason>" marks a meant cut) and, on a site, a largely empty grid tile and a lone last tile
basalt-ui doctor            # integration health — SKIPPED is a third outcome and exits non-zero
bunx basalt-ui tokens:css   # emit the --basalt-* stylesheet (no React, no bundler) — bunx ONLY if basalt is not installed
bunx basalt-ui fonts:css    # emit the shipped --basalt-font-* stacks — same exception
```

Every subcommand rejects a flag it does not accept, exiting 1 and naming it; an unknown command says
so above the usage block. Neither is ever ignored — `doctor --json` used to run doctor and exit 0.

**One resolver:** `BASALT_CWD`, else the cwd, then the nearest `.basalt/manifest.json` there or above; `doctor`, `sync` and `lint` share it and never descend. The manifest's `roots` say what is scanned (`basalt.roots` in package.json only where there is no manifest), and `sync` refuses a directory the manifest above it does not declare. Two workspace packages that could be the Vite app, with neither singled out by the manifest's roots, are an error asking for `basalt.app`, never a guess. On a `tokens` install `sync` places the tokens AGENTS block, the token sheets and the stylelint preset, no rules, skills or hook.

**Run the local bin, not `bunx`.** `bunx` does not re-resolve a cached package, so it can execute
the version you just upgraded away from — one consumer filed a P0 against a 1.20.0 cache while
believing it was on 1.22.0. `init` and `sync` render every seeded script, CI step and hook with the
resolved local bin for this reason. `basalt-ui --version` is the
one-second check.

The agent layer is placed per harness (`src/cli/harness.ts`, manifest key `harnesses`): one source,
a directory per harness that reads it, every placed file in the digest ledger; `remove` runs the ledger
backwards. Frozen are the names, the block markers and the hook protocol (`docs/v3/CONTRACT.md` section 7),
never a directory. The editor hook is `.basalt/hook.mjs` (`basalt-ui lint --hook`), registered by `sync` in
each harness that runs a shell hook (`.claude/settings.json`, `.codex/hooks.json`) and run by a managed plugin
file where a harness's hooks are functions (`.opencode/plugins/basalt-hook.js`, `.pi/extensions/basalt-hook.js`:
`agent/templates/hook-run.js.tpl` plus the harness's half; none of either with `"hook": false`),
so the agent's off-law edits are caught as it writes. The install that answers an event is the nearest directory above the edited file with `.basalt/manifest.json`, inside the shim's own install (a git worktree is one): its roots, bin and working directory; a `stop` asks every install the session edited. The shim answers without starting the bin where the bin has nothing to say: an edit whose files are all outside the install, not lintable or under no root (a pre-edit of a dot path or a managed file always asks), and a stop where `git status` lists no lintable file under the roots. It carries `LINTABLE` and the root rule as copies, which `tests/cli/hook.test.ts` pins to the CLI's. It fails open: a shim or bin that cannot run allows the
edit and prints one line, so a broken release never stops every edit; the gate (`lint`, `sync --check`)
still holds. `lint` (and so the hook) first writes the `.basalt/sources.css` a stylesheet entry imports, the same bytes `basalt()` writes (`src/cli/lint/sources.ts`), so the verdict never depends on a prior build; a file without that generated mark is the app's own (`basalt({ sources: false })`) and is left as it is. `scripts/pack-agents.sh` runs a frozen copy of the 3.0 shim against every new bin. The CLI runs under Node 22.18+ (type stripping loads the `.ts` series file) and Bun; keep every CLI path on `node:` built-ins and pure-JavaScript dependencies (`yaml` reads pnpm-workspace.yaml; the
Node-only CI job runs `init`, `sync`, `doctor` and `lint` with no Bun on PATH).

Lint and format commands come from `src/lint/bin.ts`: `bun lint --no-script` and `bun fmt --no-script`
when `bun --version` is 1.5 or newer, else the project's oxlint and oxfmt. `bun lint` follows an
`extends` path as written (oxlint follows links on disk), so an app declares `basalt-config` itself.
A test that asserts the oxlint path passes `bunVersion: '1.4.5'`, so it holds on any local Bun.

`post-edit` blocks on the findings of the file it edited, except the kinds an unfinished multi-edit change
produces: an unused import or binding (`eslint/no-unused-vars`) and a name whose import the next edit still
adds (`react/jsx-no-undef`, `eslint/no-undef`). Those are held to the `stop` hook, which lints every changed
file in its final state, so one that is real still blocks the turn. Every other finding (a color literal, a
waiver, a control out of its home) blocks at the edit that wrote it; a `warn`-level rule (a new rule's first
release) blocks neither hook and fails no `lint` run, which only prints it. Where the harness has no stop event
(OpenCode's plugin), nothing is held: every finding blocks at post-edit.

> **Framework-internal only** — `bun scripts/check-coverage.ts` (a script, not a CLI subcommand
> as of C2/1.29.0) is a self-consistency gate for the basalt-ui repo itself (asserts SURFACES ↔
> rule files ↔ skill files ↔ package.json exports). Not a consumer command.
