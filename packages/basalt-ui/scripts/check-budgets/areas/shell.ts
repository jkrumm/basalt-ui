/**
 * Area: shell — the `./shell` subpath, G2 freeze, plus the authored-file line budget of every G2 v3
 * path. `./shell` has its own export-surface shard, a drift detector the cross-subpath gates skip (see
 * `readGatedSurface`); its value symbols are counted from `src/shell/index.ts` by the bundler's own
 * export scan, types erased.
 * Byte seeds are the first complete build plus 5 percent, rounded up to 0.5 KB (quality-contract
 * section 6), ratcheted down only; the palette row is the marginal cost of `CommandPalette` and
 * `defineCommands` over the same shell without them.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { PKG_ROOT, walkFiles } from '../lib'
import type { Raises, RowDef } from '../lib'
import { measureSource, reExportAll, reExportNamed } from '../ui-bundle'

const SRC = join(PKG_ROOT, 'src')

const PALETTE = [
  reExportNamed('shell/commands/command-palette', ['CommandPalette']),
  reExportNamed('shell/commands/define-commands', ['defineCommands']),
].join('\n')
const SHELL_WITHOUT_PALETTE = [
  reExportNamed('shell/app-shell', ['AppShell']),
  reExportNamed('shell/menu-template', ['toMenuTemplate']),
  reExportNamed('shell/chrome', ['useWindowChrome']),
].join('\n')

function shellSymbols(): number {
  const source = readFileSync(join(SRC, 'shell/index.ts'), 'utf8')
  return new Bun.Transpiler({ loader: 'ts' }).scan(source).exports.length
}

/** The v3 authored files of the G2 layers; the 2.x files stay out until the GA cleanup. */
const V3_PATHS: readonly RegExp[] = [
  /^page\//,
  /^shell\/(core|parts|commands)\//,
  /^shell\/(app-shell|chrome|menu-template)[^/]*$/,
  /^router\//,
  /^content\/(markdown|sanitize|block-split|code-block|fences|mermaid|headings)[^/]*$/,
]

/** Source, not tests, declarations or goldens. */
const AUTHORED = /\.(ts|tsx)$/
const NOT_AUTHORED = /\.(test|d)\.(ts|tsx)$|\.test-support\.tsx$/

function largestAuthoredFile(): { value: number; detail: readonly string[] } {
  const src = join(SRC, '')
  const sized = walkFiles(src, AUTHORED)
    .map((path) => path.slice(src.length + 1))
    .filter((rel) => !NOT_AUTHORED.test(rel) && V3_PATHS.some((p) => p.test(rel)))
    .map((rel) => {
      const text = readFileSync(join(src, rel), 'utf8')
      return { rel, lines: text.length === 0 ? 0 : text.split('\n').length }
    })
    .toSorted((a, b) => b.lines - a.lines)
  const top = sized[0]
  return { value: top?.lines ?? 0, detail: sized.slice(0, 3).map((s) => `${s.rel}: ${s.lines}`) }
}

export const rows: readonly RowDef[] = [
  {
    id: 'shell-symbols',
    order: 460,
    label: 'public value symbols, ./shell (exact, src/shell/index.ts)',
    // 5 -> 6 (Issue 3754): `useHotkey`, the door an app binds its own keys through.
    ceiling: 6,
    measure: shellSymbols,
  },
  {
    id: 'shell-subpath',
    order: 461,
    label: 'shell, whole barrel (gzip B minus base0, src/shell, peers bundled)',
    // 129009 B measured; 142851 B with `@tanstack/react-hotkeys` bundled (Issue 2570); 143529 B with the work surface (Issue 2851);
    // 143778 B with the group scope every shell control reads and the popups reset (Issue 2853).
    // 143900 -> 144400 (Issue 2940): 144069 B measured; the Dialog sizes, header actions and wash backdrop.
    // 144400 -> 146600 (Issue 2939): 146457 B measured; the panel anatomy the Dock and the aside draw and the Dock's dragged width.
    // 146600 -> 161800 (Issue 3106): 161405 B measured; the workspace switcher (menu radios, avatar), the Favorites section (`SortableList`) and the rail's width handle.
    // 161800 -> 169000 (Issue 3102): 168504 B measured; the palette draws its rows and group headers through the list engine.
    // 169000 -> 181000 (Issue 3205): 180751 B measured; the two phone nav trial variants and the palette's phone sheet, lazy chunks this row counts and an app loads only when a variant is picked.
    // 181000 -> 185000 (Issue 3206): 184567 B measured; the shell's keyboard inset, the More surface's Sheet with Base UI's VirtualKeyboardProvider, a grabber and snap points.
    // 185000 -> 182700 (Issue 3246): 182572 B measured; the section bar with its short drawer is the default and its tray variant is gone, so the raises of Issue 3205 ratchet back to what remains.
    // 182700 -> 185300 (Issue 3207): 184958 B measured; the palette and the shell pickers present as a sheet on a phone.
    // 185300 -> 187200 (Issue 3262): 186793 B measured; the palette's record sources (search, recents, actions) and the record step commands.
    // 187200 -> 188000 (Issue 3292): 187737 B measured; the breadcrumb trail builder and its strip renderer.
    // 188000 -> 188800 (Issue 3297): 188624 B measured; the sheet's fit before paint and the Peek drawer presentation the shell's pickers reach.
    // 188800 -> 189300 (Issue 3486): 189102 B measured; the drag auto-scroll loop every drag engine registration starts, which the shell's Favorites list reaches.
    // 189300 -> 190900 (Issue 3491): 190651 B measured; the live row actions in the palette and the shortcut list, the palette's exclusive hotkey scope and per-platform key glyphs.
    // 190900 -> 193300 (Issue 3616): 192839 B measured on the declared @tanstack/react-hotkeys 0.27.4; the section column with its typed footer, the top layout's nav row and tools, and the crumb's built path for a route-target parent.
    // 193300 -> 201200 (Issue 3649): 201070 B measured; nav items, favorites and the header kebab open a menu, its popup a lazy chunk this row counts.
    // 201200 -> 201500 (Issue 3804): 201360 B measured; the mounted rail and top nav assert two lit attention badges through createRailProjector, so the assertion reaches the bundle.
    // 201500 -> 201600 (Issue 3745): 201535 B measured; the shell mounts Sheet and Dialog, which own the dirty-form leave guard with its AlertDialog confirm.
    ceiling: 201600,
    measure: () => measureSource(reExportAll({ shell: 'shell/index' })),
  },
  {
    id: 'shell-palette-marginal',
    order: 462,
    label:
      'shell palette marginal: CommandPalette + defineCommands over the shell without them (gzip B)',
    // 19905 B measured (the palette's dialog, kbd and rank closure). The shell-i8 acceptance read 2.0 KB;
    // this build does not, so the seed is the measurement and the 2.0 KB is the target it ratchets toward.
    // 30983 B with the hotkeys library, which only the palette binds through (Issue 2570).
    // 31500 -> 31700 (Issue 3106): 31514 B measured; the shell it is measured over grew.
    // 31700 -> 39200 (Issue 3102): 38670 B measured; the list engine's rows, group headers and state rows.
    // 39200 -> 43500 (Issue 3205): 43289 B measured; the palette opens as a bottom sheet on a phone under a trial nav, a lazy chunk this row counts (inline it cost 13 KB more in every page's palette island, astro-matrix.json).
    // 43500 -> 43800 (Issue 3246): 43736 B measured; the shell it is measured over lost the tray variant, so the palette's phone sheet is a larger share of the difference.
    // 43800 -> 43900 (Issue 3491): 43855 B measured; the palette and the shortcut list read one runnable list with the live row actions.
    // 43900 -> 44000 (Issue 3650): 43954 B measured; the message catalog the palette reads grew by the chart card's expand, close and CSV strings.
    ceiling: 44000,
    measure: async () =>
      (await measureSource(`${SHELL_WITHOUT_PALETTE}\n${PALETTE}`)) -
      (await measureSource(SHELL_WITHOUT_PALETTE)),
  },
  {
    id: 'g2-largest-file-lines',
    order: 463,
    label: 'largest authored file, G2 v3 paths (lines; page, shell, router, content)',
    // 750 lines measured (router/controls/define.ts; shell/core/mobile-projection.ts is 522). The target
    // is 500: splitting those two files is a src change this freeze does not make.
    // 795 -> 796 (reach-guidance): the one `@instead` doc line of defineControls in router/controls/define.ts, which `parts --json` serves.
    ceiling: 796,
    measure: largestAuthoredFile,
  },
]

export const raises: Raises = {
  'shell-symbols': [
    {
      from: 5,
      to: 6,
      consumer:
        'plan row rc-panels (Issue 3754): apps import useHotkey from basalt-ui/shell and import-boundary refuses the engine; apps/playground/src/routes/kit/overlays.tsx binds it',
      repo: 'basalt-ui',
    },
  ],
  'g2-largest-file-lines': [
    {
      from: 795,
      to: 796,
      consumer:
        'the same agent: `parts --json` serves the instead line of defineControls (reach-guidance)',
      repo: 'basalt-ui',
    },
    {
      from: 790,
      to: 795,
      consumer:
        "the field handle's `useHref()` (plan row ga-typed-nav, Issue 3202), so `InnerNav` and with it `basalt-ui/page` import no router; the hook body lives in `router/controls/href.ts`, and `define.ts` keeps only its type and one binding line",
      repo: 'basalt-ui',
    },
  ],
  'shell-subpath': [
    {
      from: 201500,
      to: 201600,
      consumer:
        'Issue 3745 (reach-controls): the shell mounts Sheet and Dialog, which own the dirty-form leave guard with its AlertDialog confirm',
      repo: 'basalt-ui',
    },
    {
      from: 201200,
      to: 201500,
      consumer:
        'Issue 3804: the mounted rail and top nav assert one lit attention badge in the dev build (the assertion the shipped page rule names), through the projector they already draw',
      repo: 'basalt-ui',
    },
    {
      from: 193300,
      to: 201200,
      consumer:
        "plan row rc-context-menus (Issue 3649, the owner's voice note of 2026-11-29): right-click, long press and the menu key open our menu on every object of the app, with its actions and the standard items built by one helper",
      repo: 'basalt-ui',
    },
    {
      from: 190900,
      to: 193300,
      consumer:
        'plan row reach-shell (Issue 3616): a nav item with `sections` opens a second nav column beside the rail with a typed footer, and `layout="top"` draws the same `defineNav` in the header; the playground Forms stop and the /kit/top-layout page use them',
      repo: 'basalt-ui',
    },
    {
      from: 189300,
      to: 190900,
      consumer:
        'plan row rc-actions (Issue 3491, Spec artifact_01a2275f): one Action shape for the row menu, the card menu, the bulk bar, the palette and the chord; a table row action shows in its "..." and right-click menus with its chord and runs from the palette and the chord on the row the reader is on',
      repo: 'basalt-ui',
    },
    {
      from: 188800,
      to: 189300,
      consumer:
        'a drag near the edge of a scroll area or the window scrolls it (Issue 3486): the frame loop and the edge ramp in `ui/drag-auto-scroll`, started once with the drag engine, so `SortableList` and `Board` reorder past the fold',
      repo: 'basalt-ui',
    },
    {
      from: 188000,
      to: 188800,
      consumer:
        'the record drawer and the one-motion sheet (owner direction 2026-11-25, Issue 3297): a sheet fits its content before paint and keeps its height on the way out, a modeless drawer with a third snap, and the Peek drawer presentation for the table detail host',
      repo: 'basalt-ui',
    },
    {
      from: 187200,
      to: 188000,
      consumer:
        "the owner's shell frame review (2026-11-25, Issue 3292): the breadcrumb strip on the frame's top row shows every ancestor of a nested route, from the nav and the route tree, each a link joined by the separator",
      repo: 'basalt-ui',
    },
    {
      from: 185300,
      to: 187200,
      consumer:
        'the typed seams before the 3.0 freeze (plan row ga-seams, Issue 3262): Accordee-grade record search in the palette (PaletteSource rows, recents, actions), a routed record page that steps its list with k and j, and table layouts an app adds as specs',
      repo: 'basalt-ui',
    },
    {
      from: 182700,
      to: 185300,
      consumer:
        'the mobile overlays (owner direction 2026-11-24, Issue 3207): the command palette and the shell pickers present as a bottom Sheet on a phone through one presenter; the sheet is a lazy chunk this row counts and an app loads only on the first phone open',
      repo: 'basalt-ui',
    },
    {
      from: 169000,
      to: 181000,
      consumer:
        'the phone nav trial the owner judges on his phone (Issue 3205): a bar of nav sections with a tray (A) or a short drawer (B), and More sliding the app aside to reveal the rail, behind one seam, loaded with lazy() only when the playground picks one; the variant he does not pick is deleted after his answer and this row ratchets back',
      repo: 'basalt-ui',
    },
    {
      from: 181000,
      to: 185000,
      consumer:
        'the mobile foundation (owner direction 2026-11-24, Issue 3206): a bottom Sheet with a grabber, snap points and the Base UI VirtualKeyboardProvider that lifts a form above the software keyboard, a shell keyboard inset and pressed styles on touch',
      repo: 'basalt-ui',
    },
    {
      from: 161800,
      to: 169000,
      consumer:
        'one list engine behind Select, Combobox and the command palette (plan row bench-list-engine, Issue 3102): groups as data, the rich option row with an avatar, a loader with loading, empty and error rows, a create row, and a searchable Select on Base UI Combobox; the mention list and the model picker of bench-chat-parts draw it',
      repo: 'basalt-ui',
    },
    {
      from: 146600,
      to: 161800,
      consumer:
        "the benchmark against Accordee (owner direction 2026-11-21, docs/v3/issues/bench/README.md, plan row bench-shell-nav, Issue 3106): a workspace switcher in the brand zone, a Favorites rail section the reader fills from a record's star and reorders (SortableList), and a rail the reader resizes",
      repo: 'basalt-ui',
    },
    {
      from: 144400,
      to: 146600,
      consumer:
        'the benchmark against Accordee (owner direction 2026-11-21, docs/v3/issues/bench/README.md decision 6): one panel anatomy for Peek, Dock, PageAside and a right Sheet, each resizable with the width remembered, and a record that opens as a side panel, a window or the page, with previous and next (Issue 2939)',
      repo: 'basalt-ui',
    },
    {
      from: 143900,
      to: 144400,
      consumer:
        'the wizard dialog (Issue 2940): `Dialog` gains the `wide` and `split` sizes, a header meta line and typed actions, and the overlay host forwards the sizes',
      repo: 'basalt-ui',
    },
    {
      from: 143600,
      to: 143900,
      consumer:
        "the shell's controls in a ButtonGroup or ControlGroup (plan row bench-control-groups, Issue 2853): each control reads the group's size and variant, and the shell's menus and sheets reset it so a portal does not inherit it",
      repo: 'basalt-ui',
    },
    {
      from: 143500,
      to: 143600,
      consumer:
        "the AppShell work surface (Issue 2851): the rail on the frame and one panel for the page, `frame: 'panel' | 'flush'`, and a native title bar's own header tiers",
      repo: 'basalt-ui',
    },
    {
      from: 135500,
      to: 143500,
      consumer:
        "Issue 2570 (Spec artifact_01a1f951): `./shell` binds every `defineCommands` chord through `@tanstack/react-hotkeys` 0.27.4, bundled in this row's measurement (11.5 KB gz alone, the peer's own code); FPP takes Hotkeys through basalt for its room's keys (owner note 2026-11-20)",
      repo: 'basalt-ui',
    },
  ],
  'shell-palette-marginal': [
    {
      from: 43900,
      to: 44000,
      consumer:
        'plan row reach-frame (Issue 3650, Spec artifact_01a22956): one head and typed regions under StatCard, ChartCard, DataPanel and the hand-built CardBand (a badge, subtitle facts, up to three actions with a toggle and a check menu, counted tabs, a stat strip, a chart pane, a status footer that may carry the legend), so a dashboard card is built from the shipped frame instead of a hand-written header',
      repo: 'basalt-ui',
    },
    {
      from: 43800,
      to: 43900,
      consumer:
        'plan row rc-actions (Issue 3491, Spec artifact_01a2275f): one Action shape for the row menu, the card menu, the bulk bar, the palette and the chord; a table row action shows in its "..." and right-click menus with its chord and runs from the palette and the chord on the row the reader is on',
      repo: 'basalt-ui',
    },
    {
      from: 43500,
      to: 43800,
      consumer:
        'the phone nav default (Issue 3246): the section bar with its short drawer is what every app gets, the tray variant is deleted, and the command palette still opens as a bottom sheet on a phone; the shell the marginal is measured over is smaller by the tray, so the same palette sheet reads larger',
      repo: 'basalt-ui',
    },
    {
      from: 39200,
      to: 43500,
      consumer:
        'the phone nav trial (Issue 3205): under a trial variant the command palette opens as a bottom sheet on a phone, its search field at the top above the keyboard; the sheet is a lazy chunk, which this row counts and a page loads only when it opens',
      repo: 'basalt-ui',
    },
    {
      from: 31700,
      to: 39200,
      consumer:
        'one list engine behind Select, Combobox and the command palette (plan row bench-list-engine, Issue 3102): groups as data, the rich option row with an avatar, a loader with loading, empty and error rows, a create row, and a searchable Select on Base UI Combobox; the mention list and the model picker of bench-chat-parts draw it',
      repo: 'basalt-ui',
    },
    {
      from: 31500,
      to: 31700,
      consumer:
        "the benchmark against Accordee (owner direction 2026-11-21, docs/v3/issues/bench/README.md, plan row bench-shell-nav, Issue 3106): a workspace switcher in the brand zone, a Favorites rail section the reader fills from a record's star and reorders (SortableList), and a rail the reader resizes",
      repo: 'basalt-ui',
    },
    {
      from: 21000,
      to: 31500,
      consumer:
        "Issue 2570 (Spec artifact_01a1f951): `./shell` binds every `defineCommands` chord through `@tanstack/react-hotkeys` 0.27.4, bundled in this row's measurement (11.5 KB gz alone, the peer's own code); FPP takes Hotkeys through basalt for its room's keys (owner note 2026-11-20)",
      repo: 'basalt-ui',
    },
  ],
}
