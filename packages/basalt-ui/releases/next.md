<!-- covers: e2784afed264c32f1da5ae0ca586fc1939be52cc -->

basalt-ui 3 is a rewrite. The same package now draws its own components on Base UI and Tailwind 4 instead of Mantine: shadcn-style primitives, an app shell, tables, cards, charts, forms and AI chat parts, over a token layer and lint rules that keep an app on them.

Nothing upgrades by itself. 2.x stays on npm as published, receives no further releases, and a pin keeps working.

### Moving a 2.x app

- Pick the shape first: one PR on a branch for a small app, a sibling app next to the old one for a large app. The shipped `basalt-app` skill walks an agent through either.
- Run `basalt-ui migrate --from <your version> --profile <profile>` for the worklist; `--check` exits 1 while a removed import or a legacy key is left. Every renamed or removed name has a row in [MIGRATING.md](MIGRATING.md).
- Charts, tables and shell wiring are rewritten by hand against the new docs.
- Size names shifted: 2.x `lg` (16 px) is `base` now, so map sizes by pixels. `sm:` and `lg:` classes emit nothing; lay out by container with `@narrow:`, `@regular:` and `@wide:`.
- A color scheme a user stored under 2.x is lost once: the first visit on 3 follows the system.
- You need React 19.3, Tailwind 4.3 and, for the CLI, Node 22.18 or newer.

### Setup and install

- Five profiles say how much you take: `tokens` (CSS only, no React), `site` (static pages on Astro), `bridge` (your components, basalt's tokens and lint), `parts` (shipped components) and `app` (the whole frame with a router).
- No peer is required. You install the peers of the subpaths you import, and `basalt()` and `doctor` name a missing one.

### Shell and pages

- One `defineNav` declaration drives the rail, the phone tab bar, the breadcrumb and the command palette.
- Pages, split views, settings layouts, a side aside, a resizable record dock and peek panels ship as parts, each with its loading, empty and error state.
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

- `init`, `sync`, `doctor`, `migrate`, `lint`, `add`, `eject`, `shot`, `tokens:css` and `fonts:css`.
- `add` copies a whole page into your app: list page, record page, create flow, settings, mailbox, notes or assistant.

### Agent layer

- `init` writes the rules, four skills, a design reviewer and an editor hook into your repo, and `sync` keeps them current.
- The `basalt/*` lint rules report off-system code as it is written. A waiver needs a reason.
- Each export has a doc file under `node_modules/basalt-ui/docs/` that says when to use it and when not.

### Experimental, may change in a 3.x minor

- `basalt-ui/ai`: the message parts and blocks follow the model APIs they wrap.
- The format `eject` writes.
- How parts look: color, spacing, density and motion. Pin a visual baseline if that matters to you.

A later 3.x release can still rename or remove something. It then ships with a migration row, and no further major is planned.
