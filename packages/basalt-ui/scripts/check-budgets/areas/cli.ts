/**
 * Area: cli — non-test lines of the `basalt-ui` CLI (`src/cli/**`).
 */
import { join } from 'node:path'

import { PKG_ROOT, totalLines, walkFiles } from '../lib'
import type { Raises, RowDef } from '../lib'

export const rows: readonly RowDef[] = [
  // 4000 -> 4250: the AGENTS.md block move + the doctor checks (the CLAUDE.md migration was removed in 2.0).
  // 4250 -> 4350: doctor's `exact-peers` and `config-keys` (argo friction rows 1-3).
  // 4350 -> 4450: `resolveAppDir` + the app-dir seeds/doctor check (argo friction rows 4-5).
  // 4450 -> 4525: the import-graph `app-wiring` follow + the Makefile-aware CI gate (argo friction rows 11-12).
  // 4525 -> 4589: doctor's `oxlint-floor` and the CSS + dropped-list scan in `dropped-subpaths` (argo friction rows 61, 63, 66).
  // 4589 -> 4628: the Start-app seed skip in `init`/`sync` and doctor's Start `app-wiring` (argo friction rows 62, 67).
  // 4628 -> 4674: Start `app-wiring` rejects a `router=` provider, plus the `queryClient` heuristic warning (rows 62, 67).
  // 4674 -> 4710: any-tag `router=` + spread detection in Start `app-wiring`, and `sync`'s stale-seed warning (rows 62, 67).
  // 4710 -> 4726: literal-aware provider tags, sticky spread match, and the split stale-seed warning (rows 62, 67).
  // 4726 -> 4859: #261's `router-wiring` module and `source-text` helper (rows 71, 72, 74) — comments restored rather than condensed.
  // 4859 -> 4890: `installRootAbove` (cli/install-root.ts) — one predicate for doctor and sync, with the same-install check (row 77, review of #267).
  // 4890 -> 4955: the declared `basalt.shell: false` — config key, seed skip, shared seed-retire notice and the doctor finding (ledger row 82, linewatch W2).
  // 4955 -> 5020: `app-wiring` accepts one provider in the root or a pathless layout, fails an untyped `createRootRoute` and a missing root (ledger rows 113, 115, weatherorb W37).
  // 5020 -> 5165: `app-wiring` follows one import hop (relative or tsconfig `paths`) to a provider wrapper; `sync` judges a Start seed by content (ledger rows 121-123, weatherorb W39); the hop resolver and provider-tag reader are leaf modules.
  // 5165 -> 7073 (W31): `basalt-ui shot` +1691 (cli/shot/: capture with per-state crops, contact sheets, the in-page measurer and theme scale incl. basalt's own `--basalt-*` steps, the board, out-dir safety, the launcher; SPEC § 9.5); the reviewer install and rule `paths:` from `basalt.roots` +75 (rows 135-136); doctor's stale-board notice and optional Playwright line +142 (cli/board-freshness.ts).
  // 7073 -> 7098 (W32): `shot` reports a full-round radius as "full" — the raw radius reading, `radiusReading` and its two call sites in cli/shot/ (+25).
  // 7098 -> 7100 (W32): `radiusReading`'s zero-size and percentage branches (+2).
  // 7100 -> 7124 (W33): `shot` hovers a declared `data-shot-at` point and probes for a rendered readout only (+24).
  // 7124 -> 7132 (W33 review): `data-shot-at` parsed by one anchored pattern within [0, 1] (+8).
  // 7132 -> 7478 (fix/shot-real-data): `shot` on a real, signed-in app (+346). Owner-requested (2026-10-17), consumer: argo. cli/shot/real-data.ts +165 (`@env`/`@file` resolution, header and `--api` validation, the read-only proxy with its depth-only log, status classes and timeout, the origin-guarded absent-only seed script), capture.ts +89 (one `visit` that loads, auto-anchors and checks the data; per-visit problem scoping with `collect`/`flagProblems`; `--wait`), index.ts +46 (six flags and their rules, proxy wiring), serve.ts +25 (Host/Origin/Fetch-Metadata guard), help.ts +20 (flags, `multiple` in the option type, the real-app example).
  // 7478 -> 7512 (W36): `managedFiles` walks `agent/skills/<name>/` so a skill's `references/**` are managed files too; injectable `pkgRoot` on init/sync/renderContext; upward empty-dir prune (+34).
  // 7478 -> 8006 (w36 reviewer-detector): `basalt-ui shot detect` (cli/shot/detect.ts: the LLM-free [measured] rules, oxlint JSON, severity and score, history trend), the `absent` anchor status (capture.ts), the help text and `--lint` flag (+528).
  // 8006 -> 8050 (w36 review round 1): detect's atomic history/detect.json write with `.bak` recovery and clean I/O errors, `craft-1/scale-missing`, P0/P1-only exit (+44).
  // 8084 -> 8087 (W36 palette-guard): `check-theme` routes the series module to `series-palette` through one helper (+3).
  // 8087 -> 8091 (w36 button-section-inset): `shot` measure skips text inside a disabled control, WCAG 1.4.3 (cli/shot/measure.ts +4).
  // 8091 -> 8427 (w37 harness): shot hides chrome and frames tall anchors, reveals in-page with a short step timeout and reports `absent`, warns and detects a route with no data-shot-states; `init` seeds a stock Vite main.tsx and its peers (+336: 8427 - 8091).
  // 8427 -> 8443 (w37 harness-hover): the launcher passes blink pointer settings so a desktop context reports `hover: hover` / `pointer: fine` (cli/shot/playwright.ts +16).
  // 8443 -> 8457 (w37 harness-hover r2): `craft-7/no-declared-states` is P2 and names the anchors holding a state surface (`stateful` on the shot record, cli/shot/capture.ts + detect.ts +14).
  // 8457 -> 8463 (w43 shot-strip, argo UPSTREAM Wave 53 row 2): an anchor first seen in a URL state gets a `rest` `absent` record, so the board never calls a legitimate absence "not captured" (cli/shot/capture.ts +6). Consumer: argo body composition.
  // 8463 -> 8480 (w44 shot-scrollport): a full-page shot grows only by the page scrollport's hidden height, never a nested scroll box's (cli/shot/capture.ts +17). Consumer: every `basalt-ui shot` user — found on the playground S3 item timeline at 390; argo boards shoot the same harness.
  // 8480 -> 8668 (w48 friction rows 168-179, argo-friction.md): `shot` rejects a whitespace route, names the project in --out errors, auto-anchors fall back to main/section/header/form, `shot detect` prints "nothing measured" and a per-out-dir trend with finding counts, warns when every route renders the same content, names the contrast threshold (cli/shot/ + help.ts +77); `doctor --from <version>` and the stale tokens/fonts sheet warning (cli/doctor*.ts +112); sync's read-only root-template report paid for itself by trimming comments (-1). Consumers: linewatch, rollhook, obsidian, rb (the 2.28 bumps).
  // 8668 -> 8843 (w49 cli, argo-friction rows 186 + W48 P3): `init` wires the router plugin into vite.config, runs the lockfile's install and one vite build for routeTree.gen.ts (cli/init.ts + the injected, time-boxed `run` in index.ts; the pending install/build is read from artifacts so a re-run says what is left, the pm read from the nearest lockfile, `--no-install`, +140); a hover/tooltip crop first clears the previous anchor's tooltip (cli/shot/capture.ts, +24); `no-declared-states` is per anchor (capture.ts + detect.ts, +11). Consumers: every stock-Vite `init` and `shot` user (argo, linewatch, rollhook).
  // 8843 -> 8870 (w50 table, PR 538): a hover crop mutes every other visible tooltip while it is taken and restores exactly those (cli/shot/capture.ts +27). Consumers: every `basalt-ui shot` user.
  // 8870 -> 8879 (w51 shot): a hover/tooltip crop with no `aria-describedby` claims the readout inside its own trigger, so an earlier chart's stale one never wins `.first()` (cli/shot/capture.ts +9). Consumers: every `basalt-ui shot` user.
  // 8879 -> 8923 (v3 verb stubs): `eject`, `migrate` and `lint` registered as not-implemented verbs (cli/verbs-v3.ts +39, the dispatcher case +5). Consumer: shutterflow and image-gateway, whose direct 1.x jump runs `migrate --from`.
  // 8923 -> 9691 (v3-mig-cli): `basalt-ui migrate` (cli/migrate/: row reader and chain fold, import census, report and `--check`, +763) replaces the stub case. Consumer: shutterflow and image-gateway, whose direct 1.x jump runs `migrate --from`.
  // 9691 -> 9836 (v3 sync, v3-sk-2-sync): the manifest reader/writer (cli/manifest.ts) and the render-and-compare engine with its block splice (cli/sync/, +512) replace the 2.x cli/sync.ts (-342); the 2.x ledger engine in index.ts stays until v3-sk-3 rewrites `init`, the only caller left (+145 net). Consumer: rollhook (the first G0 `bridge` install).
  // 9836 -> 11138 (v3-prim-p7-eject): `basalt-ui eject` with `--all`, `--adopt`, `--undo`, `--raise` (cli/eject/: flag parse, root and app resolution, the JSONC paths writer, the ledger row and budget raise, +987) and the merge helpers `sync` imports (cli/merge/: header, seed digest and import rewrite, `git merge-file` wrapper, formatter resolve, the root-export check, +305) replace the stub case (+1 net in index.ts and verbs-v3.ts; totalLines counts each new file one line longer than wc). Consumer: console (`--adopt` of its base-nova files) and rb (`--adopt --raise` for the PIN entry).
  // 11138 -> 11309 (v3-sk-3b-budget): the consumer budget module (cli/budget/: the `.basalt/budget.json` type, seed, reader, writer, breach count and the base-ref ratchet `landBudget`, +171). Consumer: rollhook (`init` seeds it and `lint` counts it on the first G0 `bridge` install).
  // 11309 -> 11637 (v3-tok-t4-cli): `tokens:css` is rewritten onto the v3 emitters with `--format json` and `--extra` (cli/tokens-css.ts +103 net, the app-token loader and emitter cli/tokens-css-extra.ts +214, the flag schema in cli/help.ts +10). Consumer: rb (`--basalt-confidence-*` through `--extra`) and weatherorb (`--basalt-weatherorb-*`).
  // 11637 -> 11886 (v3-cli-sibling): the temporary `basalt.sibling` key: the resolver (cli/resolver.ts), the sibling placement and prefix (cli/sync/sibling.ts, render and engine `repo:` paths), `init` and doctor's sibling branches, the manifest `sibling` field (+249). Consumer: argo and shutterflow, whose second install runs after the 3.0.0 publish; removed with the last cutover.
  // 11886 -> 11933 (v3-lint-1-eject-zones): `sync` and `eject` write the consumer oxlint preset through `buildPreset`, so a bridge root's vendored zone and an ejected primitive's structure zone are in it (cli/presets.ts +37, cli/eject/index.ts +10: eject rewrites the preset when a row changes). Consumer: console, whose ejected primitives lint clean right after `eject`.
  // 11933 -> 12047 (v3-wiring-1-init-scaffold): `init --profile app` writes the router scaffold its templates promise (cli/init/router-seeds.ts, the seed-to-template map in cli/router-wiring.ts, the router plugin in the Vite patch, +113). Consumer: shutterflow's `app` install, which wrote these seven files by hand.
  // 12047 -> 12245 (v3-wiring-1-wiring): `init` installs the `app` profile's runtime and build peers from one table (cli/peers.ts), patches the stock Vite config and stylesheet to the one entry and wires the lint script (cli/init/steps.ts +153); doctor resolves `oxlint` from the project's bin and passes the ratchet on a repo with no base. Consumer: a fresh create-vite `app` install, which needed each of these by hand.
  // 12245 -> 12281 (v3-wiring-2-generated-tree): `init --profile app` writes the router's generated tree (`src/routeTree.gen.ts` under each declared root) into the `.oxlintrc.json` and formatter ignores (cli/init/steps.ts +30 net) and doctor reads the vite config's `generatedRouteTree` (cli/router-wiring.ts +7). Consumer: a built create-vite `app`, whose doctor check 11 failed on TanStack's own `/* eslint-disable */`.
  // 12281 -> 12418 (v3-wiring-2-wiring): `init` keeps a declared peer version that meets the profile's range instead of pinning it down, deletes create-vite's stock `App.tsx` and `App.css` once the entry is replaced (cli/init/steps.ts +21, cli/init/router-seeds.ts +44), and doctor check 3 holds every declared peer to its range and names the spec to add, both through one range matcher (cli/peers.ts +67, cli/doctor/install.ts +5). Consumer: a create-vite `app` whose README step installs a newer router plugin before `init`.
  // 12418 -> 12517 (v3-lint-2-waiver-ceiling): `lint --raise <field> --consumer` lifts the waivers and escapes ceilings through a raises row (cli/budget/index.ts `raiseCeiling` and `raiseCommand`, cli/lint/index.ts, +99); every breach message names the command for its field. Consumer: an app that follows a rule's last `Next:` rung to a reasoned waiver and has no command to answer the gate.
  // 12517 -> 12641 (v3-wiring-3-route-tree): `init --profile app` writes the first `src/routeTree.gen.ts` through the router plugin's own generator and swaps create-vite's `tsc -b && vite build` to `vite build && tsc -b` (cli/route-tree.ts +59, cli/init/steps.ts +31, cli/init/index.ts +15); doctor check 12 fails a script that runs `tsc` before the tree exists (cli/doctor/app.ts +23). Consumer: a create-vite `app` whose own build was red right after `init` and after every new route.
  // 12641 -> 12869 (bench-blocks): `basalt-ui add` installs a shipped block with its merge base and ledger row (cli/add/: catalog, flag parse, plan, help, +240) and `sync` merges an added block file by file (cli/sync/blocks.ts +150); the primitive readers skip block rows (ledger, vite ejects, doctor, +30); the shared three-way helpers are exported, not moved; eject's manifest location and root picking move to cli/install-root.ts, shared with add. Consumer: an app copying a reference page, which had only recipes no compiler checks.
  // 12869 -> 12905 (bench-theme-attributes, Issue 3105): `tokens:css --accents <names>` emits the accent sheet, one :root[data-accent] block per named accent (cli/tokens-css.ts +33, cli/help.ts +3). Consumer: an app that offers its readers an accent picker.
  // 12947 -> 12970 (trial 2 kit defects): shot detect reads the frames the rest shot draws in their empty phase (measure.ts +9, detect.ts +13, types.ts +1).
  // 12905 -> 12947 (shot-overlap): `shot`'s measurer clips each text box by its clipping ancestors and its own ellipsis before the overlap test (measure.ts, +42).
  // 12970 -> 13272 (ga-agent-layer, Issue 3167): `init --profile app` installs lucide-react for the icon provider its root templates mount (init/steps.ts +13); `shot detect --facts <dir>` counts the words, phrases and constants a page says in several places (shot/facts.ts +208, shot/detect.ts +79, help.ts +2). Consumer: a basalt-design page whose fact count was a shell one-liner.
  // 13272 -> 13285 (init-sibling-oxfmt): a sibling app's new `.oxfmtrc.json` copies the repo root's formatter settings, so oxfmt does not read a file holding only ignorePatterns (cli/init/steps.ts +13).
  // 13285 -> 13308 (init-layout-seeds, Issue 3171): `init` seeds no `_app` layout or nav beside a root route the app keeps or a page that already serves `/`, and names the skip as a to-do (cli/init/router-seeds.ts +23). Consumer: the playground, moved onto init by Issue 3164, which kept its own `__root.tsx` and could not build.
  // 13308 -> 13311 (Issue 3162): `shot` names a DataTable's `table-root` the `data-table` anchor its help promises (capture.ts +2, types.ts +1).
  // 13311 -> 13338 (Issue 3164): `init --profile app` installs the two peers `basalt-ui/shell` imports (cli/peers.ts +2), and the peer fix line of the `basalt()` gate and doctor check 3 adds a pin exactly and a declared range as the range (cli/peers.ts `peerAddLine` +19, cli/package-manager.ts `exact` +6). Consumer: a create-vite `app` whose build failed in the gate after `init`, on a line that put `--exact` beside a caret.
  // 13400 -> 13717 (ga-site-path, Issue 3230): `init --profile site` wires astro.config and writes the layout (init/site.ts, init/steps.ts); sync places the agent set per profile and drops the site-off lint tags (sync/render.ts); doctor checks basaltAstro() after react() and reads the Astro part table (doctor/app.ts, doctor/install.ts); the class rules reach .astro and .mdx templates (lint/template-classes.ts, lint/engine.ts). Consumer: the tarball site consumer, which used to hand-write astro.config and the layout after init.
  {
    id: 'cli-lines',
    order: 110,
    label: 'CLI non-test lines (src/cli/**)',
    // 13338 -> 13400 (Issue 3206): `init` places the viewport meta in an app's index.html and seeds the phone shot viewports (cli/init/steps.ts, cli/init/index.ts).
    // 13717 -> 13830 (Issue 3613): `lint --stats` counts own cells through oxlint's AST (cli/lint/cells.ts) against a `cells` ceiling the budget holds and `lint --raise cells` lifts.
    // 13830 -> 13853 (rc-migrate-since, Issue 3750): every migration row carries `since` and `--from` selects by it (cli/migrate/rows.ts +17, index.ts +5, +1 on master beside it; the chain fold and the merged-file reader go). Consumer: every 3.x app that takes a breaking minor.
    // 13853 -> 13874 (Issue 3758): `init --profile app` installs TypeScript 7 where none is declared.
    // 13874 -> 14036 (Issue 3753): one AST counter for every named seam (cli/lint/seams.ts) and the committed waiver and seam record (cli/lint/record.ts); the escapes and cells ceilings and their raise verbs are gone (cli/budget, cli/lint).
    // 14036 -> 14627 (rc-upgrade-door, Issue 3756): the 2.x upgrade path. init reads the 2.x manifest and retires what 2.x placed (cli/init/upgrade.ts, cli/legacy-2x.ts, the 17-path digest catalog cli/legacy-2x-files.ts, the guard-hook splice in cli/lint/settings.ts) and doctor check 13 names what is left (cli/doctor/legacy.ts). Consumer: the first 2.x app to port.
    // 14627 -> 14782 (Issue 3818): a row's `from` is a closed grammar the matcher and the release check share (cli/migrate/rows.ts), and the census reads declared peers, preset references and CLI calls beside every package's imports (cli/migrate/census.ts, index.ts). Consumer: every app running `migrate --from`, which never selected a list, sentence or peer row.
    // 14782 -> 14796 (Issue 3840): a bare template waiver is a finding (cli/lint/template-classes.ts, +23 lines: the waiver-needs-reason check over templateWaivers).
    // 14796 -> 15453 (rc-agents, Issue 3869): the agent layer for Claude Code, Codex, OpenCode and Pi from one source (cli/harness.ts, the per-harness forms cli/sync/formats.ts, the placement and block text in cli/sync/render.ts), the Codex hook file and fail-open command (cli/lint/settings.ts), apply_patch events in `lint --hook` (cli/lint/hook.ts), `remove` and `hook: false` (cli/sync/index.ts, engine.ts), doctor per harness (cli/doctor/hook.ts). Consumer: an app worked on by Codex, OpenCode or Pi.
    // 15453 -> 15482 (Issue 3745): 15482 measured.
    // 15482 -> 15643 (Issue 3894): the edit hook in the harnesses whose hooks are functions, OpenCode and Pi: the placed plugin files (cli/harness.ts, cli/sync/render.ts, the pre-edit denial in cli/lint/hook.ts, the formatter fence in cli/init/steps.ts) and doctor check 8 driving each through a stand-in host (cli/doctor/hook.ts). Consumer: an app worked on by OpenCode or Pi.
    // 15643 -> 15654 (Issue 3826): the escapes record counts a Tree row's own icon, badge and trailing functions (cli/lint/seams.ts).
    // 15654 -> 15702 (rc-contract, Issue 3883): the gate has a name. `init` writes the `check` script from the root's or the app's package.json (cli/init/steps.ts, index.ts) and doctor check 5 reads it (cli/doctor/wiring.ts).
    // 15702 -> 15801 (rc-engines, Issue 3890): doctor check 3 reads which engines the app still imports, advises removing the other lines and holds the imported ones to the shipped range (cli/doctor/install.ts); `eject` names the engine the ejected file imports and the app does not declare (cli/eject/index.ts). Consumer: every app upgrading to the engine dependencies.
    // 15801 -> 16058 (reach-guidance): `docs <name>` and `parts --json` print the shipped part docs, so an agent reads one brief without a grep (cli/docs/, +237), the seam counter counts a hand-built card frame (lint/seams.ts +6), help for both. Consumer: the AGENTS block, which names both verbs.
    // 16058 -> 16064 (reach-reference-pages, Issue 3999): `shot detect --facts` reaches the dispatcher and takes one route file, since a file-routed page is one file among its siblings (cli/help.ts +1, cli/shot/detect.ts +5). Consumer: a page built in a file-routed app, which the skills tell to run the fact count.
    // 16064 -> 16416 (Issue 3946): 16416 measured; doctor check 14 (cli/doctor/translations.ts, which reads the provider tag through the tokenizer), the manifest's locales and catalogs keys (cli/manifest.ts), init --locales, and the preset and edit hook reading them.
    // 16416 -> 16475 (Issue 4057): `shot detect --facts` skips the read-aloud and empty-state strings of a page (cli/shot/facts.ts +59), so a rich page's count lists only what a viewer reads at rest.
    // 16481 -> 16615 (Issue 4084): the preset's rule settings written into the app's own oxlint configs, since oxlint drops them through `extends` (cli/lint-settings.ts), from init and sync, read by doctor check 4.
    // 16650 -> 16690 (Issue 4240): the oxlint preset `sync` writes extends the basalt-config base by the path the install resolves, flat, isolated, hoisted or linked (cli/presets.ts +39; the install root reaches it through sync, init and eject).
    // 16690 -> 16710 (Issue 4250): shot serves a static site its own index pages and skips hidden text and an image's glyphs; eject drops its experimental label.
    // 16710 -> 16722 (rc-trial-verdict, Issue 4303): init keeps the formatter off the token sheets and git off .basalt/last-shot.json for a site too (cli/init/steps.ts +11), doctor counts an .astro page as a lint file (+1). Consumer: every new app and site from trial 3.
    // 16722 -> 16741 (rc-t3-edit-hook, Issue 4308): `post-edit` holds the findings an unfinished multi-edit change produces to `stop`, which lints the final state; a harness with no stop event holds none (cli/lint/hook.ts +19). Consumer: every app whose agent edits in several steps, as trial 3's did.
    // 16741 -> 17057 (Issue 4306, rc-t3-locale-setup): `init --locales` wires the catalogue (cli/init/locales.ts, the step in router-seeds.ts, the peers, ignores, Vite plugin and gate in steps.ts), doctor check 14 reads the extract before the strict compile, and a compiled catalogue counts as generated (lint/weakened.ts is outside cli). Consumer: every bilingual app from trial 3.
    // 17057 -> 17325 (rc-t3-init-app, Issue 4309): init leaves a clean create-vite app: its demo assets and favicon removed by byte hash (cli/init/stock.ts), the pages lane seeded and what init wrote formatted (cli/init/app-files.ts), the formatter configured, one lint pass, and the route tree generator loaded as ESM. Consumer: every new app from trial 3.
    // 17325 -> 17483 (rc-t3-shot, Issue 4316): shot navigates to load, waits for its anchors and, for the empty state, for its frames to leave loading, names a page error under a forced state, anchors a site's article, sections and blocks and writes the content rubric (cli/shot/), places the site reviewer and names it in doctor (cli/sync/render.ts, board-freshness.ts, doctor/index.ts, manifest.ts isSiteManifest). Consumer: trial 3's /live and the site trial's pages.
    // 17483 -> 17613 (Issue 4310): init sets a site up as a site (the stock index page onto the layout, a type-checking gate, astro check, MDX and typescript 6 installed, the `site` to do), doctor names a missing `site`, the session note and the next line name no reviewer or app skill on a site, and `parts` lists a re-exported part under the subpath a site imports. Consumer: every new site.
    // 17613 -> 17629 (Issue 4409): `init` and `sync` name a consumer's own file at a shipped rule path as a shadow, and doctor check 4 says how to fix it (cli/sync/engine.ts, cli/sync/index.ts, cli/doctor/wiring.ts).
    // 17629 -> 17642 (Issue 4408): the token sheet header records no --out path and shows --extra as <file> (cli/tokens-css.ts recordedFlags), so a check from another directory agrees.
    // 17642 -> 17668 (Issue 4438): `init` refuses a package below the git root that no workspace lists, from the package or a folder in it, before it writes, and sends a folder in a declared sibling to the sibling (cli/init/steps.ts +21, index.ts +3, help.ts +2). Consumer: an app in a folder of a repo with no workspaces.
    // 17668 -> 17719 (Issue 4410): init writes no second oxfmt config beside oxfmt.config.ts or .oxfmtrc.jsonc (a sibling's repo root included) and prints the ignore lines, and adds no lint or format script where a Makefile (a sibling's is the repo root's) or a check script is the gate (cli/init/steps.ts). Consumer: free-planning-poker and software-factory, whose installs deleted the second file by hand.
    // 17719 -> 17765 (Issue 4405): the oxlint preset is scoped to the declared roots and reaches basalt-config through the app's own link in an isolated workspace (cli/presets.ts), the template class scan reads a file's own override blocks (cli/lint/engine.ts), and `lint` exits 1 when the config in use does not load the preset (cli/lint/index.ts, engine.ts; the check itself is lint/weakened.ts, outside cli). Consumer: every monorepo with a server or a CLI beside the app (free-planning-poker, software-factory).
    // 17765 -> 17844 (Issue 4406): `init` installs the peers into the workspace package that holds the declared root, pins a ranged peer to its resolved version where the repo saves exact, names the package in the printed install and prints it for a workspace whose app is unknown (cli/init/steps.ts, cli/package-manager.ts; master's ceiling of 17765 sat 6 lines above its measured 17759).
    // 17844 -> 17967 (Issue 4404): an app in a monorepo keeps its AGENTS block and DESIGN.md beside it: the manifest keys `agents`, `design` and `report` (cli/manifest.ts), read by sync, doctor and the block (cli/sync/engine.ts, render.ts, cli/doctor/wiring.ts, guards.ts) and set by `init --agents` and `--design` (cli/init/). Consumer: apps/console of the software factory and the free-planning-poker apps.
    // 17967 -> 18049 (Issue 4407): `init` writes no catalogue scaffold or router seed where the manifest's `catalogs` points elsewhere, takes `--catalogs`, reads a simplified Chinese tag as zh-hans and never strips a loaded Lingui plugin (cli/init/). Consumer: free-planning-poker, whose catalogue lives in packages/i18n.
    // 18049 -> 18090 (Issue 4416): the manifest's partialLocales key (cli/manifest.ts, kept consistent by init --locales in cli/init/steps.ts) that doctor check 14 reads, so a registered language may fall back. Consumer: free-planning-poker, five languages with two translated.
    // 18090 -> 18112 (Issue 4418): init refuses a --root that holds a Vite config or index.html (cli/init/index.ts), and doctor check 12 names the directories it searched for one (cli/doctor/app.ts).
    // 18112 -> 18331 (Issue 4417): the adoption baseline, per-file per-rule counts that lint and the edit hooks hold and only lower (cli/lint/baseline.ts, index.ts, hook.ts), and bespoke directories reaching the stylelint preset (cli/presets.ts). Consumer: free-planning-poker, whose room and arena screens needed 84 line waivers to adopt.
    // 18331 -> 18358 (Issue 4414): `tokens:css --pick <token,…>` cuts the sheet to the named tokens and what they reference (cli/tokens-css.ts, help.ts). Consumer: a standalone HTML template that inlines its tokens, the software-factory Console's.
    // 18358 -> 18468 (Issue 4412): `migrate` matches a `file:` row against the app's own sources and their importers (cli/migrate/), and doctor and `eject --adopt` read which frozen slots a copy lacks and whether adopt would take it, so doctor says delete and import where adopt cannot pass (cli/eject/dropped-slots.ts). Consumer: console, whose nine shadcn copies under components/ui had no row.
    // 18468 -> 18486 (Issue 4482): doctor check 3 names the package each peer fix line runs in, with init's resolution moved to cli/resolver.ts (peerHome, unplacedPeers; cli/doctor/install.ts).
    // 18486 -> 18507 (Issue 4491): the workspace walk reads the packages of pnpm-workspace.yaml beside the workspaces field (cli/index.ts), and doctor treats the parser it reads them with as a stateless helper (cli/doctor/install.ts). Consumer: a pnpm workspace app, which init placed at the root.
    // 18507 -> 18556 (Issue 4457): the manifest key wordModules and its bound to `.ts` globs under a site root (cli/manifest.ts), handed to the preset (cli/presets.ts). Consumer: free-planning-poker, whose site root keeps its words in a module per language.
    // 18556 -> 18762 (Issue 4413): a mixed install: a profile floor per root (cli/budget, cli/init/steps.ts), app wiring and peers read per root (cli/doctor), the workspace refused before the first write (cli/init/index.ts, cli/resolver.ts), no major lowered (cli/peers.ts) and init's own help (cli/index.ts).
    // 18762 -> 18999 (Issue 4411): the lost-class scan of `migrate`.
    ceiling: 19027, // 18999 -> 19027 (Issue 4540): `init` in a workspace names the root devDependencies its root lint config loads (basalt-ui and the lint tools, cli/init/steps.ts rootLintTodo), so `doctor` checks 8 and 11 pass after the add line.
    measure: () =>
      totalLines(
        walkFiles(join(PKG_ROOT, 'src/cli'), /\.tsx?$/).filter((p) => !/\.test\.tsx?$/.test(p)),
      ),
  },
]

export const raises: Raises = {
  'cli-lines': [
    {
      from: 18999,
      to: 19027,
      consumer:
        '`init` in a Bun workspace with an app root and a tokens root: the app lint config loads the lint tools from the workspace root, which declares none, so `doctor` checks 8 and 11 failed until the root add line ran by hand; init now names that line (Issue 4540)',
      repo: 'free-planning-poker',
    },
    {
      from: 18762,
      to: 18999,
      consumer:
        '`migrate` counts the class names that no longer emit (cli/migrate/lost-classes.ts): the software-factory console lost its sm:, lg:, 2xl:, radius and shadow classes with a green build (Issue 4411)',
      repo: 'software-factory',
    },
    {
      from: 18556,
      to: 18762,
      consumer:
        'a workspace with an app root and a tokens root in one manifest: both inits and doctor pass with no hand edit (Issue 4413)',
      repo: 'free-planning-poker',
    },
    {
      from: 18507,
      to: 18556,
      consumer:
        'free-planning-poker: its site root keeps its words in a module per language beside a translated room app, which the literal-text guards refused with no way out (Issue 4457)',
      repo: 'free-planning-poker',
    },
    {
      from: 18468,
      to: 18486,
      consumer:
        'doctor in a Bun workspace names the app package in a peer fix line, so following it from the root does not declare the peer where the app cannot see it (Issue 4482)',
      repo: 'free-planning-poker',
    },
    {
      from: 18358,
      to: 18468,
      consumer:
        'software-factory: its console holds nine shadcn copies under components/ui that had no migrate row, and doctor offered an adopt that could not pass (Issue 4412)',
      repo: 'software-factory',
    },
    {
      from: 18331,
      to: 18358,
      consumer:
        'software-factory: the Console artifact template inlines its tokens with tokens:css --pick in place of a copy script (Issue 4414)',
      repo: 'software-factory',
    },
    {
      from: 18112,
      to: 18331,
      consumer:
        'free-planning-poker: screens written before basalt are adopted with lint --baseline instead of a line waiver per element, and bespoke stylesheets paint with status and brand tokens (Issue 4417)',
      repo: 'free-planning-poker',
    },
    {
      from: 18090,
      to: 18112,
      consumer:
        'free-planning-poker, whose install took an app directory as its root and got doctor findings about the wrong directory (Issue 4418)',
      repo: 'free-planning-poker',
    },
    {
      from: 18049,
      to: 18090,
      consumer:
        'free-planning-poker: registers es, fr and zh whose empty catalogues fall back to English, and doctor check 14 passes them as partialLocales (Issue 4416)',
      repo: 'free-planning-poker',
    },
    {
      from: 17967,
      to: 18049,
      consumer:
        'an app that keeps its catalogue in a workspace package: init stops writing a second scaffold beside it on every run (Issue 4407)',
      repo: 'free-planning-poker',
    },
    {
      from: 17844,
      to: 17967,
      consumer:
        'a monorepo app whose AGENTS block and DESIGN.md live beside it, and whose block no longer fills the repo root file (Issue 4404)',
      repo: 'software-factory',
    },
    {
      from: 17765,
      to: 17844,
      consumer:
        'a Bun workspace with the isolated linker and exact saves: init puts the peers in the app package, exact, and leaves the workspace root with tooling only (Issue 4406)',
      repo: 'free-planning-poker',
    },
    {
      from: 17719,
      to: 17765,
      consumer:
        'a monorepo with server, CLI and test code beside the app: the preset covers the declared roots only, and lint exits 1 when the preset is not loaded (Issue 4405)',
      repo: 'free-planning-poker',
    },
    {
      from: 17668,
      to: 17719,
      consumer:
        'free-planning-poker and software-factory: init leaves an existing oxfmt.config.ts as the one formatter config and adds no root scripts beside a Makefile gate (Issue 4410)',
      repo: 'free-planning-poker',
    },
    {
      from: 17642,
      to: 17668,
      consumer:
        'an app in a folder of a repo with no workspaces: init stops before writing instead of installing at the git root (Issue 4438)',
      repo: 'home',
    },
    {
      from: 17629,
      to: 17642,
      consumer:
        'software-factory: its token sheet check runs from apps/console and the header no longer names the --out or --extra path, so the check agrees from any directory (Issue 4408)',
      repo: 'software-factory',
    },
    {
      from: 17613,
      to: 17629,
      consumer:
        'a repo whose own rule shadows a shipped one: init and sync name the file, and doctor check 4 says to rename it, then sync --force (Issue 4409)',
      repo: 'free-planning-poker',
    },
    {
      from: 17483,
      to: 17613,
      consumer:
        'the site trial: a site is set up as a site, with its own page, gate, installs and closing lines (Issue 4310)',
      repo: 'basalt-trial-site-1',
    },
    {
      from: 17325,
      to: 17483,
      consumer:
        "trial 3's /live shoots with its feed open, a forced state names the page error, and the site trial's pages shoot with no data-shot under a content rubric and a site reviewer (Issue 4316)",
      repo: 'basalt-trial-cbbi-3',
    },
    {
      from: 17057,
      to: 17325,
      consumer:
        'trial 3: init removes the create-vite demo assets, seeds the pages lane and the formatter, lints once and loads the route generator as ESM (Issue 4309)',
      repo: 'basalt-trial-cbbi-3',
    },
    {
      from: 16722,
      to: 16741,
      consumer:
        'an agent that edits a file in several steps: an unused import, a binding it has not read yet and a JSX name whose import is still to come no longer block at post-edit, while the stop hook still holds a real one (Issue 4308)',
      repo: 'basalt-trial-cbbi-3',
    },
    {
      from: 16741,
      to: 17057,
      consumer:
        'trial 3: a bilingual app scaffold that passes its own lint, check and doctor, with the catalogue wired by init --locales (Issue 4306)',
      repo: 'basalt-trial-cbbi-3',
    },
    {
      from: 16710,
      to: 16722,
      consumer:
        'trial 3 and the site trial: init keeps the formatter off the token sheets and git off the shot pointer, doctor counts an .astro page as a lint file (Issue 4303)',
      repo: 'basalt-trial-cbbi-3',
    },
    {
      from: 16690,
      to: 16710,
      consumer:
        "shot serves a static site its own index pages, skips text no reader sees and an image's glyphs, and tags main only when nothing else qualifies; eject drops its experimental label (Issue 4250)",
      repo: 'basalt-ui',
    },
    {
      from: 16650,
      to: 16690,
      consumer:
        'an app on the normal path: the .oxlintrc.basalt.json that init and sync write extends the basalt-config base like the shipped presets, so eqeqeq, no-eval, no-unused-vars, no-var and import/no-duplicates apply (plan row lint-base-config, Issue 4240)',
      repo: 'basalt-ui',
    },
    {
      from: 16615,
      to: 16650,
      consumer:
        'an app that runs shot detect on pages of shipped frames: a figure numeral reads on its own ladder, a spark plot counts as chart text, a control is not stepped against its inset (plan row reach-fix-frame-checks, Issue 4104)',
      repo: 'basalt-ui',
    },
    {
      from: 16475,
      to: 16481,
      consumer:
        'an app that retunes the font stacks with fonts:css and serves a Chinese page: each Han face list stays under its :lang() selector (plan row reach-i18n-packs, Issue 3945)',
      repo: 'basalt-ui',
    },
    {
      from: 16416,
      to: 16475,
      consumer:
        'a page with chart sentences, empty-state causes and info text that runs the fact count the basalt-design skill names: `shot detect --facts` no longer reports a word only those strings repeat (reach-fix-guidance)',
      repo: 'basalt-ui',
    },
    {
      from: 16064,
      to: 16416,
      consumer:
        'an app that ships more than one language (plan row reach-i18n-guards, Issue 3946): init --locales declares it, the manifest holds it, and doctor check 14 fails a missing message, a gate without the strict compile and a provider with a literal locale',
      repo: 'basalt-ui',
    },
    {
      from: 16058,
      to: 16064,
      consumer:
        'a page in a file-routed app that runs the fact count the basalt-design skill names: `shot detect --facts <route file>` (reach-reference-pages)',
      repo: 'basalt-ui',
    },
    {
      from: 15801,
      to: 16058,
      consumer:
        "an agent in an installed app that needs one part's brief: `docs <name>` and `parts --json`, named by the AGENTS block (reach-guidance)",
      repo: 'basalt-ui',
    },
    {
      from: 15702,
      to: 15801,
      consumer:
        'an app that installs basalt-ui and its framework only: `doctor` says which engine lines can go and holds an imported engine to the shipped range, and `eject` names the engine an app must declare (Issue 3890)',
      repo: 'basalt-ui',
    },
    {
      from: 15654,
      to: 15702,
      consumer:
        'a stock app made by `init`: it gets the `check` script the shipped rules and skills run, and doctor names its absence (Issue 3883)',
      repo: 'basalt-ui',
    },
    {
      from: 15643,
      to: 15654,
      consumer:
        'the escapes record counts each own icon, badge and trailing function of a `Tree` row (plan row reach-tree, Issue 3826; rc-escapes): review reads every seam an app takes',
      repo: 'basalt-ui',
    },
    {
      from: 15482,
      to: 15643,
      consumer:
        'an app worked on by OpenCode or Pi: its agent gets the lint finding and the managed-file denial as it writes, where the AGENTS block only asked it to run `lint --changed` (Issue 3894)',
      repo: 'basalt-ui',
    },
    {
      from: 15453,
      to: 15482,
      consumer:
        'Issue 3745 (reach-controls): the seam counter records `defineControlKind` declarations and each control a `createAppForm({ controls })` registers in `.basalt/record.txt`',
      repo: 'basalt-ui',
    },
    {
      from: 14782,
      to: 14796,
      consumer:
        '`lint` on an app or site template: a bare waiver in an .astro, .mdx or .html file is a waiver-needs-reason finding, as it already is in a .tsx file (Issue 3840)',
      repo: 'basalt-ui',
    },
    {
      from: 13338,
      to: 13400,
      consumer:
        'a fresh `init` app has the viewport meta with viewport-fit=cover and both shot viewports (Issue 3206): the phone contract the basalt-design phone reference states',
      repo: 'basalt-ui',
    },
    {
      from: 8879,
      to: 8923,
      consumer: '`migrate --from` on a direct 1.x jump',
      repo: 'shutterflow',
    },
    {
      from: 8923,
      to: 9691,
      consumer: '`migrate --from` on a direct 1.x jump',
      repo: 'shutterflow',
    },
    {
      from: 9691,
      to: 9836,
      consumer: '`sync --check` render-and-compare on a G0 `bridge` install',
      repo: 'rollhook',
    },
    {
      from: 9836,
      to: 11138,
      consumer: '`eject --adopt` of the base-nova files on a G1 `parts` install',
      repo: 'console',
    },
    {
      from: 11138,
      to: 11309,
      consumer: '`init` seeding and `lint` counting `.basalt/budget.json` on a G0 `bridge` install',
      repo: 'rollhook',
    },
    {
      from: 11309,
      to: 11637,
      consumer: '`tokens:css --extra` for app-owned vars and `--format json` for manifest hex',
      repo: 'rb',
    },
    {
      from: 11637,
      to: 11886,
      consumer: '`init` and `sync` in a declared `basalt.sibling` app beside the root install',
      repo: 'shutterflow',
    },
    {
      from: 11886,
      to: 11933,
      consumer: '`sync` and `eject` writing the ejected-primitive and bridge-root lint zones',
      repo: 'console',
    },
    {
      from: 11933,
      to: 12047,
      consumer: '`init --profile app` writing the router scaffold on a fresh Vite app',
      repo: 'shutterflow',
    },
    {
      from: 12047,
      to: 12245,
      consumer: '`init --profile app` and `doctor` on a fresh create-vite app, with no hand edit',
      repo: 'shutterflow',
    },
    {
      from: 12245,
      to: 12281,
      consumer:
        '`init --profile app` and `doctor` on a built create-vite app with a generated route tree',
      repo: 'shutterflow',
    },
    {
      from: 12281,
      to: 12418,
      consumer:
        '`init --profile app` on a create-vite app that already installed a newer router plugin, and `doctor` on its peers',
      repo: 'shutterflow',
    },
    {
      from: 12418,
      to: 12517,
      consumer:
        '`lint --raise waivers` on an app whose first reasoned waiver breaches the seeded ceiling 0',
      repo: 'shutterflow',
    },
    {
      from: 12517,
      to: 12641,
      consumer:
        '`bun run build` right after `init --profile app` and after a new route file on a create-vite app',
      repo: 'shutterflow',
    },
    {
      from: 12641,
      to: 12869,
      consumer:
        '`basalt-ui add <block>` copying a reference page into an app, and `sync` merging the block upstream into its edited copy',
      repo: 'basalt-ui',
    },
    {
      from: 12869,
      to: 12905,
      consumer:
        '`tokens:css --accents`: an app ships the accents its readers can pick (AppearanceSwitcher), as a tokens output of its manifest',
      repo: 'basalt-ui',
    },
    {
      from: 12947,
      to: 12970,
      consumer:
        'a trial page whose stat cell drew its empty text over loaded data and scored 100 in shot detect: the rest shot now names every frame in its empty phase (craft-7/empty-at-rest)',
      repo: 'basalt-ui',
    },
    {
      from: 12905,
      to: 12947,
      consumer:
        '`basalt-ui shot` rounds on the schedule page (Issue 3103): text a scroller clips or an ellipsis cuts is measured as the box the reader sees, not its full run',
      repo: 'basalt-ui',
    },
    {
      from: 12970,
      to: 13272,
      consumer:
        '`init --profile app` mounts the lucide icon defaults and installs lucide-react; `shot detect --facts <dir>` replaces the shell fact count the basalt-design skill carried',
      repo: 'basalt-ui',
    },
    {
      from: 13272,
      to: 13285,
      consumer:
        '`init` in a sibling app (apps/playground, Issue 3164) writing its own .oxfmtrc.json',
      repo: 'basalt-ui',
    },
    {
      from: 13285,
      to: 13308,
      consumer:
        'the playground, moved onto init by Issue 3164, kept its own __root.tsx and could not build (Issue 3171)',
      repo: 'basalt-ui',
    },
    {
      from: 13308,
      to: 13311,
      consumer:
        '`basalt-ui shot` rounds on any page with a DataTable (Issue 3162): the table is an anchor, as the help says',
      repo: 'basalt-ui',
    },
    {
      from: 13311,
      to: 13338,
      consumer:
        '`init --profile app` installs the two peers `basalt-ui/shell` imports (trial 2, entry 5), and the peer fix line (`basalt()` gate, doctor check 3) saves a declared range as the range, never `--exact` beside a caret (Issue 3164)',
      repo: 'basalt-ui',
    },
    {
      from: 13400,
      to: 13717,
      consumer:
        '`init --profile site` leaves a building Astro site with its own agent set and no hand edit; doctor checks basaltAstro() is wired; the class rules reach `.astro` pages (Issue 3230)',
      repo: 'basalt-ui',
    },
    {
      from: 13717,
      to: 13830,
      consumer:
        'every own cell of an app is counted: `lint --stats` and doctor read `c.cell` on any `col<T>()` binding through the AST, and the `cells` ceiling of .basalt/budget.json holds it (Issue 3613)',
      repo: 'basalt-ui',
    },
    {
      from: 13830,
      to: 13853,
      consumer:
        '`basalt-ui migrate --from 3.0.0` on an app taking a breaking 3.x minor, which selected no row before every row carried `since`',
      repo: 'basalt-ui',
    },
    {
      from: 13853,
      to: 13874,
      consumer:
        'a new app from `init --profile app` that declares no TypeScript gets TypeScript 7, and a declared one, at the app or at a sibling install root, is never moved (Issue 3758)',
      repo: 'basalt-ui',
    },
    {
      from: 13874,
      to: 14036,
      consumer:
        'the owner reads every seam and waiver of an app in one committed file, .basalt/record.txt, which `lint --stats` writes and `sync --check` and doctor hold fresh (Issue 3753)',
      repo: 'basalt-ui',
    },
    {
      from: 14036,
      to: 14627,
      consumer:
        '`init` on a 2.x install, which refused the 2.x manifest: the rehearsal on a copy of the first app to port ends in a passing doctor (docs/v3/verdicts/upgrade-rehearsal.md)',
      repo: 'rb',
    },
    {
      from: 14627,
      to: 14782,
      consumer:
        '`basalt-ui migrate --from <version>` on any app: a list, sentence or peer row selected nothing, so its break never reached the app (Issue 3818)',
      repo: 'basalt-ui',
    },
    {
      from: 14796,
      to: 15453,
      consumer:
        'an app worked on by Codex, OpenCode or Pi gets the rules, skills, reviewer and hook from one source, and `remove` takes them out (scripts/pack-agents.sh)',
      repo: 'basalt-ui',
    },
    {
      from: 16481,
      to: 16615,
      consumer:
        'an app that extends the preset runs its rules with `shadcn.themeImports` and the jsx-a11y component map, which oxlint drops through `extends` (Issue 4084)',
      repo: 'basalt-server',
    },
    {
      from: 18486,
      to: 18507,
      consumer:
        '`basalt-ui init` in a pnpm workspace: the app pnpm-workspace.yaml lists is found, and its peers and TypeScript install in the app, not at the root (Issue 4491)',
      repo: 'basalt-ui',
    },
  ],
}
