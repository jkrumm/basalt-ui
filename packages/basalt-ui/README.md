# Basalt UI

[![npm version](https://img.shields.io/npm/v/basalt-ui.svg)](https://www.npmjs.com/package/basalt-ui)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/jkrumm/basalt-ui/blob/master/LICENSE)

> Opinionated framework for React apps on Base UI, Tailwind 4 and TanStack — primitives, app shell, chart system, token layer, and the agentic layer to drive them.

**[Site](https://basalt-ui.com)** · **[Live demo](https://basalt-ui.com/demo/)** · **[Components](https://basalt-ui.com/components/)** · **[GitHub](https://github.com/jkrumm/basalt-ui)**

![A dashboard built with basalt-ui](https://raw.githubusercontent.com/jkrumm/basalt-ui/master/apps/marketing/src/assets/proof/board-desktop-light.webp)

Building a dashboard app means wiring a primitive set, a TanStack Charts chart system, a typed token layer, a router and an app shell — each with its own opinions, and none of them talking to each other.

Basalt UI is the extraction of that setup from a production app. Install once, get a coherent system.

---

## Quick start

A Vite + React app with TanStack Router. basalt-ui 3 is shadcn-style primitives on Base UI, styled
with Tailwind 4 over the `--basalt-*` token layer; `basalt-ui init` writes the entry, the layout and the
nav you start from.

**A content site on Astro** takes the `site` profile instead: a create-astro project, then
`bun add basalt-ui` and `./node_modules/.bin/basalt-ui init --profile site --root src`, which installs
the site's peers (React included) and wires `basaltAstro()`. The whole path, the parts and the page types
are in `docs/astro.md` (`basalt-ui docs astro`).

### 1. Install

```bash
bun add basalt-ui
```

Install basalt-ui and the framework you build on: every engine under it (Base UI, TanStack Charts, Table,
Virtual and Hotkeys, the drag, tree, calendar and panel engines, the markdown stack) is a dependency of the
package and comes with it. A create-vite React app already has `react`, `react-dom` and `vite`; `init`
(step 2) installs the rest of the `app` profile's peers (`tailwindcss`, `@tailwindcss/vite`,
`@tanstack/react-router`, `@tanstack/react-query`, `@tanstack/router-plugin`) and the lint tools. Every
peer has a range matched to how tightly basalt is coupled to it (the table in `MAINTAINING.md` §
Dependencies: a caret for a stable package, a tilde for one whose internals basalt reads, an exact pin for
0.x or alpha tooling). `@tanstack/router-plugin` is pinned at `1.170.1` but accepts any newer 1.x. An
app already on a version inside the range keeps it, and a fresh install takes the newest one: a peer basalt
pins exactly is saved exactly, a ranged peer is saved with its caret or tilde, or as the version it resolved where `bunfig.toml` or `.npmrc` saves exact. The peers go into the workspace package that holds the declared root, never the workspace root. A dependency the app already had whose version falls outside the range or pin is changed, and
`init` prints one line for it (for example a `stylelint` below the range moves up into it). Installing the
peers yourself first only pins them twice. A peer a subpath needs that `init` does not install
(`./form`, `./motion`) is named by `basalt()` (the Vite plugin) as the exact `bun add` line. Exact
versions: `package.json`.

| Class    | Packages                                                                                                                                                            | Rule                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| App      | `react`, `react-dom`, `@tanstack/react-router`, `@tanstack/react-query`, `tailwindcss`, `@tailwindcss/vite`, `lucide-react`; dev: `vite`, `@tanstack/router-plugin` | `init` installs all but `react`, `react-dom` and `vite`, the app's own                  |
| Subpath  | `./form`: `@tanstack/react-form` · `./motion`: `motion` · `./astro`: `astro`, `@astrojs/react`                                                                      | needed only by consumers of that subpath; declared `optional` in `peerDependenciesMeta` |
| Optional | `ai`, `vite-plugin-pwa`, `@axe-core/playwright`                                                                                                                     | needed only for the feature that names it                                               |

No peer is required: every peer above is optional, `react` included. Your own source declares what it
imports: a custom chart mark imports `@tanstack/charts/*` and an ejected primitive imports its engine, so
add that one line at basalt-ui's range (a strict linker resolves nothing else). `basalt-ui doctor` holds
that range, and for an engine line nothing imports it says the line can go. The three faces are files
inside the package, declared by the package's fonts export.

**No React?** The token system needs no bundler either; after `bun add basalt-ui`, the package's local bin emits the stylesheet:

```bash
./node_modules/.bin/basalt-ui tokens:css --out src/tokens.css
```

A standalone HTML document that inlines its styles takes only the tokens it uses: `--pick canvas,ink,hairline`
keeps those and the ones their values reference, light by default and dark by `data-theme` or the OS
setting. `--check` fails a stale copy.

### 2. Scaffold the app and the repo doctrine (`basalt-ui init`)

```bash
./node_modules/.bin/basalt-ui init --profile app --root src
```

`--profile` is required and never inferred: `tokens`, `site`, `bridge`, `parts` or `app`. Each `--root`
(paths relative to the repo root) is declared with it; with none, `init` takes the roots already recorded
at that profile (before there is a 3.x manifest, `package.json` `basalt.roots`), else `.`. Step 1 installed the package, so
`init` runs from the local bin like every later command, never `bunx`. There is no
plugin, no marketplace and no second version to track. `init` writes at the git root, except the peers:

- `.basalt/manifest.json` — the profile, the declared roots, the `tokens:css` outputs and the sha256 of every managed file `sync` placed
- the `tokens:css` outputs (`--tokens-out`, `--tokens-json-out`, `--extra`, with the `--accent --neutral --vibrancy --selector` flags recorded in the manifest)
- `.stylelintrc.basalt.json` for every profile; `.oxlintrc.basalt.json` and an `.oxlintrc.json` that extends it from `site` up
- the profile's peers within their declared ranges, a pin saved exactly and a range as the range, or as its resolved version where `bunfig.toml` or `.npmrc` saves exact, into the workspace package that holds the declared root (stylelint and postcss-html; `site` and above add `@shadcn/lint` and `basalt-config`, and oxlint before Bun 1.5), installed with the lockfile's package manager (`--no-install` prints the command instead)
- above `tokens`: the `basalt-*` rules, skills, design reviewer and editor hook for each coding agent in the manifest's `harnesses` (`claude-code`, `codex`, `opencode`, `pi`; `--harness` names them, else `init` detects them and falls back to Claude Code), the managed `<!-- basalt:begin/end -->` block in `AGENTS.md` that says where each agent finds them, and a thin `DESIGN.md` seed when no declared root has one. `basalt-ui remove` takes the agent layer out again; `"hook": false` keeps it without the hook
- `.basalt/budget.json` (the eject ceiling) and the formatter ignore for the managed paths
- `site` (static pages on Astro) writes no router scaffold: an untouched create-astro `astro.config` becomes one with `integrations: [react(), basaltAstro(), sitemap()]`, and `init` prints the to-do that sets `site` and `crawl`; any other config is left and `doctor` names the step
- with `app`, the router scaffold (the files in the tree below), each written once and never touched by `sync`; a `main.tsx` that is create-vite's untouched entry is replaced and its demo `App.tsx` and `App.css` deleted; any other entry is left and `doctor` names it
- `.basalt/sources.css`, `shots-*/` and `.basalt/last-shot.json` in the `.gitignore` beside the Vite or Astro config (once each; `basalt()` regenerates the sources file on every run, and `doctor` reports it when git tracks it; `shots-*/` holds the `shot` rounds; an app below the install root gets the two `shot` lines in the root `.gitignore` too). `init` does not install Playwright, which `shot` needs and which downloads a browser: `doctor` prints a note with the install line until `playwright`, `@playwright/test` or `playwright-core` resolves in the app or in a workspace package that declares it
- an untouched create-vite (9.x `react-ts`) `vite.config.ts`, the stylesheet and `index.html` are replaced whole by wired ones: the plugins in their order, the one stylesheet entry, the viewport meta. `init` recognises a stock file by the hash of its text, so a file you changed is left byte for byte, with a `kept` line, and `doctor` names the step of the `basalt-app` skill's setup playbook that wires it

```text
src/
  main.tsx                  the entry
  index.css                 stylesheet entry
  routes/__root.tsx
  routes/_app.tsx           the AppShell layout
  routes/_app/index.tsx     the start page at /, which the nav's Home item opens
  lib/nav.tsx               the one defineNav
  components/route-pending.tsx, route-error.tsx, route-missing.tsx
```

It ends in `basalt-ui doctor`, which reports, then prints the session note when its run wrote agent-read files, and a last line: the agent goes on with the `basalt-app` skill until `doctor` passes. Running `init` twice changes nothing; `sync` refreshes
what `init` placed and never creates an install.

**Mixed profiles in one install.** Run `init` once per profile with its own `--root` (`--profile app --root
apps/web/src`, then `--profile tokens --root apps/game/src`). Each root is held to its own profile: `doctor` reads app
wiring and peers per root, `.basalt/budget.json` floors each root at the profile it was added with, and the
manifest's `profile` stays the highest. A second Vite package that takes only the tokens is no second install; with
several Vite packages, the one holding the app root is the app, or name it with `"basalt": { "app": "apps/web" }` in
the root `package.json`.

The editor hook runs `basalt-ui lint` after each edit. Claude Code labels a finding it prints "PostToolUse:Write hook blocking error": the file was written, and the finding blocks the turn until you fix it.

`init` on an **existing** app is a lint-debt event, not a no-op: the generated preset switches on
whole oxlint plugins the repo was never linted against, so previously-clean code lands with real
findings on the first run. Run `./node_modules/.bin/basalt-ui lint` and triage
before your next commit. An `.oxlintrc.json` with comments is never rewritten: `init` prints the
`extends` line to add.

oxlint does not carry `settings` through `extends`, so `init` and `sync` write the two the rules read
(`shadcn.themeImports` and the `jsx-a11y` component map) into the app's own `.oxlintrc.json`, and into
a nested one that extends the preset. Your other keys stay. `doctor` fails while they are missing; in a
commented file you copy them from `.oxlintrc.basalt.json` yourself.

`.oxlintrc.basalt.json` itself extends the shared `basalt-config` base (`eqeqeq`, `no-eval`, `no-unused-vars`,
`no-var`, `import/no-duplicates`), as the shipped `configs/oxlint-<profile>.json` files do. The path,
`./node_modules/basalt-config/oxlint.json`, is followed as written by `bun lint`, so the folder that holds the file (the workspace root in a monorepo) declares `basalt-config` itself: basalt-ui declares it an optional peer at `^1.1.1 || ^2.0.0`, and `doctor` names a missing one and holds your copy to that range. Where an isolated workspace installs it only in the app, the path reaches that copy (`./apps/<app>/node_modules/basalt-config/oxlint.json`). Type-aware rules and the `suspicious` category stay off;
`options.typeAware` in your own `.oxlintrc.json` turns the first on once `oxlint-tsgolint` and TypeScript 7 are there.

The preset covers the declared roots only: its top level turns every basalt rule off and each root switches its profile on, so the server, CLI and test code of a monorepo that sits outside the roots stays on the `basalt-config` base and the root `.oxlintrc.json` can extend the preset repo-wide. Declare each interface directory as a root (`roots` in `.basalt/manifest.json`). The linter loads `jsPlugins` relative to the config, so `basalt-ui` and `@shadcn/lint` must be dependencies of the root `package.json`; `basalt-ui lint` exits 1 and names the one that does not resolve, and one whose `.oxlintrc.json` does not extend the preset.

Every file is either **managed** (basalt owns it, `sync` refreshes it, local edits are skipped and
reported — exactly the files Claude reads, which cannot load from `node_modules`) or a **seed**
(written once, then yours forever). One rule decides which: does Claude read the file?

---

## Wire the runtime

`init` has already written the wiring; this is what it is, so you can change it. Three files carry
the app, and the root barrel (`basalt-ui`) is in none of them.

<!-- readme-check: skip init writes this file and the ones it imports; the template is tested with the CLI -->

```tsx
// src/main.tsx — builds the router from `routerDefaults` and mounts it
import './index.css'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createRouter, lazyRouteComponent } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { createQueryClient } from 'basalt-ui/data'
import { BasaltProvider, routerDefaults } from 'basalt-ui/router'
import { RoutePending } from './components/route-pending'
import { routeTree } from './routeTree.gen'

// The error and not-found screens compose `basalt-ui/page` (about 80 kB gzip), so each is its own
// chunk, fetched at start: a loader that fails offline still has its screen.
const RouteError = lazyRouteComponent(() => import('./components/route-error'), 'RouteError')
const RouteMissing = lazyRouteComponent(() => import('./components/route-missing'), 'RouteMissing')
void RouteError.preload?.()
void RouteMissing.preload?.()

const queryClient = createQueryClient()
const defaults = routerDefaults()

export const router = createRouter({
  routeTree,
  context: { queryClient },
  ...defaults.options,
  Wrap: ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  ),
  defaultPendingComponent: RoutePending,
  defaultErrorComponent: RouteError,
  defaultNotFoundComponent: RouteMissing,
})
defaults.bind(router)

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('root')!).render(
  <BasaltProvider link={defaults.link}>
    <RouterProvider router={router} />
  </BasaltProvider>,
)
```

`routerDefaults` sets preloading, the 300/300 pending timing, structural sharing, scroll
restoration and the route transition; its `link` goes on `BasaltProvider` once, so every link prop
(`StatCard href`, `CardAction`, `col.entity`) navigates through the router with no document load.
`createQueryClient` is the one `QueryClient` the router context carries. The pending, error and
not-found components are yours; a router with no pending component never shows pending, and
`doctor` check 12 fails on it. What the entry imports is first-load weight: `Page` and `PageBar` from
`basalt-ui/page` are about 80 kB gzip and `EmptyState` alone about 8, so the pending screen imports
nothing from the package and the other two load lazily. `Register` is what types `defineNav`, `navTarget` and every
`<Link to>`.

<!-- readme-check: skip init writes this route and the nav it imports; the template is tested with the CLI -->

```tsx
// src/routes/_app.tsx — the frame every signed-in page renders in
import { Outlet, createFileRoute } from '@tanstack/react-router'
import { AppShell } from 'basalt-ui/shell'
import { NAV } from '../lib/nav'

export const Route = createFileRoute('/_app')({ component: AppLayout })

function AppLayout() {
  return (
    <AppShell nav={NAV} brand={{ name: 'MyApp' }}>
      <Outlet />
    </AppShell>
  )
}
```

<!-- readme-check: skip defineNav is typed by the app's Register, which init's router scaffold declares -->

```tsx
// src/lib/nav.tsx — the app's ONE navigation declaration; keep it a leaf module
import { linkOptions } from '@tanstack/react-router'
import { defineNav } from 'basalt-ui/router'

export const NAV = defineNav({
  sections: [
    {
      id: 'main',
      label: 'Main',
      items: [{ id: 'home', label: 'Home', link: linkOptions({ to: '/' }) }],
    },
  ],
})
```

`AppShell` derives the rail, the phone section bar and the breadcrumb from `NAV`. A route outside `_app`
(a sign-in page) renders with no shell. Pages compose `basalt-ui/page`, `basalt-ui/cards`,
`basalt-ui/table` and `basalt-ui/controls`; read `node_modules/basalt-ui/docs/<name>.md` before
guessing an import or a prop.

```ts
// vite.config.ts — the router plugin goes first: it writes routeTree.gen before React sees it
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { basalt } from 'basalt-ui/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    basalt(),
  ],
})
```

```css
/* src/index.css */
@import 'basalt-ui/tailwind.css';
@import './tokens.css';
@import '../.basalt/sources.css';
```

`./tokens.css` is the app's own `tokens:css --out` output; it follows `tailwind.css` so a retune
wins. Without a retune, leave the line out. `tokens:css --surfaces bright` is the retune for an app
whose frame, page and wells must stand apart.

`basalt()` is the plugin half of the setup: the missing-peer and stale-seed build gates, eject
aliases, `.basalt/sources.css` (the `@source` lines Tailwind scans), and the document head. Options
and failure messages: `docs/vite.md`.

```json
// package.json scripts — doctor check 5 fails until something runs the lint verb
"lint": "basalt-ui lint"
```

> **Local consumption (sibling checkouts).** Developing against an unpublished / `file:`-linked
> basalt-ui from a sibling repo? Build `dist/` first — `bunx basalt-ui` always resolves
> `bin/basalt-ui.mjs` → `dist/cli/index.js`. And in a monorepo, add `basalt-ui` as a **root**
> devDependency (not only a leaf-workspace dep) so its bin hoists into the root
> `node_modules/.bin` — otherwise `bunx basalt-ui` silently resolves the stale published package
> from npm instead of your local checkout.

**No `'use client'` directive ships anywhere in the package.** A Next.js App Router consumer wraps
the provider in its own client file and renders that from a server layout — basalt stays
framework-agnostic and does not guess at the boundary.

---

## Compose a page

`node_modules/basalt-ui/docs/` holds one page per documented export. For a dashboard page read these first, in this order:

1. [`page`](docs/page.md): the root every route returns; it owns the gutter.
2. [`stat-group`](docs/stat-group.md) and [`stat-card`](docs/stat-card.md): the strip of headline figures.
3. [`chart-card`](docs/chart-card.md) and [`cartesian-chart`](docs/cartesian-chart.md): a chart in its card.
4. [`data-table`](docs/data-table.md): the records under the chart.
5. [`section`](docs/section.md): a titled group with its own `controls` slot.

The card props are typed by five shared types, each with its own page: [`delta`](docs/delta.md), [`verdict`](docs/verdict.md), [`empty`](docs/empty.md), [`foot-facts`](docs/foot-facts.md) and [`fact`](docs/fact.md). Read them before the `.d.ts` files.

---

## Configuration (the manifest)

`init` writes `.basalt/manifest.json` from your actual layout, and everything derives from it — the
lint and stylelint scan, the rule `paths:`. It holds the profile, the declared
`roots` (each with its own profile, so one repo can hold an app and a site), the `tokens:css` outputs and the
sha256 of every managed file; `init` and `sync` write it, and `init --root <path>` declares a root:

```json
// .basalt/manifest.json — an excerpt; commit it
{
  "profile": "app",
  "roots": { "apps/web/src": "app" }
}
```

`package.json` carries no `basalt` key for this. The optional one holds what a layout needs declared:
`app` (the Vite app of a workspace), `sibling` and `shell`, and the `seriesModulePath` and `aiMajorSkewReason` the CLI reads there.

`doctor` check 5 fails loudly (instead of a false `✓`) when the configured roots resolve to zero
files for the v3 lint and stylelint scans. Each root's **parent** also contributes its `index.html`
and its `public/` tree — the Vite layout `basalt()` assumes. The keys of the 2.x text guard
(`exempt`, `include`, `profile`, `severity`, `exemptRules`, `spacingSteps`, `forbiddenAccents`,
`rawRadius` and the per-kind switches) are gone with `check-theme`; `MIGRATING.md` lists the row.

A root is declared once and kept: `init` without `--root` reuses the recorded roots, and an install
that still has the 2.x `"basalt": { "roots": [...] }` in `package.json` has them read from it once, when
`init` writes the manifest. A layout the roots do not cover is not drift: `roots` being a subset is the normal
case in a monorepo.

**The escape hatch is a native oxlint directive that names the rule and ends in a reason:**

```text
// oxlint-disable-next-line basalt/<id> -- <why>
```

A directive without `-- <why>` is itself a finding (`basalt/waiver-needs-reason`), and an unknown id
waives nothing. The 2.x `theme-allow` and `theme-allow-file` annotations are inert: no rule reads them.

**Waivers and seams are recorded, not capped.** `basalt-ui lint --stats` writes `.basalt/record.txt`: one
line per waived rule (rule, file, reason) and one per seam use (kind, file), meaning an own cell, custom
marks or series, frame content of your own, a card frame built by hand from the card parts, a custom field,
a filter slot, a custom shell entry, a declared control kind (`defineControlKind`), a control registered on `createAppForm`, or a `Tree` row's own `icon`,
`badge` or `trailing` function. Commit
it. `sync --check` and `doctor` fail while it is stale, so a new one is a line in the pull request's diff.
The one ceiling left in `.basalt/budget.json` is the eject count.

**An app with screens of its own adopts with a baseline.** `basalt-ui lint --baseline` writes
`.basalt/baseline.json` once: today's findings, counted per file and rule. Lint and the edit hook then
report only what goes above a count, `lint --stats` lowers it, and a full lint fails while it holds more
than is left. A file that moved keeps its counts with `lint --stats --rename <old>=<new>`.

### Consumer-series extensibility

App-specific series colors live in the consumer, authored once in the app's `basalt.tokens.ts`. `init` seeds it at `bridge` and above (`--extra <file>` at `tokens` and `site`), emits `basalt.tokens.css` from it with `tokens:css --extra`, and imports that sheet in the stylesheet entry. The file is import-free, the one place raw color is written, and a pair is `{ light, dark }`:

```ts
// src/basalt.tokens.ts
export default {
  series: {
    app: {
      sessions: { light: '#4f78a4', dark: '#7099c4' },
      churn: { light: '#c23030', dark: '#f08c8c' },
    },
  },
} as const
```

Both uses read that one file:

```ts
import { groupTokens } from 'basalt-ui/tokens'
import tokens from './basalt.tokens'

// A chart series takes the pair as its `color`
const series = [
  {
    mark: 'line',
    key: 'sessions',
    label: 'Sessions',
    color: tokens.series.app.sessions,
    y: (d: Row) => d.sessions,
  },
]

// An HTML mark (a Meter, a track div, a dot) takes the variable the sheet declares
export const colors = groupTokens('app', tokens.series.app)
// colors.sessions → 'var(--basalt-app-sessions)'
```

After an edit, regenerate the sheet: `basalt-ui tokens:css --extra src/basalt.tokens.ts --out src/basalt.tokens.css` (`doctor` re-runs it with `--check` for every row of the manifest). The pair's keys are typed by the import of `basalt.tokens.ts` itself; nothing is registered. `vars: { <name>: '<css value>' }` beside `series` emits `--basalt-<name>` once on `:root`. A ramp entry (`{ hue: 'blue', light: 3, dark: 4 }`) gives the variable only; a chart needs a literal pair.

`tokens:css --extra` is the one route. `buildPaletteCss({ groups })` is internal: it emits the same variables at runtime for a build with no CLI, and is not documented for an app. A chart series `key` is the data's own name, never a registered type.

Every `defineX` factory is const-generic and exact-keyed — the return type mirrors the literal input shape, so `tsc` catches stale keys.

---

## Adapter batteries

The batteries extend the core. Their engines ship with the package; a battery asks for a peer only where
your app writes against one.

### `./charts` — TanStack Charts

`./charts` is framework-free (see [Framework-free boundary](#framework-free-boundary) above) but not
dependency-free: it runs on `@tanstack/charts`, `d3-scale` and `d3-hierarchy`, which ship with the package. visx is
gone: no dependency, peer or re-export.

`CartesianChart` is the entry point: it compiles one engine definition and owns the measured
margins, both y domains, the x scale, the grid, zones, the page-shared cursor, the crosshair,
keyboard focus, the legend and the derived tooltip, so a chart supplies its `series` and returns
only marks. `label` is required. The x scale follows the value `x` returns: a `Date` is a
proportional time axis, a `number` is linear, a `string` is a point (lines) or band (bars) scale.
Marks come straight from `@tanstack/charts/*` subpaths (`basalt/import-boundary` bans the engine's
react entry); `basalt-ui/charts` re-exports none, and tokens live in `basalt-ui/tokens` and
formatting in `useFormat` from `basalt-ui`.

```tsx
import { useFormat } from 'basalt-ui'
import { CartesianChart } from 'basalt-ui/charts'
import tokens from './basalt.tokens'

export const Sessions = () => {
  const f = useFormat()
  return (
    <CartesianChart
      label="Sessions"
      data={rows}
      x={{ value: (d) => d.date }}
      series={[
        {
          mark: 'line',
          key: 'sessions',
          label: 'Sessions',
          color: tokens.series.app.sessions,
          y: (d) => d.sessions,
        },
      ]}
      y={{ format: (v) => f.number(v, { digits: 0 }) }}
      height={260}
    />
  )
}
```

Shipped kinds are that same composition, pre-wired: `Lines` (n series, `area`, `thresholds`, zones,
reference lines, `y2`) and `Bars` (stacked, grouped or normalised, ± bars, overlay lines), plus `BandStrip`,
`Heatmap`, `Treemap` (tiles sized by a value), `Sankey` (flows between stages), `Waffle` (parts of a total as countable cells), `Gauge` (one value on a ring with named bands), `Scatter` (named points on two numeric axes), `IntervalTrack` (rows of spans over time), `Waterfall` (signed steps on a running total),
`RangeNavigator` (a window over a long history) and `Sparkline`. The
[`MIGRATING.md`](./MIGRATING.md) § 3.0.0 lists every removed or renamed chart export.

Charts share a cursor with no provider (`cursorGroup="…"` isolates one; `chartCursor(group?)` reads
it for app code), and only the chart under the pointer or keyboard focus shows a tooltip
(`tooltip.onFollow` opts a follower in); a follower still draws the leader's focus and cursor-value dots at the shared x. `x` ticks are `xTicks` (a count or the values) and
collision is the engine's `tickLabels.thin`; labels never rotate.

### `./table` — TanStack Table

```tsx
import { DataTable, col, useDataTable } from 'basalt-ui/table'

const c = col<Row>()
const columns = [c.text('name'), c.number('amount')]

function Orders({ rows }: { rows: readonly Row[] }) {
  const table = useDataTable({
    id: 'orders',
    label: 'Orders',
    columns,
    data: rows,
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
  })
  return <DataTable table={table} />
}
```

Columns come from the kind constructors, never a raw column; a client table has no `rowCount`, a
server table has a `rowCount` or a `cursor`, never both. View state persists through a `ViewStore`.
The per-part references are in `docs/data-table.md`, `docs/use-data-table.md` and `docs/table.md`.

### `./content` — markdown

`react-markdown`, `remark-gfm`, `rehype-sanitize` and `remend` ship with the package and are imported
statically: the first server render, the client render and the hydrate produce the same sanitized tree. `Markdown` is the package's **only** markdown
renderer — it backs long-form content and AI chat alike:

```tsx
import { Markdown } from 'basalt-ui/content'

// Model or third-party text: no images (alt text only), links limited to same-origin, https:,
// mailto: and tel:, and neither `sanitize` nor `rehypePlugins` is accepted.
export const Reply = () => (
  <Markdown contentTrust="untrusted" streaming>
    {part.text}
  </Markdown>
)

// Text you author: opt in to extra tags/attributes (additions to a fixed policy that runs last).
export const Note = () => (
  <Markdown contentTrust="trusted" sanitize={{ allowTags: ['details'] }}>
    {note}
  </Markdown>
)
```

`contentTrust` is required and has no default. `streaming` is a rendering mode only — it says the
text is still arriving, not who wrote it; a finished agent message is settled and still untrusted.
A missing or unknown `contentTrust` renders as untrusted. `images="same-origin"` on the untrusted
arm admits relative image sources; `images={{ hosts: ['images.example.com', '*.cdn.example.com'] }}`
also admits `https:` sources on those hosts. `components` (your element parts) and `remarkPlugins`
work on both arms; a refused image reaches your `img` part without `src`, its URL in
`data-blocked-src`, and an own `img` part passes on the `referrerPolicy` it receives. Styling goes on a wrapper element: the root is
`data-slot="markdown"` and takes no `className`.

### `./vite` — PWA / head metadata (optional peer)

`basalt()` (see [Wire the runtime](#wire-the-runtime) above) needs no install by default.
`app.serviceWorker` is off unless you opt in. `'shell'` needs nothing: it emits and registers a worker
that serves the page and the built assets offline and never touches `/api`. Only the workbox form
(`true` or an object) has an optional peer:

```bash
bun add -D vite-plugin-pwa workbox-build workbox-window   # only for serviceWorker: true or an object
```

Without the peer installed, `serviceWorker: true` degrades to a one-line console warning (no
service worker, no crash) — everything else (theme-color meta, the pre-paint theme script,
`site.webmanifest`, favicon/apple-touch-icon links, OG/Twitter defaults) works with zero extra
dependencies.

`icons` takes `false | { dir?: string } | readonly BasaltAppIcon[]`. The array form names the icons
the app actually has, with the manifest's own field names (`src`, `sizes`, `type`, `purpose`) plus
an optional `rel` — every entry becomes a manifest icon, and only an entry naming a `rel` reaches
the head. `icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }]` is a complete,
installable icon set for a single-page app. An empty array reads as `false`; `{ dir }` and the
default are byte-identical to what they always emitted. Full doctrine and plugin ordering: `agent/skills/basalt-app/SKILL.md`; the `icons` option: `docs/vite.md`.

---

## Type seam (`BasaltRegister`)

`BasaltRegister` is the single declaration-merge interface consumers augment to register their app-specific shapes for exact-keyed typing. It follows the same pattern as TanStack Router's `Register` interface — augment once per concern in the concern's own file, and every battery that reads the slot gets narrow types automatically.

```ts
// src/lib/notifications.ts — augment the notifications slot
import type {} from 'basalt-ui'

declare module 'basalt-ui' {
  interface BasaltRegister {
    notifications: { deploy: { sha: string } }
  }
}
```

Current slot: `notifications` (the kinds `notify` accepts beyond the four it ships). An un-augmented slot defaults to a never-keyed `{}` — augment only the slots you use. There is no series slot: a series color is the pair from `basalt.tokens.ts`.

---

## CLI

`basalt-ui help` prints full usage (every subcommand also takes `--help`/`-h`); `AGENTS.md` at the
install directory is the machine-readable companion. Run the **local bin, not `bunx`** —
`./node_modules/.bin/basalt-ui` or a `package.json` script; `bunx` can silently run a cached version
you've upgraded away from. That includes `init`: install the package first.

## Toolchain

- **Lint**: oxlint (NOT ESLint / Biome)
- **Format**: oxfmt (NOT Prettier / Biome)
- **Runtime**: Bun
- **TypeScript**: strict mode throughout; the types compile on 5.9 and 7, and `init` gives a new app 7
- **Tarball ships `src/`** alongside `dist/` — go-to-definition lands in real source, not compiled output

The `./configs/*` export gives consumer apps raw presets to `extends` or copy by hand. The oxlint
presets are generated per profile — `oxlint-app.json`, `oxlint-parts.json`, `oxlint-bridge.json`, `oxlint-site.json` — and
load `basalt-ui/lint`; `basalt-ui init` and `sync` place the one your profile takes:

```json
// .oxlintrc.json
{ "extends": ["./node_modules/basalt-ui/configs/oxlint-app.json"] }
```

An `extends` line carries rules, never `settings`. In an install `init` made, `basalt-ui sync` writes the
preset's into this file; a hand-wired config copies the preset's `settings` itself.

`tsconfig.json` `extends` resolves the SAME way, through package exports (`bundler`
`moduleResolution`, CI-verified by `scripts/pack-test.sh`) — three raw presets, `base` (the shared
strict flags), `react-app` (`base` + DOM/JSX libs) and `node` (`base` + Node types):

```json
{ "extends": "basalt-ui/configs/tsconfig.react-app.json" }
```

`tsc` checks every file in the program with the program's options, so a workspace package imported from source is checked under the preset's flags and no compiler option excludes it. Give each package its own tsconfig and link them with TS project references (`references` + `composite: true`), or consume the package's built `.d.ts`.

`.oxfmtrc.json` has no `extends` of its own — copy `configs/oxfmt.json` verbatim. `basalt-ui init`
adds the `ignorePatterns` for the managed paths to an existing file and writes a new one when none exists (beside an `oxfmt.config.ts` it prints the lines to add instead);
a sibling app's new file copies the repo root's formatter settings (not its `ignorePatterns`).

---

## `basalt-ui sync` in CI

Wire the drift gate to catch doctrine falling behind after a basalt-ui upgrade. **The local bin,
never `bunx`** — `init` does not write the workflow; add this step to your own:

```yaml
# .github/workflows/check.yml
- run: ./node_modules/.bin/basalt-ui sync --check
```

`sync --check` is the worst command to run from a stale `bunx` cache: it compares the consumer's
files against the **cached CLI's own** shipped doctrine, so it passes while the install has drifted.
Three consumer repos hand-corrected this exact line, and this snippet used to talk the next reader
straight back into it.

---

## Requirements

Peers by class are listed under [Install](#1-install); exact ranges of peers and engines are in
`packages/basalt-ui/package.json`.

---

## License

Apache 2.0 — use freely, modify as needed, keep attribution.
