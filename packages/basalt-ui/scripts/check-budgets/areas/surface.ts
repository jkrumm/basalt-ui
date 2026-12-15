/**
 * Area: surface — the public API's size. Value symbols outside `./charts`, barrel type exports,
 * published subpaths. (docs/V2-SPEC.md § 1: 140 public value symbols = 92 non-chart + § 9's chart
 * allowance of 48.) A ceiling falls to its target in the commit that lands the work.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { CHART_SUBPATH } from '../../surface-gates'
import { isEjectPath, subpathFamilies } from '../../export-keys'
import type { Manifest, Surface } from '../../surface-gates'
import { PKG_ROOT, Unmeasured, readGatedSurface, readManifest } from '../lib'
import type { RowDef } from '../lib'

/** Value exports of every subpath except `./charts`, which is budgeted apart. */
function nonChartSymbols(surface: Surface): number {
  return Object.entries(surface)
    .filter(([subpath]) => subpath !== CHART_SUBPATH)
    .reduce((sum, [, names]) => sum + names.length, 0)
}

/**
 * Non-chart barrel type exports: names in `export type { … }` / `export { type X }` clauses of each
 * non-chart subpath's source entry. Counted from source so it needs no build; unmeasured when an
 * entry is missing (a half-moved tree cannot vouch for the number).
 */
function barrelTypeExports(manifest: Manifest): number {
  let total = 0
  for (const [subpath, target] of Object.entries(manifest.exports ?? {})) {
    const js = typeof target === 'object' && target !== null ? target.import : undefined
    // A wildcard entry (`./ui/*`) has no single barrel to count types from, and `./shell` is the 2.x
    // shell barrel the root already re-exports (counted there) until the v3 shell swaps it.
    if (
      js === undefined ||
      js.includes('*') ||
      isEjectPath(subpath) ||
      subpath === CHART_SUBPATH ||
      subpath === './shell'
    ) {
      continue
    }
    const base = join(PKG_ROOT, 'src', js.replace(/^\.\/dist\//, '').replace(/\.js$/, ''))
    const entry = [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find(existsSync)
    if (entry === undefined) throw new Unmeasured(`no source entry for ${subpath}`)
    const source = readFileSync(entry, 'utf8')
    for (const m of source.matchAll(/export\s+type\s*\{([^}]*)\}/g)) {
      total += (m[1] ?? '').split(',').filter((name) => name.trim() !== '').length
    }
    for (const m of source.matchAll(/export\s*\{([^}]*)\}/g)) {
      total += (m[1] ?? '').split(',').filter((name) => /^\s*type\s/.test(name)).length
    }
  }
  return total
}

export const rows: readonly RowDef[] = [
  {
    id: 'non-chart-symbols',
    order: 10,
    label: 'public value symbols, non-chart (export-surface shards)',
    // 2.0 target 92.
    // 187 -> 189 (Issue 3745): 189 measured.
    // 200 for 193 measured (Issue 3945).
    ceiling: 200, // v3 table-ga: `TableToolbar`, `DataTableBody`, `TablePager`, `BulkBar`, `tableCodec` from `./table` (the parts `DataTable` composes, for a bespoke layout, and the bridge `field.composite` needs; argo's warden issues table and its ledger take them when `BasaltDataTable` retires, Issue 1146); v3 shell-i9: `routerDefaults`, `navTarget` from `./router` (linewatch's createBasaltRouter wiring and typed links); v3 state-4a: `useFormDraft`, `toSubmitErrors`, `FormFooter` from `./controls` (shutterflow's useFormSubmit sites and FormActions footers, argo's run-edit draft); v3 ai-i4: `defineBlock`, `defineCatalog` from `./ai` and `expectCatalog` from `./testing` (epos's `show` tool mirrors its zod schemas by hand and its contract test checks them; the catalog is the one validator between model output and render; `expectCatalog` is tooling, never in an app bundle); v3 ctl-7: `FormField` from `./controls` (shutterflow's settings forms, 19 files on `FormRow`, carry label, description and error through it; the 2.x `FormGroup` stays until its migration row lands); v3 live-4: `useConnection`, `useFreshness` from `./data` and `ConnectionIndicator`, `RefreshButton` from `./page` (software-factory console connection.ts and linewatch each hand-build a freshness chip; argo's SyncButton becomes `RefreshButton`); v3 live-3: `bindInvalidation` from `./data` (software-factory console live.ts + policy.ts + debounce.ts hand-roll this policy today); v3 ai-i3: `partView` from `./ai` (software-factory console artifact-content.tsx renders model text through raw react-markdown today; epos chat replaces assistant-ui parts at G6); v3 ai-i7: `mdxComponents` from `./page` (jkrumm.com and the docs site render authored MDX through one component map); v3 state-3: `createSyncedState` from `./data` (argo gym and epos settings each hand-roll a synced preference store; one core serves both, spike S1); v3 qa-i4: `quality` from `./testing` (shutterflow's e2e specs run its axe, overflow and focus assertions over their own route list; tooling, never in an app bundle); v3 live-2: `createChannel` (root; software-factory console live.ts, shutterflow's hub, epos and rollhook streams) and `useNow` (console now.ts); v3 live-1: `liveQuery` from `./data` (argo gym.ts and its 14 other refetchInterval sites); v3 shell-i5c: `expectShellInvariants` from `./testing` (shutterflow's invariants.spec.ts is the port source; the G2 rb and obsidian apps wire it; tooling, never in an app bundle); v3 ctl-4b: `ControlHome` and `filterSlot` from `./controls` (every composite takes its controls through `filterSlot`; `ControlHome` hosts them in an aside, a sheet or a toolbar); v3 shell-i7a: `InnerNav`, `SplitPage` from `./page` (shutterflow's 11-section settings, argo m365-explorer; both hand-build the inner sidebar today); v3 table-t2a: `DataTable`, `useDataTable` from `./table` (linewatch outage-table.tsx and its status table, the G1 consumers; the 2.x `BasaltDataTable` stays until it retires); v3 cards-4: `KanbanCard` from `./cards` (software-factory console IssueCard and its flow columns, epos board block; the 2.x `Board` retires with the dashboard barrel); v3 ctl-4: `spec` and `ControlView` from `./controls` (the data every filter and card slot is built from, and the one view that draws the override cue); v3 page-core: `Page`, `PageBar`, `PageAside`, `Section` from `./page` (argo login.tsx, agents.tsx, astro-window site-map.tsx, strength-tracker.tsx; the 2.x root `PageBar`/`PageAside`/`Section` retire with the shell and dashboard barrels); v3 qa-i3: `settled`, `installDomShims`, `SLOTS` from `./testing` (shutterflow's e2e slot selectors and its component tests, which hand-roll ResizeObserver stubs; tooling, never in an app bundle); v3 state-5: `notify` (root) and `ToastHost` (`./page`), the toast queue and its host (argo emit sites, shutterflow notifyError calls); v3 ai-i2: `CodeBlock` from `./content` (rb knot-detail page), `Prose`, `Callout`, `Toc`, `ArticleLayout` from `./page` (rb, argo slots-list, obsidian note-view; the 2.x `./content` ones retire with the legacy barrel); v3 page-kit: `PageSummary`, `CardGrid`, `QueryState`, `EmptyState`, `OverlayHost`, `defineOverlays`, `useSizeClass` from `./page` (argo and shutterflow screens; the 2.x root and `./commands` ones retire with the dashboard barrel); v3 cards-3: `StatGroup`, `StatCell`, `DataPanel` from `./cards` (linewatch StatusBar's dense stat bar, argo's strips and its 19 non-chart panels; the 2.x `StatStrip` and `ChartCard` bodies retire with the dashboard barrel); v3 cards-2: `BarList`, `EventList` from `./cards` (the ranked list and activity feed shutterflow and linewatch hand-roll; the 2.x root ones retire with the dashboard barrel); v3 table-t1a: `col` from `./table` (linewatch outage-table.tsx, the G1 DataTable consumer; the 2.x `createColumnHelper` stays until BasaltDataTable retires); v3 ctl-2: `defineControls`, `field` from `./router` (linewatch dashboard-store.ts, argo window-stores.ts; the 2.x `./state` `field` stays until the state subpath retires); v3 qa-i2: `createFormat`, `useFormat` (rb + linewatch format.ts model modules; the 2.x `./format` functions stay until the format subpath retires); v3 cards-1: `StatCard` from `./cards` (linewatch StatusBar, console; the 2.x root `StatCard` retires with the dashboard barrel); v3 state-1b: root `externalField` (the 2.x `./state` one stays until the state subpath retires); W45: `Board` (argo warden board prototype, SPEC § 6.8); W44: `EventList` (argo narratives-section + home activity feed prototype, warden item timeline; rb journal; linewatch transition timeline; SPEC § 6.7); W37: `PageSummary` (argo components/upstream/page-summary.tsx, SPEC § 6.9; UPSTREAM Waves 24-26); 2.19 (W35): `StatusDot`, `StatusVerdict` (argo warden/agents status chips; status is a dot plus a word, D28); 2.18 (W34): `Meter` (argo reading card, warden dispatch budget, usage cache hit; rb course + ingest; linewatch link vs ceiling; ledger rows 143–145, 152, 158), `BarList` (argo top projects, weatherorb factor bars; rows 146, 160); 2.14: `date`/`time`/`dateTime`/`duration` (rb + linewatch format.ts, argo walking-pad; consumer-05); `bytes`/`compact`/`delta`/`defineFormat` (linewatch + rb format.ts, argo sparkline; maturation-v2 consumer-05); 2.13: `basaltRouterOptions` (weatherorb `getRouter()`, maturation-v2 provider-01); 2.6: `externalField` (argo timer-card.tsx, row 39); was 93 for `toAgentError` (row 18); v3 state-1 wiring: `createChannel` from `./data` (the root keeps it until the teardown; software-factory console live.ts); v3 peek: `Peek` from `./page` and `usePeek` from `./router` (software-factory console: its hand-built peek panel and click host, components/kit/peek.tsx and components/peek/host.tsx; a plain click on a record link opens it beside the list); v3 dock: `Dock` from `./page` (the console's Peek pin); v3 bench-board: `Board`, `applyMove` from `./cards` (software-factory console flow columns hand-build a board; the factory console needs drag between states; Issue 2855).
    measure: () => nonChartSymbols(readGatedSurface()),
  },
  {
    id: 'barrel-types',
    order: 30,
    label: 'barrel type exports, non-chart (src entries)',
    // 2.0 target 60.
    // 261 -> 264 (Issue 3209, site header menus): `SiteNavItem`, `SiteNavMenu`, `SiteMenuEntry` from `./static` (the section and image shapes stay inline: `SiteNavMenu['menu'][number]`, `SiteMenuEntry['image']`).
    // 158 -> 162 (Issue 3106, shell nav): `FavoriteEntry`, `FavoriteInput`, `FavoritesStore`, `FavoriteToggleProps` from `./page`.
    // 162 -> 163 (Issue 3109, record page parts): `RelationshipCardProps` from `./cards` (the item, fact and strength shapes stay inline: `RelationshipCardProps['facts']`).
    // 163 -> 166 (Issue 3103, bench-calendar): `ScheduleProps`, `ScheduleEvent`, `MiniMonthLike` from `./cards`.
    // 166 -> 168 (Issue 3105, runtime theme attributes): `AccentName` from `./tokens` and `AppearanceSwitcherProps` from `./controls`.
    // 168 -> 175 (Issue 3128, bench-chat-parts): `ComposerProps`, `ComposerMessage`, `ComposerStatus`, `Mention`, `ModelPickerProps`, `TraceStep`, `MessageAction` from `./ai`.
    // 181 -> 261 (Issue 3163, ga-exports): the contract and Props types of every entry and the port types on the root.
    // 175 -> 181 (Issue 3141, bench-inbox-mail): `MailItem`, `MailListProps`, `MailMessage`, `MailThreadProps` from `./cards` and `BulkBarAction`, `BulkBarProps` from `./table` (the sender, row action and attachment shapes stay inline: `MailItem['from']`).
    // 267 -> 278 (Issue 3266, ga-site-pages): the props and row shapes of `SiteNav`, `SitePostList` and `SiteChangelog` from `./static` (`SiteNavProps`, `SiteNavGroup`, `SiteNavNode`, `SitePostListProps`, `SitePost`, `SiteChangelogProps`, `SiteRelease`, `SiteReleaseGroup`: a site maps its collection or CHANGELOG onto them) and `SiteHeadProps`, `SiteHeadAuthor`, `BasaltShikiConfig` from `./astro` (a layout types its head props and the Shiki config it passes).
    // 264 -> 267 (Issue 3230, ga-site-path): `SiteScriptOptions` from `./static` (a Start or Vite content site passes the scheme options to `siteScript()`), `AstroPart` and `IslandMessages` from `./astro` (a site reads the part table, and types the string messages an MDX island tag takes).
    // 278 -> 279 (Issue 3489, state review): `SyncedTransport` from `./data` (an app writes its transport apart from the `createSyncedState` call).
    // 279 -> 285 (Issue 3616, reach-shell): `LinkHref`, `ExternalHref`, `ExternalUrl` on the root (every link prop's type and what `externalHref` returns), `InnerNavRouteGroup`, `InnerNavRouteItem` from `./page` (a route-backed inner nav types its groups off them) and `NavColumnId` from `./router` (the keys of `AppShell columnFooter`).
    // 285 -> 289 (Issue 3613, reach-cell-seam): `CellOptions`, `CellStackProps`, `CellMetaProps`, `CellMetaItem` from `./table` (an app types an own cell it shares across tables, and a meta line it builds, off them).
    // 289 -> 307 (Issue 3650, reach-frame): the frame head and region types from `./cards` (`FrameBadge`, `FrameFacts`, `FrameFigure`, `FrameFooter`, `FootLine`, `FramePane`, `FrameStrip`, `StripStat`, `FrameTabs`, `TabsHandle`, `HeadAction`, `HeadActions`, `HeadButton`, `HeadToggle`, `HeadChecks`, `HeadCheck`, `HeadControls`, `BooleanHandle`): a page types the data it hands a frame.
    // 307 -> 312 (Issue 3712, reach-table-types): `ColumnIdOf`, `ColumnKeysOf`, `RowState`, `ColumnHeader` and `Tone` from `./table` (an app types a server endpoint's request by its columns, a row state helper, a header it builds and a tint map off them).
    // 312 -> 330 (Issue 3745): 330 measured.
    // 330 -> 331 (Issue 3930, rc-use): `ValueHandle` on the root, what `useControl(handle)` takes (an app types a hand-built handle or a reader of any handle off it).
    // 331 -> 333 (Issue 3788, reach-canvas): `ResolvedTokens`, `TokenRole` beside `useResolvedTokens`.
    // 333 -> 339 (Issue 4444): `Run`, `RunQueue`, `RunResult`, `RunTask`, `RunButtonProps`, `RunListProps` from `./page`.
    ceiling: 339, // v3 table-ga: 24 table contract types from `./table` (`TableState`, `TableRequest`, `View`, `ViewStore`, `Mode`, `Selection`, `DataTableInstance`, `TableEscape` and the rest apps type their own composites and stores with; Issue 1146); v3 ctl-7: `FormFieldProps`, `FormRowProps` from `./controls` (apps type a field wrapper and a repeated row off them); v3 live-4: `FreshnessOptions` from `./data`, `ConnectionIndicatorProps` and `RefreshButtonProps` from `./page` (apps type the `source` reader and wrap the views off them); v3 ai-i3: `MessagePart`, `PartViewOptions`, `ToolView` from `./ai` (apps type a message mapper and a tool renderer off them); v3 live-2: `Channel`, `ChannelOptions`, `ChannelState`, `Delivered`, `Envelope`, `Scheduler`, `Transport`, `Wire` (apps type a stream handler, a custom Transport such as the WebSocket adapter, and an injected clock off them); v3 live-1: `Freshness` from `./data` (apps type a shared cadence off it); v3 cards-4: `KanbanCardProps`, `ColumnRef`, `Move`, `CardChip` from `./cards` (apps type their column list and `onMove` handler off them); v3 ctl-4: `FilterSpec` from `./controls` (apps type a slot list off it); v3 state-5: `NotificationPayload` (apps type the payload they build before calling `notify`); v3 cards-3: `StatGroupProps`, `StatCellProps`, `DataPanelProps` from `./cards`; v3 cards-2: `BarListProps`, `EventListProps` from `./cards`; v3 ctl-2: `Controls`, `FieldHandle`, `SearchOf`, `RangeValue` from `./router` (linewatch types its dashboard query params and range window off them); v3 qa-i2: `BasaltMessages`, `CalendarDate`, `Format`, `Msg` (apps type their message overrides and zone-less dates off them); v3 cards-1: `StatCardProps` from `./cards`; W45: `BoardProps` (card and column shapes stay inline: `BoardProps['columns'][number]`); W44: `EventListProps` (argo/rb/linewatch read the item shape off `EventListProps['items'][number]`; it stays inline); W37: `PageSummaryProps`; 2.19 (W35): `MeterSegment`, `MeterZone`, `MeterTick` (argo types its zone/segment helpers off them, UPSTREAM § basalt friction); 2.19 (W35): `StatusDotProps`, `StatusVerdictProps` (the two status primitives); `StatStripCell`, `StatStripRow` (argo strip prototypes: garmin-health, agents, warden stat-strip.tsx; rows 147, 156); 2.18 (W34): `MeterProps`, `BarListProps` (the two W34 primitives; segment/item shapes stay inline); v3 state-1 wiring: `Transport`, `Wire` from `./data` (the channel types ship beside `createChannel`); v3 peek: `PeekProps` from `./page`, `PeekKinds`, `PeekState` from `./router` (software-factory console types its record kinds and the open record off them); v3 dock: `DockProps` from `./page`, `DockedState` from `./router`; v3 bench-board: `BoardProps` from `./cards` (column and card shapes stay inline: `BoardProps['columns'][number]`); Issue 2995 (settings grammar): `FormActionRowProps`, `FormConfirmRowProps`, `FormGroupRowProps` from `./controls` and `SettingsLayoutProps` from `./page`; Issue 3039 (saved views as tabs): `TableViewsOptions`, `TableViewsResult`, `ViewParam` from `./table` (apps bind `?view=` to their route search and pass the slots off them); Issue 3104 (flow canvas): `FlowCanvasProps`, `FlowChecklistProps` from `./cards` (column, group, row, edge and issue shapes stay inline: `FlowCanvasProps['columns'][number]`); Issue 3103 (bench-calendar): `ScheduleProps`, `ScheduleEvent`, `MiniMonthLike` from `./cards` (apps type their event rows and pass `Calendar` as the rail's mini month off them); Issue 3128 (chat parts): `ComposerProps`, `ComposerMessage`, `ComposerStatus`, `Mention`, `ModelPickerProps`, `TraceStep`, `MessageAction` from `./ai` (apps type their send handler, the mentions they resolve, a model list and the steps another runtime reports off them; the add, file and feedback shapes stay inline: `ComposerProps['add']`)
    measure: () => barrelTypeExports(readManifest()),
  },
  {
    id: 'subpaths',
    order: 40,
    label: 'published subpaths (package.json exports, the eject paths as one ./core/*)',
    // 2.0 target 15.
    // 41 for 41 measured (Issue 3945).
    // 41 -> 42 (Issue 4449): `./lint/shadcn`, the bought rules with a file's own `tv` left unread.
    ceiling: 42, // was 43: the Starlight sheet removed (Issue 7247); 43 was `./bridge.css` (Issue 4411); was 42: `./lint/shadcn` (Issue 4449); was 41: the Astro head component `./astro/SiteHead.astro` (canonical, Open Graph and article JSON-LD for a content page; Issue 3266); was 37: the MDX island tags `./astro/mdx/Chart.astro` and `./astro/mdx/DataTable.astro` (raise row below); was 35: the site profile: `./static`, `./static.css`, the Starlight sheet, `./astro`, `./astro/BasaltFonts.astro` (raise row below); was 30: `./motion` (Issue 2529, raise row below); was 29: `./form` (raise row below); was 28: `./archify.css` (raise row below); was 27: v3 teardown-peers: the count after `./format` retired with src/format (the 2.x subpaths are gone; consumers: rollhook for CSS, lint, testing; linewatch for ui, page, cards, data, router)
    measure: () => subpathFamilies(readManifest().exports ?? {}).length,
  },
]
