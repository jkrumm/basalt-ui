# Basalt UI 3.0: the contract

What 3.0.0 freezes, as of 2026-11-30. After 3.0.0 a change to anything this file states breaks a consumer and needs a
migration row; an addition does not. The owner, 2026-11-29: such breaks still ship in 3.x, as `feat:` with a row in
`packages/basalt-ui/migrations/`, and no further major is planned while the only consumers are his own apps.
Everything else in the repo can move without a row. `docs/v3/ARCHITECTURE.md` and
`docs/v3/DIRECTION.md` are the history of how this was decided and bind nothing: where they differ from this file,
this file wins and the history is wrong.

Two kinds of section hold it to the tree. A **generated** section sits between `<!-- generated:<name> -->` markers;
`bun packages/basalt-ui/scripts/gen-contract.ts` rewrites it and `scripts/gen-contract.test.ts` fails on any
difference. A **checked** section is prose a person writes; the same test parses the lines marked below and fails when
the tree disagrees. The file stays under 25 KB, and no script or source reads `ARCHITECTURE.md`.

## 1. Layers

Imports point down only; a violation is an error, never a waiver. Gates hold parts of it: `scripts/gen-contract.test.ts` the composite edges, `scripts/check-dist-layering.mjs` the `charts` and `tokens` graphs and the packages one entry owns, `src/base-ui-reach.test.ts` Base UI, and a `layering.test.ts` the folders `router/nav` and `shell/core`. No gate reads the whole table, so check a new upward import in review.

| L   | Layer      | Where                                                         | May import                                                                |
| --- | ---------- | ------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 0   | tokens     | `src/tokens`, `src/css`                                       | nothing at runtime                                                        |
| 1   | core       | `src/core`, `basalt-ui`                                       | react                                                                     |
| 2   | logic      | `src/router`, `src/data`                                      | L0, L1, its own peer                                                      |
| 3   | primitives | `src/ui`, `basalt-ui/ui/*`                                    | `../core/<path>`, `../tokens`, `./<sibling>`, `@base-ui/react`, cva; one engine each: `calendar` and `date-picker` react-day-picker, `resizable` react-resizable-panels, `virtual-list` `@tanstack/react-virtual`, `tree` `@headless-tree/core`, `sortable-list` `@atlaskit/pragmatic-drag-and-drop` |
| 4   | composites | the directories on the next line                              | L0 to L3, the declared edges, primitives as `../ui/<name>`, which the build rewrites to `basalt-ui/ui/<name>`    |
| 5   | tooling    | `src/vite`, `src/lint`, `src/testing`, `src/cli`, `src/astro` | L0 and build-time dependencies; `testing` also `src/core` and `ui/slots`; `cli` also `ui/slots`, `static/diagram-model` and `data/shot-state`; `astro` also `src/core`, `src/static`, `src/search` and, in its MDX islands, `charts` and `table`                                            |

Composites: page, shell, cards, controls, table, charts, content, diff, ai
Declared L4 edges: shell -> page, router; table -> controls, cards, page; ai -> content

A subpath is one `src/` top-level directory, one peer class and one Tailwind `@source` unit. A composite importing
another composite that is not on the line above fails `gen-contract.test.ts`, which scans the imports of every
composite directory. **Declared L1 exception:** `src/core/list` (the option model behind `Select`, `Combobox` and the command palette) imports
`ui/base-combobox`, `ui/base-autocomplete`, cva and `ui/avatar`, because an ejected `select` or `combobox` seed may import only `../core/<path>`,
`../tokens` and `./<sibling>`. **Declared L1 exception:** `src/core/action-menu-items.tsx` (the menu rows of the one `Action` shape) imports `ui/menu`, so `@base-ui/react`, because the table's, the cards' and the page's menus share it and no composite imports another sideways. **Declared L1 exception:** `src/core/rich-tooltip-popup.tsx` (the popup of `RichTooltip`) imports `ui/base-tooltip` and `ui/tooltip`: a bundler loads it on intent only as a module of its own, and a `tooltip` seed reaches it through `../core/`. No `src/core` module imports `@base-ui/react` itself (`src/core/base-ui-seam.test.ts`): it takes an internal `src/ui/base-<primitive>.ts` seam or a `src/ui` part, as `action-run`, `chord-keys`, `date-stepper`, `frame-figure`, `frame-head`, `frame-regions`, `frame-tiles`, `menu-entries`, `object-menu-popup` and `quick-rows` do. Other packages beyond react: clsx (`cn`), eventsource-parser (`channel-transport`), react-dom (`spark/spark-tip`). `charts` and `tokens` import no UI library; `src/charts/host.tsx` is the only importer of
`@tanstack/charts/react`. Ports (`src/core/ports.ts`) replace sideways imports between composites.

## 2. Subpaths and peers

Every published subpath, its layer and its optional peers, from `src/surfaces.ts`. No peer is required: a consumer
installs the framework it builds on, the engines are `dependencies` of the package and in no row, and `basalt()` and
`doctor` name a missing peer. A public type is importable from a published entry, never from `basalt-ui/core/*` alone, except `basalt-ui/core/slug`: its `headingSlug` and `SlugTracker` are the one heading-id rule basalt-ui-obsidian imports, and no other entry re-exports them.
One import path per symbol, except `BasaltProvider` (`basalt-ui`, `./router`), `Prose` (`./page`, `./static`), `themeScript` (`./static`, `./theme-script`) and `NativeSelect` with its variants (`ui/native-select`, `ui/select`); `basalt-ui/core/rich-tooltip` is the one ejected `tooltip` copies use, an app takes `RichTooltip` from `ui/tooltip`. The generated docs under `node_modules/basalt-ui/docs/` and `llms.txt` carry each export.

<!-- generated:subpaths -->
| Subpath | Layer | Optional peers |
|-|-|-|
| `basalt-ui` | ui | none |
| `basalt-ui/charts` | headless | none |
| `basalt-ui/tokens` | headless | none |
| `basalt-ui/vite` | build-tooling | `vite`, `vite-plugin-pwa` |
| `basalt-ui/table` | ui | none |
| `basalt-ui/diff` | ui | none |
| `basalt-ui/content` | ui | none |
| `basalt-ui/controls` | ui | none |
| `basalt-ui/router` | headless | `@tanstack/react-router` |
| `basalt-ui/data` | headless | `@tanstack/react-query` |
| `basalt-ui/form` | ui | `@tanstack/react-form` |
| `basalt-ui/page` | ui | none |
| `basalt-ui/cards` | ui | none |
| `basalt-ui/motion` | ui | `motion` |
| `basalt-ui/ai` | ui | none |
| `basalt-ui/ui/*` | ui | none |
| `basalt-ui/core/*` | ui | none |
| `basalt-ui/messages/de` | headless | none |
| `basalt-ui/messages/es` | headless | none |
| `basalt-ui/messages/fr` | headless | none |
| `basalt-ui/messages/pt-br` | headless | none |
| `basalt-ui/messages/zh-hans` | headless | none |
| `basalt-ui/shell` | ui | `@tanstack/react-router` |
| `basalt-ui/lint` | build-tooling | none |
| `basalt-ui/lint/shadcn` | build-tooling | `@shadcn/lint` |
| `basalt-ui/stylelint` | build-tooling | none |
| `basalt-ui/testing` | build-tooling | `@axe-core/playwright` |
| `basalt-ui/theme-script` | build-tooling | none |
| `basalt-ui/static` | ui | `react` |
| `basalt-ui/search` | ui | `react`, `react-dom` |
| `basalt-ui/astro` | build-tooling | `@astrojs/react`, `@resvg/resvg-js`, `@tailwindcss/vite`, `astro`, `pagefind`, `satori`, `tailwindcss` |
| `basalt-ui/tokens.css` | non-js-asset | none |
| `basalt-ui/typography.css` | non-js-asset | none |
| `basalt-ui/prose.css` | non-js-asset | none |
| `basalt-ui/static.css` | non-js-asset | `tailwindcss` |
| `basalt-ui/astro/BasaltFonts.astro` | non-js-asset | none |
| `basalt-ui/astro/SiteHead.astro` | non-js-asset | none |
| `basalt-ui/astro/SiteSearch.astro` | non-js-asset | none |
| `basalt-ui/astro/mdx/Chart.astro` | non-js-asset | none |
| `basalt-ui/astro/mdx/DataTable.astro` | non-js-asset | none |
| `basalt-ui/fonts.css` | non-js-asset | none |
| `basalt-ui/archify.css` | non-js-asset | none |
| `basalt-ui/table.css` | non-js-asset | none |
| `basalt-ui/bridge.css` | non-js-asset | `tailwindcss` |
| `basalt-ui/tailwind.css` | non-js-asset | `tailwindcss` |
| `basalt-ui/configs/*` | non-js-asset | none |
<!-- /generated -->

Peer and engine versions follow their class: `packages/basalt-ui/MAINTAINING.md` § Dependencies.

**Free with eject.** `basalt-ui/core/*` and the `basalt-ui/ui/*` modules that are no primitive are published so an
ejected part can import them. They are reachable, not part of the frozen surface: one may change or go in a minor
with no row. The modules behind `./ui/*`:

<!-- generated:helpers -->
`calendar-grid`, `checkbox-box`, `drag-auto-scroll`, `form-values`, `header-actions`, `leave-confirm`, `list-sheet`, `outside-field`, `overlay-presenter`, `overlay-sheet`, `popup-anchor`, `popup-size-vars`, `radio-values`
<!-- /generated -->

**Router.** TanStack Router is the router. Without it run the parts (`basalt-ui/ui/*`, `./page`, `./cards`,
`./controls`, `./table`, `./content`, `./ai`, `./form`), the charts and the tokens. The shell (`./shell`), every
routed field (`field` and `defineControls` of `./router`) and Peek need it. The link is the one port
(`BasaltProvider link`). A port of the rest is on `docs/ROADMAP.md`.

**Content pages.** A page that is content is Astro on the `basalt-ui/static` parts and the tokens: MDX where the page
embeds a part, plain Markdown where it does not. Both get the same typography (`Prose`, which `SiteArticle` wraps
its body in).

## 3. Tokens

Every token is `--basalt-<name>`; nothing else carries the prefix, and no name from the 2.x token layer survives. Spelling is
American in every identifier, rule id, file name and shipped word. The palette is derived, never authored, from four
inputs: one accent seed, a neutral preset, vibrancy and a surface set (`--accent`, `--neutral`, `--vibrancy`,
`--surfaces`). Names are added in a
minor and never renamed or removed without a migration row.

<!-- generated:tokens -->
393 names in 74 families, each `--basalt-<family>-…` (name count):

accent 4, area 2, axis 2, bad 3, beam 1, board 3, brand 2, canvas 1, card 11, chart 18, chrome 1, contract 1, crosshair 1, ctl 1, dim 1, divider 1, dot 1, dur 3, ease 4, faint 1, field 1, fill 24, font 6, ghost 1, good 4, grid 1, hairline 1, hit 4, hover 1, icon 1, info 1, ink 5, input 1, inset 1, legend 1, light 2, lightbox 1, line 2, measure 1, message 1, muted 1, neutral 1, on 2, page 5, phone 6, prose 1, radius 8, rail 4, raised 1, rhythm 3, route 1, row 1, scrim 2, scrollbar 2, segment 1, selected 1, seq 5, shadow 4, shell 15, space 122, spark 1, spring 2, stagger 1, status 5, surface 12, table 19, text 23, tint 1, toast 1, tooltip 6, tracking 2, warn 3, weight 3, z 6
<!-- /generated -->

## 4. Rule ids

The ids `basalt-ui/lint` reports, and the profiles that enable each. A waiver is
`// oxlint-disable-next-line basalt/<id> -- <why>`; a bare one is a `waiver-needs-reason` finding, and a file-level
waiver exists only for the deep-render paths the manifest declares. An id is never reused for another law.
The set of ids is not capped: a new check, or a split of an id, ships in a minor with a migration row.

<!-- generated:rules -->
32 ids, reported as `basalt/<id>`:

| Id | Family | Profiles |
|-|-|-|
| `viewport-keyed` | class | bridge, parts, app, repo, site |
| `dark-fork` | class | bridge, parts, app, repo, site |
| `fixed-color` | class | bridge, parts, app, repo, site |
| `status-fill-as-text` | class | bridge, parts, app, repo, site |
| `raw-scroll` | class | parts, app, repo |
| `tw-off-law` | class | bridge, parts, app, repo, site |
| `app-spacing` | class | parts, app, repo |
| `motion-off-scale` | class | bridge, parts, app, repo, site |
| `gradient-text` | class | bridge, parts, app, repo, site |
| `no-eyebrow` | class | bridge, parts, app, repo, site |
| `logical-properties` | class | site |
| `import-boundary` | import | parts, app |
| `primitive-bypass` | structure | parts, app |
| `color-literal` | structure | bridge, parts, app, site |
| `short-hex` | structure | bridge, parts, app, site |
| `motion-literal` | structure | bridge, parts, app, site |
| `waiver-needs-reason` | structure | bridge, parts, app, site |
| `waiver-needs-mark` | structure | bridge, parts, app, site |
| `data-primitive` | structure | parts, app |
| `router-search` | structure | parts, app |
| `control-home` | structure | parts, app |
| `untrusted-markdown` | structure | parts, app |
| `page-root` | structure | app |
| `query-home` | structure | parts, app |
| `format-home` | structure | bridge, parts, app, site |
| `label-literal` | structure | bridge, parts, app, site |
| `emoji-chrome` | structure | bridge, parts, app, repo, site |
| `inert-control` | structure | bridge, parts, app, repo, site |
| `native-title` | structure | bridge, parts, app, repo, site |
| `old-anatomy` | structure | bridge, parts, app, repo, site |
| `site-copy` | structure | site |
| `app-copy` | structure | app |
<!-- /generated -->

## 5. Manifest and budget

What `init` writes into a consumer's repo. A file of a newer format than the CLI reads is refused; an older one is
rewritten by `sync`. Unknown keys survive. The CLI owns the keys named below and the pre-edit guard refuses a hand
edit of them; every other key is the consumer's.

<!-- generated:formats -->
| File | Format | Keys |
|-|-|-|
| `.basalt/manifest.json` | 1 | CLI-owned: `format`, `version`, `managed`, `ejected`, `sibling`; profiles: `tokens`, `site`, `bridge`, `parts`, `app` |
| `.basalt/budget.json` | 2 | `format`, `ejects`, `adopted`, `profileFloor`, `rootFloors`, `raises` |
| `.basalt/baseline.json` | - | JSON `{ "<file>": { "<rule>": <count> } }`, written once by `lint --baseline`, lowered by `lint --stats`, never raised |
| `.basalt/record.txt` | - | text, one line each: `waiver <rule> <file> -- <why>` and `seam <kind> <file>`, the kinds `cell`, `control-kind`, `custom-marks`, `custom-series`, `custom-field`, `filters-custom`, `form-control`, `frame-body`, `frame-region`, `hand-frame`, `shell-custom`, `tree-row`; written by `lint --stats`, no ceiling |
<!-- /generated -->

## 6. CLI

`basalt-ui` runs under Node 22.18 or newer (`engines`) with no Bun API on any path; `init` offers npm, pnpm and yarn. An unknown
flag exits 1 naming the flag, and the editor hook (`lint --hook`) answers its own bad flags with 2. The flags of each
verb, from `COMMAND_OPTIONS` and the two help texts:

<!-- generated:cli -->
- `init`: `--profile`, `--root`, `--tokens-out`, `--tokens-json-out`, `--extra`, `--accent`, `--neutral`, `--vibrancy`, `--selector`, `--no-install`, `--start`, `--tauri`, `--harness`, `--locales`, `--agents`, `--design`, `--catalogs`
- `sync`: `--force`, `--check`
- `remove`: `--force`
- `doctor`: no flags
- `docs`: no flags
- `parts`: `--json`
- `migrate`: `--from`, `--profile`, `--json`, `--check`
- `lint`: `--file`, `--agent`, `--changed`, `--stats`, `--baseline`, `--rename`, `--hook`, `--no-oxlint`
- `tokens:css`: `--out`, `--check`, `--accent`, `--neutral`, `--vibrancy`, `--surfaces`, `--selector`, `--accents`, `--pick`, `--extra`, `--format`, `--only`, `--selector-attribute`, `--selector-class`, `--light-class`, `--dark-value`, `--light-value`, `--default-scheme`, `--media-fallback`
- `fonts:css`: `--out`, `--check`
- `diagram`: `--out`, `--check`
- `shot`: `--base`, `--dist`, `--out`, `--states`, `--local-storage`, `--api`, `--header`, `--cookie`, `--expect-status`, `--wait`, `--auto-anchors`, `--landing`, `--film`, `--profile`, `--own-states`, `--api-allow-writes`, `--lint`, `--facts`, `--verdict`
- `eject` and `add` parse their own flags; their usage lines:

```text
basalt-ui eject <name> --reason "<why>" [--app <root>] [--raise "<named consumer>"]
basalt-ui eject --all --reason "<why>" --raise "<named consumer>" [--app <root>]
basalt-ui eject --adopt <path> --reason "<why>" [--raise "<named consumer>"]
basalt-ui eject <name> --undo [--app <root>]
basalt-ui eject --lower
basalt-ui add <block>… [--dir <path>] [--app <root>]
basalt-ui add --list
```
<!-- /generated -->

## 7. The agent layer

What `init` writes, `sync` refreshes, `remove` takes out and `doctor` checks, for each harness the manifest's
`harnesses` lists. Frozen are the names below, the block markers and the hook protocol; no directory is. A managed
file is digest-guarded: `sync` never overwrites a file the consumer edited without `--force`, and a path retired by a
release, or by a placement that moved, is removed.

<!-- generated:managed -->
| Shipped | Frozen names |
|-|-|
| `agent/rules` (rule file stems) | `basalt-charts`, `basalt-page`, `basalt-site`, `basalt-state`, `basalt-tokens`, `basalt-ui` |
| `agent/skills` (skill names) | `basalt-app`, `basalt-charts`, `basalt-design`, `basalt-landing`, `basalt-site` |
| `agent/reviewer` (the subagent) | `basalt-design-reviewer`, `basalt-site-reviewer` |
| the AGENTS.md block markers | `<!-- basalt:begin <version> -->`, `<!-- basalt:end -->` |
| the harnesses `harnesses` takes | `claude-code`, `codex`, `opencode`, `pi` |
| the hook shim and its events | `.basalt/hook.mjs`, `post-edit`, `stop`, `pre-edit` |
<!-- /generated -->

The hook protocol: a harness runs `node .basalt/hook.mjs <event>` with the event JSON on stdin (`cwd`, `session_id`,
`stop_hook_active`, and `tool_input.file_path` with `content`, `old_string`, `new_string` or `edits`, or
`tool_input.command` holding an apply_patch body); the shim runs `basalt-ui lint --hook <event>` with the same stdin,
or allows the event itself where no file of it can hold a finding.
Exit 0 allows, exit 2 blocks and its stderr reaches the model, any other outcome allows with one line on stderr.
The install that answers an event is the nearest directory above the edited file with `.basalt/manifest.json`, inside
the shim's own install (a git worktree is one); a `stop` asks every install the session edited.
The shim also tells the model, once per `session_id` (and `agent_id`) and install, which skills a UI edit under a declared root
needs. On the first such `pre-edit` it refuses that one edit (exit 2) with the note, so the skills are read before it;
a session has one refused edit per install, and a guard that cannot run refuses none. A later note goes out on `post-edit`, as does
why a guard that cannot run is off: appended to stderr on exit 2, else as `hookSpecificOutput.additionalContext` JSON
on stdout.
`"hook": false` in the manifest registers none.

Also managed: the `.basalt/` files of section 5 and the committed token sheets listed in `manifest.tokens`.
`.basalt/sources.css` is written by `basalt()` and `basaltAstro()` at build time and is not managed.

## 8. What 3.0 does not freeze

Free to change in a minor, with no migration row:

- **Rendering.** How a part looks (color, spacing, density, motion, chart marks) is not frozen. A defect fix is a patch.
- **Skill and rule text.** The words of `agent/skills` and `agent/rules`, and the AGENTS block, are rewritten as agents
  need. The ids, tags and names in sections 4 and 7 are frozen; the prose is not.
- **Placement.** Which directory a harness receives a rule, skill, subagent or hook entry in (`.claude/`, `.agents/`, `.pi/`,
  `.codex/`, `.opencode/` today) follows each harness's own docs; `sync` moves a file and retires the old path.
- **The eject format.** The header line, the `<root>#<name>` key and the seed digest may change in a minor
  (`eject --help` says so).
- **`basalt-ui/ai`.** The message-part and block surface follows the model APIs it wraps and may change in a minor.
- **Internals.** Any module no section above names, `src/core` and the helpers of § 2, generated file layouts.
- **Language growth.** A label an app writes may become lazy (a function of the locale) in a minor, and a label
  basalt hands back stays a string. `BasaltMessages` grows in minors, and an app's overrides are `Partial`. A locale
  prefix in the path is the router's `rewrite` option, an app file.

## 9. Checks

| Fact                                               | Held by                                                                        |
| -------------------------------------------------- | ------------------------------------------------------------------------------ |
| Generated sections, size, no reader of the history | `scripts/gen-contract.test.ts`                                                 |
| Layers, composites, declared edges                 | the same test, against `src/vite/allotment.ts` and a scan of composite imports |
| Subpath peers                                      | `src/vite/allotment.test.ts`, `scripts/surface-gates.ts` and `pack-test.sh`    |
| Rule ids and their fixtures                        | `src/lint/rule-table.test.ts`, `scripts/check-rule-tags.ts`                    |
| One path per symbol, public names                  | `scripts/check-budgets.ts`, `scripts/export-surface/`                          |
