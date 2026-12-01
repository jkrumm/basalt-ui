<!-- covers: 4810a56214a32709b3002780d058aef9628fe60c -->

basalt-ui 3 is a rewrite. The same package now draws its own components on Base UI and Tailwind 4 instead of Mantine. It ships shadcn-style primitives, an app shell, tables, cards, charts, forms and AI chat parts. A token layer and lint rules keep your app consistent with them.

Nothing upgrades by itself. 2.x stays on npm as published, receives no further releases, and a pin keeps working.

### Moving a 2.x app

- Pick the shape first: one PR on a branch for a small app, a sibling app next to the old one for a large app. If a coding agent does the move, the shipped `basalt-app` skill is its procedure for either shape.
- Run `basalt-ui migrate --from <your version> --profile <profile>` for your worklist.
- Add `--check` to it as a gate: it exits 1 while a removed import or a legacy key is left.
- Every renamed or removed name has a row in [MIGRATING.md](../MIGRATING.md).
- Charts, tables and shell wiring are rewritten by hand against the new docs.
- Size names shifted: 2.x `lg` (16 px) is `base` now, so map sizes by pixels. The `sm:` and `lg:` breakpoint prefixes produce no CSS; lay out by container with `@narrow:`, `@regular:` and `@wide:`.
- A color scheme a user stored under 2.x is lost once: the first visit on 3 follows the system.
- You need React 19.3, Tailwind 4.3, Vite 8, TanStack Router 1.170.19 for the `app` profile and, for the CLI, Node 22.18 or newer.
- The TypeScript floor is 5.9: the packed types are checked on 5.9.3 and 7.0.2 with `skipLibCheck: false`.
- The `parts` and `app` lint presets run the React Compiler rules, `react/rules-of-hooks` and `react/jsx-key` as errors, so expect new findings.
- The `.oxlintrc.basalt.json` that `init` and `sync` write extends the shared `basalt-config` base: `eqeqeq`, `no-eval`, `no-unused-vars`, `no-var` and `import/no-duplicates` report as errors. Type-aware rules stay off.
- Your queries live in `src/queries/`: `parts` and `app` report a query defined anywhere else (`basalt/query-home`).
- Figures, dates and lists go through `useFormat` or `createFormat`: every profile with lint reports one formatted by hand (`basalt/format-home`).

### Setup and install

- Five profiles say how much you take: `tokens` (CSS only, no React), `site` (static pages on Astro), `bridge` (your components, basalt's tokens and lint), `parts` (shipped components) and `app` (the whole frame with a router).
- The lint rules' `settings` live in your own `.oxlintrc.json`, because oxlint drops them through `extends`: `init` and `sync` write them, so expect new `jsx-a11y` findings on basalt parts.
- Every peer is optional in `package.json`: you install the ones your imported subpaths need, and `basalt()` and `doctor` name a missing one.

### Shell and pages

- One `defineNav` declaration drives the rail, the phone section bar, the breadcrumb and the command palette.
- Pages, split views, settings layouts, a page aside, a resizable record dock and peek panels ship as parts, each with its loading, empty and error state.
- Commands and shortcuts are declared once with `defineCommands`.

### Tables

- `useDataTable` and `DataTable` cover sorting, filtering, paging, selection, saved views and bulk actions on TanStack Table.
- On a narrow container a table turns into a list of cards without a second layout.

### Cards and charts

- Stat cards, lists, boards, kanban cards, event feeds, schedules and flow views are in `basalt-ui/cards`.
- Charts run on TanStack Charts: lines, bars, heatmaps, sparklines, waterfalls, interval and band strips, with focus shared between a chart and its table.

### Forms and controls

- Submit forms are TanStack Form with basalt's fields, including a wizard dialog that keeps a draft.
- Filters, view switches and settings rows are data you declare, and filter state lives in the URL.

### Tokens and styling

- Every token is `--basalt-<name>`. The `--vx-*` names and the `VX` accessor are gone.
- The scheme is read from `[data-theme]`.
- You restyle a primitive by taking its file over with `basalt-ui eject`; the import path stays the same.

### CLI

- `init` sets a repo up, `sync` refreshes what it wrote, `doctor` checks it.
- `init --profile app` installs TypeScript 7 when your app declares no `typescript`.
- `migrate` lists what a move needs and `lint` reports off-system code.
- `add` copies a whole page into your app: list page, record page, create flow, settings, mailbox, notes or assistant.
- `eject` hands you a primitive's file and `shot` screenshots your routes.
- `tokens:css` and `fonts:css` write plain CSS for pages without React.
- Declare two or more `locales` and lint refuses literal text, while `doctor` checks that every message catalogue is complete.

### Agent layer

- `init` writes the rules, four skills, a design reviewer and an editor hook for each coding agent the repo uses (Claude Code, Codex, OpenCode, Pi), `sync` keeps them current and `remove` takes them out.
- Pi loads its hook once you trust the project and start it in the install directory. OpenCode needs 2.x, and has no end-of-turn re-check.
- The editor hook lets an edit through, with one line, when basalt-ui cannot run. `"hook": false` in `.basalt/manifest.json` turns it off.
- The `basalt/*` lint rules report off-system code as it is written. A waiver needs a reason.
- Each export has a doc file under `node_modules/basalt-ui/docs/` that says when to use it and when not.

### Experimental, may change in a 3.x minor

- `basalt-ui/ai`: the message parts and blocks follow the model APIs they wrap.
- The format `eject` writes.
- Which directory each agent reads the rules, skills and hook from. The names stay; the directories follow each agent's own docs.
- How parts look: color, spacing, density and motion. Pin a visual baseline if that matters to you.

Beyond that list, a later 3.x release can still rename or remove something. It then ships with a migration row, and no further major is planned.
