<!-- covers: 2f943228d6c73ef7e62a1fb2a074cc70614054e1 -->

basalt-ui 3 is a rewrite. The same package now draws its own components on Base UI and Tailwind 4 instead of Mantine. It ships shadcn-style primitives, an app shell, tables, cards, charts, forms, a tree, a flow canvas and AI chat parts, plus parts and an integration for Astro sites. A token layer and lint rules keep your app consistent with them.

Nothing upgrades by itself. 2.x stays on npm as published, receives no further releases, and a pin keeps working.

### Moving a 2.x app

- Pick the shape first: one PR on a branch for a small app, a sibling app next to the old one for a large app. If a coding agent does the move, the shipped `basalt-app` skill is its procedure for either shape.
- Run `basalt-ui init --profile <profile>` in the 2.x app: it retires the files 2.x placed that nobody edited and writes the 3.x manifest, and `doctor` names each step left.
- Run `basalt-ui migrate --from <your version> --profile <profile>` for your worklist; add `--check` to make it a gate that exits 1 while a removed import or a legacy key is left.
- Every renamed or removed name has a row in [MIGRATING.md](../MIGRATING.md), with a before and after where the change is more than a rename.
- `<ChartCard state={{ pending: true }} />` becomes `<ChartCard phase="loading" />`, and `state={chartStateOf(query, 'No data')}` becomes `phase={query} empty={{ cause: 'No data' }}`.
- `<Select data={OPTIONS} onChange={setV} />` becomes `<Select aria-label="Range" options={OPTIONS} onValueChange={setV} />`; `SegmentedControl` becomes `Segmented` with the same two renames.
- `<Stack gap="md">` becomes `<div className="flex flex-col gap-4">`: Mantine's layout parts and style props turn into Tailwind classes.
- Icons are lucide-react: `init --profile app` installs it, an icon prop takes the component (`icon={Heart}`), and tabler's `stroke` is lucide's `strokeWidth`.
- Charts, tables and shell wiring are rewritten by hand against the new docs.
- Size names shifted: 2.x `lg` (16 px) is `base` now, so map sizes by pixels. The `sm:` and `lg:` breakpoint prefixes produce no CSS; lay out by container with `@narrow:`, `@regular:` and `@wide:`.
- A color scheme a user stored under 2.x is lost once: the first visit on 3 follows the system.

### Floors

- Vite 8 is the floor; Vite 7 and older are not supported.
- TypeScript 5.9 is the floor: the packed types are checked on 5.9.3 and 7.0.2 with `skipLibCheck: false`, and `init --profile app` installs TypeScript 7 when your app declares none.
- React 19.3, Tailwind 4.3, TanStack Router 1.170.19 for the `app` profile, and Node 22.18 or newer for the CLI.

### Setup and install

- Five profiles say how much you take: `tokens` (CSS only, no React), `site` (static pages on Astro), `bridge` (your components, basalt's tokens and lint), `parts` (shipped components) and `app` (the whole frame with a router).
- Install basalt-ui and the framework you build on: the engines (Base UI, the chart, table, virtual, hotkey, drag, calendar and panel engines, the markdown stack) are dependencies of the package.
- Every framework peer is optional in `package.json`: you install the ones your imported subpaths need, and `basalt()` and `doctor` name a missing one.
- `init` edits a file only while it is in the stock form it recognises; otherwise `doctor` names the one edit to make.
- A new app from `init` has no demo files, a test lane, one formatter and a `check` script as its gate.
- The lint rules' `settings` live in your own `.oxlintrc.json`, because oxlint drops them through `extends`: `init` and `sync` write them, so expect new `jsx-a11y` findings on basalt parts.

### Shell and pages

- One `defineNav` declaration drives the rail, a section column or a top layout, the phone section bar, the breadcrumb and the command palette.
- Link props take a `LinkHref`, so a bare in-app path does not compile.
- Pages, split views, settings layouts, a page aside, a resizable record dock, a corner record panel and peek panels ship as parts, each with its loading, empty and error state.
- A record opened from a table docks beside it at wide widths, and a panel with unsaved edits asks before it closes.
- Commands and shortcuts are declared once with `defineCommands`; row, card, bulk and palette actions share one `Action` shape.
- Right-click opens the same menu as an object's own menu, on every object of the app.
- `basalt-ui/ui/tree` is a tree for files, folders and records with rename, drag, filter and badges, windowed for large trees.
- The flow canvas pans and zooms like a canvas tool.

### Tables

- `useDataTable` and `DataTable` cover sorting, filtering, paging, selection, saved views and bulk actions on TanStack Table.
- Column ids are part of the table's type; `c.status` and `c.select` take only options that are values of the field.
- `c.cell` is a typed cell of your own, in place of `c.custom`; cell kinds take a delta, a unit, a sparkline from data and a meter target.
- A table writes the URL only through a bound view; without one it keeps its state in memory.
- On a narrow container a table turns into a list of cards without a second layout.

### Cards and charts

- Stat cards, lists, boards, kanban cards, event feeds, schedules and flow views are in `basalt-ui/cards`; every frame reads empty by one rule.
- Charts run on TanStack Charts: lines, bars, heatmaps, sparklines, waterfalls, interval and band strips, with focus shared between a chart and its table.
- Dense charts reduce their lines and paint dots and bars on a canvas.
- `colorBy` takes a ramp from your series file, and a custom series is typed from its data.
- A sparkline draws a comparison, a threshold and a held run; a meter draws a target, segments and parts.

### Forms and controls

- Submit forms are TanStack Form with basalt's fields, including a wizard dialog that keeps a draft.
- Filters, view switches and settings rows are data you declare, read through `useControl`, and filter state lives in the URL.
- Synced state rolls back a refused save, resends an offline edit and preloads in a loader.

### Languages and formatting

- Every built-in string is in a message catalogue, with packs for German, Spanish, French and Simplified Chinese at `basalt-ui/messages/<locale>`.
- Labels your app writes may be functions of the locale, so a language switches without a reload.
- Figures, dates and lists go through `useFormat` or `createFormat`: every profile with lint reports one formatted by hand (`basalt/format-home`).
- Declare two or more `locales` and lint refuses literal text, while `doctor` checks that every catalogue is complete; `init --locales` wires the catalogue.

### Tokens and styling

- Every token is `--basalt-<name>`. The `--vx-*` names and the `VX` accessor are gone.
- The scheme is read from `[data-theme]`.
- You restyle a primitive by taking its file over with `basalt-ui eject`; the import path stays the same.

### Sites

- `init --profile site` sets an Astro site up as a site, and `basaltAstro` gives plain `.md` notes the same parts as MDX.
- A page with nothing interactive ships only the theme boot (0.5 kB gzip).
- `SiteHead` writes hreflang alternates, and site code blocks keep their colors and a copy button.

### CLI

- `init` sets a repo up, `sync` refreshes what it wrote, `doctor` checks it.
- `migrate` lists what a move needs and `lint` reports off-system code.
- `add` copies a whole page into your app: list page, record page, create flow, settings, mailbox, notes or assistant.
- `eject` hands you a primitive's file and `shot` screenshots your routes, sites and open streams included.
- `docs <name>` prints a part's doc, and `parts` lists every part with when to use it.
- `tokens:css` and `fonts:css` write plain CSS for pages without React.

### Agent layer

- `init` writes the rules, four skills, a design reviewer and an editor hook for each coding agent the repo uses (Claude Code, Codex, OpenCode, Pi), `sync` keeps them current and `remove` takes them out.
- Pi loads its hook once you trust the project and start it in the install directory. OpenCode needs 2.x, and has no end-of-turn re-check.
- The editor hook lets an edit through, with one line, when basalt-ui cannot run. `"hook": false` in `.basalt/manifest.json` turns it off.
- The `parts` and `app` lint presets run the React Compiler rules, `react/rules-of-hooks` and `react/jsx-key` as errors, and extend the shared `basalt-config` base.
- The `basalt/*` lint rules report off-system code as it is written. A waiver needs a reason.
- Each export has a doc file under `node_modules/basalt-ui/docs/` that says when to use it and when not.

### May change in a 3.x minor

- `basalt-ui/ai`: the message parts and blocks follow the model APIs they wrap.
- The format `eject` writes.
- Which directory each agent reads the rules, skills and hook from. The names stay; the directories follow each agent's own docs.
- How parts look: color, spacing, density and motion. Pin a visual baseline if that matters to you.

Beyond that list, a later 3.x release can still rename or remove something. It then ships with a migration row in [MIGRATING.md](../MIGRATING.md) and `basalt-ui migrate --from <version>` lists it; no further major is planned.
