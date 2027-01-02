# Changelog

Every release of basalt-ui. Entries are written with each change (`bunx changie new`); this file is rebuilt by `changie merge` on release and never edited by hand.

## [3.98.0](https://github.com/jkrumm/basalt-ui/compare/v3.97.0...v3.98.0) (2027-01-02)
You can draw a new list row's label semibold with `fresh` and use the rail's `StateSign` yourself. The rail's work ring turns from green to muted ink. Flat `RowList` rows now grow to fit `detailLines` and `labelLines`, a long press that opened a context menu no longer taps on release, and Markdown twins keep table rows and inline badges.


### Added

* `basalt-ui/shell` exports `StateSign`, which draws one rail row state's sign, and a `RowList` item takes `fresh` to draw its label semibold. <!-- upstream: 14717 -->

### Changed

* The work ring of a rail row is drawn in the muted ink, not green. <!-- upstream: 14717 -->

### Fixed

* The Markdown twin of an MDX page now holds the rows of its tables and the word an inline component draws, such as a badge. <!-- upstream: 14661 -->
* `basalt-ui lint` no longer fails with ENOENT while `basalt-ui doctor` runs in the same tree: it skips the temporary file doctor seeds. <!-- upstream: 14668 -->
* The `ChangeMark` square rounds on the 5 px chip radius step, not 3 px. <!-- upstream: 14762 -->
* `basalt-ui shot detect` no longer reports a row link stretched over its row as under the 24 px hit floor. <!-- upstream: 14760 -->
* A flat `RowList` row wraps its detail to `detailLines`, and its label to a counted `labelLines` at every size, growing past its height to hold the lines. <!-- upstream: 14761 -->
* Releasing a long press held past the opening of its context menu no longer taps the item or link under the finger. <!-- upstream: 14815 -->
## [3.97.0](https://github.com/jkrumm/basalt-ui/compare/v3.96.1...v3.97.0) (2027-01-02)
Cards and code blocks now fit tight spaces better. Long code lines can wrap, a stat figure's status can show as its dot alone, one- or two-row lists are only as tall as their rows, and card titles can be links.


### Added

* `CodeBlock` takes `wrap`: a long line breaks at the box's edge instead of scrolling sideways, and the copy button covers no text. <!-- upstream: 14519 -->
* `CardBand` takes `titleHref`, so its title can be a link while the actions and menu stay separate targets. <!-- upstream: 14520 -->
* A `StatCell` `status` takes `labelHidden`, which draws the tone dot alone and keeps the word for screen readers. <!-- upstream: 14555 -->

### Changed

* Three `StatGroup` tiles with no meter, chart or rows now stand in one even row where the widest figure fits a third of the group, and one under the other where it does not, instead of one full-width tile over two. <!-- upstream: 14555 -->

### Fixed

* A `RowList` with `bodyRows="fit"` and one or two rows is as tall as its rows, not 96 px. <!-- upstream: 14555 -->
* The Markdown twin of an MDX page holds no JSX tag: a tag leaves the words its title, label, description, alt, caption or cite show, and a link stays a Markdown link. <!-- upstream: 14649 -->
## [3.96.1](https://github.com/jkrumm/basalt-ui/compare/v3.96.0...v3.96.1) (2027-01-02)

### Fixed

* `BarList` rows keep one pitch at the top of a card a grid row stretched, with the free space under the last row, instead of spreading over the card's height. <!-- upstream: 14457 -->
## [3.96.0](https://github.com/jkrumm/basalt-ui/compare/v3.95.0...v3.96.0) (2027-01-02)
A list row's leading sign can now be a button, such as a check that closes a chat without opening the row. `StaticTable` can tell screen readers which column the rows are sorted by, while your code still orders them.


### Added

* A rail list row and a flat `RowList` row can make their leading sign a button with `signAct` (icon, label, onPress): a check that closes a chat, by mouse, keyboard and a 44 px touch target, without opening the row. <!-- upstream: 14370 -->
* `StaticTable` takes `sort={{ column, direction }}` and sets `aria-sort` on that column head, so a caller that orders the rows can say how; without it the markup is unchanged. <!-- upstream: 14389 -->

### Fixed

* A card or bare `RowList` with `separator="hairline"` draws its dividers straight from end to end, no longer curved at each row's ends. <!-- upstream: 14391 -->
## [3.95.0](https://github.com/jkrumm/basalt-ui/compare/v3.94.0...v3.95.0) (2027-01-01)
`PhotoStage`'s `control.toggle()` and `control.actual()` now zoom to your `focus` point, a one-thumb `Slider` can fill from an `origin`, and `RowList` can render `bare` rows. Update flat `RowList` tests to await the rows, which now show a loading state first. A second `Escape` during zoom-to-fit now reaches your app.


### Added

* `RowList` takes `bare`: the rows alone, with no card and no head, for a host that draws its own. <!-- upstream: 14241 -->
* `Slider` takes `origin`: the ink of a one-thumb slider runs from that value to the thumb, not from `min`. <!-- upstream: 14256 -->

### Changed

* `PhotoStage`'s `control.toggle()` and `control.actual()` zoom to the point the `focus` prop returns for the current photo and bring it to the middle, with or without `keepZoom`; a click still zooms to the clicked point. <!-- upstream: 14210 -->
* A flat `RowList` (`size`) loads as its own chunk, so a card list's first load is 2.8 kB smaller (gzip); a flat list shows its loading rows until the chunk arrives, and a test awaits its rows. <!-- upstream: 14252 -->

### Fixed

* `RowList` with `bodyRows="fit"` wraps a long `value` and `valueDetail` instead of squeezing the name to a letter per line. <!-- upstream: 14241 -->
* A second Escape pressed while `PhotoStage` still zooms back to fit now reaches the app, and `control.close()` called then flies from fit. <!-- upstream: 14249 -->
## [3.94.0](https://github.com/jkrumm/basalt-ui/compare/v3.93.0...v3.94.0) (2027-01-01)
Flat RowList rows and StatGroup tiles now show long names and titles whole instead of cutting them. A RowList with `bodyRows="fit"` grows with its wrapped rows on pages that own the scroll, and `init --tauri` apps get a `release:mac` script that builds, signs, notarizes and packs a Mac app without publishing it.


### Added

* The Tauri starter has a release path: the release:mac script builds, signs, notarizes, verifies and packs a Mac app with basalt-mac-release, and publishes nothing. An app with a src-tauri/ already keeps its own. <!-- upstream: 14002 -->
* `RowList bodyRows="fit"` wraps every row whole and grows with its rows without scrolling inside, for a page that owns the scroll. <!-- upstream: 14123 -->

### Changed

* A flat RowList row shows the whole name with labelLines 'all', at every size, and grows to hold it. <!-- upstream: 14043 -->
* A tile of a StatGroup wraps a long title, subtitle and foot line instead of cutting them, at every width. <!-- upstream: 14124 -->
## [3.93.0](https://github.com/jkrumm/basalt-ui/compare/v3.92.0...v3.93.0) (2027-01-01)
A DataTable can draw the headings and counts of its groups before any row of a group loads, and the page loads a group's rows when the group opens. A Mac window in full screen no longer keeps the space for the traffic lights.


### Added

* A DataTable group takes `heads`, the groups with their counts, so a group draws before any of its rows is loaded, and `onOpen` reports each group opened so the rows load then. <!-- upstream: 13997 -->
* A Tauri app from `init --tauri` ships `src-tauri/scroll-frames.sh`, which flings a photo grid and steps through its stage in the real window and fails on missed frames, blank cells or a slow key-to-picture. <!-- upstream: 14001 -->

### Fixed

* A Mac window in full screen has no lead inset: the shell sets `--basalt-chrome-lead-inset` to 0 while the root carries `data-window-fullscreen`. <!-- upstream: 13970 -->
* A BandStrip label reads the card behind a translucent state fill, so its words keep their contrast however the fill's alpha is given. <!-- upstream: 14010 -->
* `init --tauri --native` writes the commands table in `src-tauri/README.md` already formatted, so a fresh app's format check passes. <!-- upstream: 14000 -->
## [3.92.0](https://github.com/jkrumm/basalt-ui/compare/v3.91.0...v3.92.0) (2027-01-01)
A tap on a button above a resting Composer now works on touch. The Tauri starter also begins with the basalt-config Rust standard, and narrow lists and dense week views read cleaner.


### Changed

* The Tauri starter ships the basalt-config Rust standard (lints, clippy.toml, deny.toml, toolchain, cargo config) and pins its Rust dependencies exactly; an app with a src-tauri/ already keeps its own. <!-- upstream: 13910 -->

### Fixed

* basalt-ui shot detect no longer flags a foldable nav row's expand button or overlapping events in a narrow week view. Busy day columns widen so each event stays at least 24 px wide, and their one-line clips are marked as meant. <!-- upstream: 13946 -->
* A fresh app scaffolded with `init --tauri` (without `--native`) seeds its lab runner and desktop README already formatted, so its format check passes. <!-- upstream: 13965 -->
* `init` now deletes create-vite's untouched `.oxlintrc.json` in a workspace app, which kept the basalt lint guard off. A changed one is kept, and `doctor` names it. <!-- upstream: issue_13964 -->
* A tap on a button above a focused, empty collapsed Composer reaches that button on touch. <!-- upstream: 13976 -->
* In a narrow box, a flat `RowList` row gives the second line to its `detail` first; `place`, `seat` and `actNote` take what is left. <!-- upstream: 13979 -->
* A BandStrip no longer writes its absent state's label, so a translucent absent band cannot carry unreadable words; the legend keeps the name. <!-- upstream: 13982 -->
## [3.91.0](https://github.com/jkrumm/basalt-ui/compare/v3.90.0...v3.91.0) (2026-12-31)
A desktop app now gets typed calls into its native core and a Tauri rule that `sync` keeps current, and it no longer grows with every page change on macOS. PhotoGrid takes its own gap and buttons on the photo you are on.


### Added

* `basalt-ui sync` places a `basalt-tauri` rule with the desktop shell's law and keeps it current, in place of the once-seeded `src-tauri/AGENTS.md`. `doctor` warns on a `tauri` or `@tauri-apps` pin older than the shipped one. <!-- upstream: 13814 -->
* A wrong call from your page into the native core now fails the typecheck. `init --tauri` writes typed command bindings, kept current by a test of the shell, plus `isNative()` and `call()`, which returns ok, a closed `ErrorCode` error, or unavailable in a browser. <!-- upstream: 13813 -->
* PhotoGrid takes `gap` (px, default 8) and `actions`, the buttons of the hovered or current photo, outside the list so axe passes; `role="listbox"` now sits on an element inside `[data-slot="photo-grid"]`. <!-- upstream: 13896 -->

### Changed

* Raise the floors of the runtime dependencies: Shiki 4.8.2, TanStack Charts 1.6, react-resizable-panels 4.28.1, remend 1.5.3 and pragmatic-drag-and-drop 4.0.2. `init` now pins `@tanstack/router-plugin` 1.170.3.
* The DataTable doc states what a lazily imported table adds to an app's first load, and why. <!-- upstream: 13788 -->

### Fixed

* A commented export line in a source-checkout barrel no longer counts as real, so an app build scans only the basalt-ui files its imports run. <!-- upstream: 13782 -->
* A badged phone section bar item, More included, contains its visible text in its accessible name, so axe's label-content-name-mismatch passes; a count above 99 is named as drawn with the exact number (99+ (1,200)). <!-- upstream: 13794 -->
* A Tauri app on macOS no longer grows by about 9 MiB with every route change: `routerDefaults` runs no route view transition in a Tauri window on WebKit. <!-- upstream: 13797 -->
* A barrel export with a $ in its name, such as $tone, is matched as written, so the barrel's own stylesheet import is no longer missed. <!-- upstream: 13827 -->
* A comment inside an import or export statement no longer makes an app build miss that import and its classes. <!-- upstream: 13828 -->
* Names beyond ASCII, such as a default import called Café, are read whole by migrate and by the stylesheet's export walk. <!-- upstream: 13887 -->
* The app shell's main scrollport joins the tab order when content grows deep inside a child after mount, not only after the window is resized. <!-- upstream: 13862 -->
* On touch devices, a chart's legend buttons can now be tapped over their full 44 px height, not just about 33 px. The buttons look the same, but the legend keeps 10 px free below itself under a coarse pointer; mouse layouts are unchanged. <!-- upstream: 13866 -->
* A command chord spells the plus key (`Mod++` or `Mod+Plus`). A native menu cannot name it: the flat `toMenuTemplate` leaves such a command out and throws when `order` names it, a grouped menu shows it without an accelerator. <!-- upstream: 13896 -->
* A remembered URL field at its fallback no longer writes that fallback into the address while nothing is stored, so a bare link no longer gets an empty list such as ?lines=[]. <!-- upstream: 13901 -->
* A lazy part's modules no longer load with the first page under basalt(), so a lazy import adds less to it. <!-- upstream: 13905 -->
* `init --root src` run inside a workspace app now sets up that app's `src`, not the workspace root's, so a fresh `--tauri` app's `cargo test` no longer calls its `bindings.ts` stale. <!-- upstream: 13938 -->
* Opening a picker with a search field on a phone no longer moves a Conversation or the page by the height of the section bar. <!-- upstream: 13958 -->
## [3.90.0](https://github.com/jkrumm/basalt-ui/compare/v3.89.0...v3.90.0) (2026-12-31)
`StepRail` shows each step's usual time and the steps still to come, and `QuestionCard` folds a long reason so its answers stay on a phone screen. An app that shows a `Meter` and loads a chart on demand keeps its first load smaller.


### Added

* `StepRail` can now show each step's usual time (`targetMs`, in milliseconds), drawn like a `Meter` target and listed in the screen-reader table, and list a step that has not started. Such a row may omit `at` and then shows no time, so code reading `StepRailRow.at` must now handle `undefined`. <!-- upstream: 13685 -->
* Status takes size="sm", so a card head with a large figure stays within three font sizes. <!-- upstream: 13714 -->
* A nav item takes a `chord` of its own, bound in place of the Mod+1..9 its position gives. The palette, the shortcut list and the row's tooltip print it, and it stays with the item while the item is hidden. <!-- upstream: 13775 -->

### Changed

* QuestionCard in basalt-ui/ai folds a long reason to two lines with More and Less, so the answers and the Answer button stay on a phone screen; nothing to change in your app. <!-- upstream: 13655 -->
* A new desktop shell from `init --tauri` opens in the theme's color once the page has loaded, keeps its size and place, shows only the app's own pages, uses the header as the title bar on macOS and writes a log file. An existing `src-tauri/` is left as it is. <!-- upstream: 13721 -->

### Fixed

* A basalt-ui import quoted in a source comment no longer adds that part's classes to the stylesheet. <!-- upstream: 13709 -->
* A nav row with a badge contains its visible text in its accessible name, so axe's label-content-name-mismatch passes; a count above 99 is named as drawn with the exact number (99+ (1,200)). <!-- upstream: 13776 -->
* A lazy chunk that calls useChartFocus no longer puts the focus store (about 2.5 kB gzip) in the first load of an app that shows a Meter. <!-- upstream: 13712 -->
* On a phone a path too long for the header leaves out the far parents, or draws the nearest as a back chevron, instead of cutting every parent to a few letters. <!-- upstream: 13757 -->
## [3.89.0](https://github.com/jkrumm/basalt-ui/compare/v3.88.0...v3.89.0) (2026-12-31)
`PhotoGrid` shows up to 50,000 photos, and `PhotoStage` can fly one out of its thumbnail and back. A `Conversation` app that says which messages this page sent keeps other messages from moving the reader. Below 840 px, the header shows the page's whole path.


### Added

* A `Belt` end holds change marks (`items`) and linked parts (`parts[].href`), and a station or an end can be `outlined`. <!-- upstream: 13047 -->
* Under chrome="native-overlay" the shell behaves like a Mac window: the arrow cursor, the system scrollbars, and faint chrome while another app is in front. <!-- upstream: 13003 -->
* Button takes variant="quiet": plain text at rest with a frame on hover and keyboard focus, for an Undo on every row. <!-- upstream: 13305 -->
* Conversation takes isSend, to say which appended message was sent from this page so history from elsewhere moves nothing, and scrollRestorationId, to name its scroller. routerDefaults resets no conversation scroller, whatever its name. <!-- upstream: 13276 -->
* `basalt-ui init --tauri` joins a Cargo workspace above the app as a member, instead of making the crate a workspace of its own
* `Conversation` takes `newFrom`, a line before what is new that the button leads to, and `answer`: a new answer's first line comes to stand 16 px below the top. Both name a `data-anchor` inside a row. A sent row no longer shifts when it shrinks. <!-- upstream: 13299 -->
* `PhotoGrid` in `basalt-ui/photos` shows up to 50,000 photos in justified rows or columns and mounts only the ones near the screen. It has range and multiple selection, arrow keys, sticky group headings and drag, and it leaves letter keys to the page. <!-- upstream: 13516 -->
* basalt-ui/photos: PhotoStage can fly a photo out of its thumbnail (openFrom) and back into it (control.close() with closeTo), even mid-flight. With keepZoom, stepping to the next photo stays zoomed on the same spot, or on the point focus(id) names. <!-- upstream: 13597 -->
* Native menus: `init --tauri` seeds one built from your commands, `toMenuTemplate` takes `menus` for submenus, and `runMenuCommand` runs a picked item by the same rules as a typed chord. <!-- upstream: 13593 -->
* init --tauri writes a screen-state lab beside e2e/: three named states (home, missing, example-api) open with no backend, make state S=<name> opens one and make ui-states runs every state at two sizes, light and dark, into an index page. <!-- upstream: 13592 -->
* `ChangeMark` has a sixth state, `asks`: an accent square for a change that waits for its reader, read as "<name>, asks you". <!-- upstream: 13608 -->

### Changed

* Below 840 px the shell's header now shows the page's path, with every parent and nav ancestor linked, in place of the back chevron. The section is left out, and the page name gives way first. <!-- upstream: 13127 -->
* A rail list's group head and label line are 28 px high by mouse instead of 32, like its one-line rows, and 44 px on any touch screen. <!-- upstream: 13542 -->
* A Tauri app from `init --tauri` now lives in `src-tauri/src/lib.rs` with a mobile entry, and `tauri:dev` runs as its own `.dev` app on `APP_DEV_PORT` (default 5173). An existing `src-tauri/` is not touched. <!-- upstream: 13594 -->
* The design and chart skills, the page rule and the reviewer rubric ask what a page leaves out: one line per thing, no figure or hint asked for where the page leaves it out on purpose, and a page over its word number fails review. <!-- upstream: 13588 -->

### Fixed

* In the light scheme, hovering a `SiteBento` tile (`border-light`) now lights only the edge without darkening the face; dark looks as before. <!-- upstream: 13261 -->
* A custom header action keeps its full 44 px touch reach on a coarse pointer: the header's action slot no longer clips it to 40 px. <!-- upstream: 13457 -->
* `basalt-ui shot --dist` serves an SVG file with no extension as `image/svg+xml`, so a CSS mask or image of it shows in the frames. <!-- upstream: 13250 -->
* `basalt-ui` `defineStates` serves an extensionless SVG as `image/svg+xml`, so a CSS mask or image of it shows its shape instead of a blank box. <!-- upstream: 13598 -->
* An outlined or dotted `ChangeMark` keeps the same hit area as a solid one. <!-- upstream: 13047 -->
* On a touch tablet, the rail list's "more" link answers a full 44 px target again: the rail's width handle no longer covers its end. <!-- upstream: 13584 -->
* SiteArticle with a section navigation keeps the navigation and text at one x with or without a table of contents, and every table and code frame on a page takes the same column, also in Steps and tabs. <!-- upstream: 13262 -->
* A full bottom sheet adds no fraction-of-a-pixel bottom padding, so `shot detect` no longer reports it as an off-scale inset. <!-- upstream: 13579 -->
* `basalt-ui shot detect` no longer reports a nested radius step for a title bar flush in its frame, such as the bar of a file or terminal code block. <!-- upstream: 13412 -->
* An app that takes its fields only from basalt-ui/form now gets the styles of the inputs they draw. <!-- upstream: 13600 -->
* expectShellInvariants no longer reports an icon button's invisible touch hit area as clipped content. <!-- upstream: 13606 -->
* A one-line `RowList` row of `size` 32 stays 32 px in a narrow box under a fine pointer; only a row with a second line grows to 48 px. <!-- upstream: 13609 -->
* A record page's name is no longer broken inside a word on a phone: below the wide tier the actions drop under it. <!-- upstream: 13617 -->
* In the command palette, arrows and Enter no longer move or open a row while the row menu asked for with Shift+F10 is still loading. <!-- upstream: 13659 -->
* The dev server and `basalt-ui lint` keep the classes of a primitive that a subpath draws through `core`, such as the confirm dialog of a card's action menu. <!-- upstream: 13639 -->
* A command with `confirm` now asks before it runs from its chord, a native menu pick or its palette row. <!-- upstream: 13626 -->
* A long value in a flat RowList no longer squeezes the row names to nothing; the value column is capped and cut past that. <!-- upstream: 13675 -->
## [3.88.0](https://github.com/jkrumm/basalt-ui/compare/v3.87.0...v3.88.0) (2026-12-31)
Apps get a denser rail and a filmstrip with zoom arithmetic. A site can now publish an article signed by a company as the company's, not a person's.


### Added

* `AppShell denseRail`: the rail's destinations, favorites, search, settings and account rows are 28 px high by mouse instead of 32, and 44 px by touch, the phone's More rail included. The default does not change. <!-- upstream: 13511 -->
* basalt-ui/photos now has PhotoStrip, a filmstrip that handles any number of photos by drawing only nearby thumbnails, and photo stage zoom arithmetic: createStageView, layoutFrames, wheelFactor and oneToOneScale. <!-- upstream: 13517 -->
* A SiteHead author takes type 'Organization', so an article signed by a company or product is not published as a Person in its JSON-LD. <!-- upstream: 13411 -->
* The platform map and its schema ship in the package, and the map names what a Swift app uses for each component: Apple's own control or a basalt-swift type. <!-- upstream: 13422 -->
* basalt-ui/photos now has PhotoStage, an in-page viewer for one photo or two to four side by side: neighbours are decoded ahead so a step shows in the next frame, wheel, pinch, drag and click zoom to 1:1, and a photo that does not load offers a retry. <!-- upstream: 13563 -->
* The DTCG token export has a neutral status tint, `status.neutral-tint`, in light, dark and both increased-contrast contexts; it is the `selected` wash the neutral badge paints. <!-- upstream: 13406 -->

### Changed

* `basalt-ui shot detect` now notes wordy pages at P2, never failing: a first window over its `words` limit (manifest, default 450), one text repeated down a list, and cut names in lists or the rail. It reports counts by severity instead of a score. <!-- upstream: 13297 -->
* `init --tauri` writes a shell that refuses every command its capability does not grant, lets the overlay title bar drag, requires a signed version on updates and installs `@tauri-apps/api` for `invoke`. <!-- upstream: 13515 -->

### Fixed

* A page bar whose filters fold into one Filter button is as high as that button, no longer 1 px higher. <!-- upstream: 13082 -->
* When a chart's pointer marks an out-of-sight row in a linked RowList, the list now scrolls its own body to it, not the page, and a list under the pointer holds still. <!-- upstream: 13403 -->
* A fresh `init --tauri` app passes `cargo fmt -- --check`: the Tauri starter templates are rustfmt-clean. <!-- upstream: 13506 -->
* The PageBar search field on a phone keeps 16 px below it under a page head, also when the page body sits in the app's own box. <!-- upstream: 13491 -->
## [3.87.0](https://github.com/jkrumm/basalt-ui/compare/v3.86.0...v3.87.0) (2026-12-30)
An app can lay out a photo grid with the new `basalt-ui/photos` functions and open its empty, loading and failed screens from fixtures, without its backend. A new Tauri app now gets only the native commands it asks for.


### Added

* basalt-ui/testing opens screen states from fixtures: defineStates, serveStates serves the built app with fixed answers behind ?lab=<name>, checkState checks each screen and writeStateIndex writes its picture index. <!-- upstream: 12998 -->
* `basalt-ui/photos` places the photos of a grid as numbers, in justified rows or equal columns, and gives the visible range, key steps, scroll position and click selection, with no DOM. <!-- upstream: 12999 -->

### Changed

* `init --tauri` writes no native command unless asked: `--native share,keychain,quicklook` adds the named ones. An app's existing `src-tauri/` is not touched. <!-- upstream: 13008 -->
## [3.86.0](https://github.com/jkrumm/basalt-ui/compare/v3.85.0...v3.86.0) (2026-12-30)
This release adds a near-black dark scheme. An app opts in by generating its tokens with `tokens:css --surfaces deep`; an app that changes nothing looks as before.


### Added

* Give your app a near-black dark scheme with `tokens:css --surfaces deep`, where frame, page, wells and raised cards are four clear steps. Light looks the same as `--surfaces bright`, and the default set is unchanged. <!-- upstream: 13290 -->
## [3.85.0](https://github.com/jkrumm/basalt-ui/compare/v3.84.0...v3.85.0) (2026-12-30)
An app can now show richer rows in its rail list, take dragged items onto them, and fold the rail for one view without changing how the reader left it.


### Added

* Rail list rows take an icon, a mark and a drop target, a view can fold the rail for itself with useRailView, and the collapsed rail's tooltip keeps the count. <!-- upstream: 13348 -->
## [3.84.0](https://github.com/jkrumm/basalt-ui/compare/v3.83.0...v3.84.0) (2026-12-30)
A rail list row without a second line now takes one dense line, a line on a slot axis says whether it shows a mean or a count, and each conversation thread keeps its own scroll place.


### Breaking

* With `x.end`, a line names `curve: 'linear'` (a mean) or `'stepAfter'` (a count), as the Console's `overview/clock.tsx` and `product/hours.tsx` must. Run `basalt-ui migrate --from 3.83.0 --profile app`. <!-- upstream: 13298 -->

### Added

* A rail list row without a second line is one dense line with a sign for its state. Rows and group heads can show facts on hover, on keyboard focus and at the top of their menu; heads take a plus button and a pressable number; `railDefaultWidth` sets the rail's default width. <!-- upstream: 13300 -->
* Meter takes size="sm", a status sign of a name and figure over a 3 px bar with a tick, or upright at 4 by 18 px, with faint and warning states. <!-- upstream: 13301 -->

### Fixed

* Two `Conversation` threads no longer share one scroll place, and `word-head` adds no word space with a head face of your own (`fonts.head` in the series file). <!-- upstream: 13298 -->
## [3.83.0](https://github.com/jkrumm/basalt-ui/compare/v3.82.0...v3.83.0) (2026-12-30)
`notify` now keeps an undo history (`undoCommands` binds Mod+Z and Mod+Shift+Z), and `pageBar="titlebar"` moves a `native-overlay` desktop window's page bar into its title row. Reopening a long conversation far up is fast again, and the picture viewer skips the decode pause.


### Added

* notify keeps an undo history: undoCommands binds Mod+Z and Mod+Shift+Z, and notify gains undoLast, redo, holdHistory and clearHistory; an undo entry takes an optional redo. <!-- upstream: 13001 -->
* A desktop app window can now put a page's bar, with its tabs, search, filters and actions, in the title row: set `AppShell pageBar="titlebar"` with `chrome="native-overlay"`. It applies from 840 px wide; bars with an `identity` stay a band. <!-- upstream: 13004 -->

### Changed

* The viewer decodes the neighbour pictures ahead, so a page turn shows the next picture without a decode pause. <!-- upstream: 13000 -->

### Fixed

* Reopening a long conversation at a place far up is fast again: the messages below it get their real height a few at a time. <!-- upstream: 13225 -->
## [3.82.0](https://github.com/jkrumm/basalt-ui/compare/v3.81.0...v3.82.0) (2026-12-30)
Commands can now take keys across a whole page and repeat on a held key. Two interruptions are gone: a tooltip over an open context menu and the edit hook refusing a session's first UI edit.


### Added

* A command with `reach: 'page'` fires wherever focus is while its page is on screen, `repeat: true` runs it again on a held key, a listbox with `data-typeahead="off"` passes letters and digits to commands, and a digit chord now matches the key's position, so `Shift+1` works on a German keyboard. <!-- upstream: 13099 -->

### Fixed

* A tooltip closes, and stays closed, while a context menu is open on its trigger, so one Escape closes the menu of a `ChangeMark`. <!-- upstream: 12970 -->
* bindInvalidation refetches everything at most once a minute for frames it cannot read; `unreadableEveryMs: 0` brings back every frame. <!-- upstream: 13106 -->
* The edit hook now allows a session's first UI edit and then names the skill to load, once per session and install; it still refuses edits of managed files. <!-- upstream: 13074 -->
* A linked Meter legend entry answers over 44 px on a coarse pointer; rows that wrap sit 44 px apart. <!-- upstream: 12980 -->
## [3.81.0](https://github.com/jkrumm/basalt-ui/compare/v3.80.0...v3.81.0) (2026-12-29)
A page whose way up is not its address can now say so: `PageBar parentOnly` draws only the page's own parents and title in the breadcrumb.


### Added

* `PageBar parentOnly` says the `parent` list is the whole way up: the shell's breadcrumb draws no section, nav item or address prefix before it. <!-- upstream: 12965 -->

### Fixed

* On an Astro site, `basaltAstro()` now reads its three faces from the installed `@fontsource-variable` packages. A build needs no network for them and fails if one is missing. The faces are the versions basalt-ui pins, no longer the newest release. <!-- upstream: 12956 -->
## [3.80.0](https://github.com/jkrumm/basalt-ui/compare/v3.79.0...v3.80.0) (2026-12-29)
The command palette can draw tiles and offers a row's actions as a menu, and the dots of a Strips chart can be opened. A mail row can print more than the sender's name, such as "To Vera Lind", while its face keeps that name's initials. A new Tauri app ships with desktop rules and checks.


### Added

* CommandPalette groups with `tiles: 2` or `tiles: 3` now draw a grid of tiles, icon over name, and a new `footer` slot holds a line under the list. Right click, long press or Shift+F10 opens a row's `actions` as a menu; `rowActions="menu"` draws no buttons at rest. <!-- upstream: 12948 -->
* Dots in a Strips chart can now be opened. selection hands over a dot on click, tap or Enter (and pins it on a focus with pinBy), actions gives it a menu on right click, long press or Shift+F10, and stats draws a row with its dots alone. <!-- upstream: 12954 -->
* A Tauri app from `init --tauri` now ships rules for motion, memory, focus and a narrow window, the desktop checks `e2e/tauri.spec.ts` and `src-tauri/memory-visits.sh`, and a debug `APP_TOUR` that walks its routes. <!-- upstream: 12949 -->
* A `MailList` row can print a sender text such as `To Vera Lind` through `from.label`, while the face keeps the initials and tint of `from.name`. <!-- upstream: 12959 -->

### Changed

* A flat RowList in a box under 512 px now keeps each row's chart, under its figure, instead of dropping it. <!-- upstream: 12933 -->

### Fixed

* On a phone, a control in PageBar's custom tabs slot shows its whole focus ring and is no longer faded at its end. <!-- upstream: 12931 -->
* A Conversation reopened at a kept place lands on the same pixel on a slow device, instead of a pixel or two off. <!-- upstream: 12966 -->
## [3.79.0](https://github.com/jkrumm/basalt-ui/compare/v3.78.0...v3.79.0) (2026-12-29)
Time charts and the strips stacked under them now share one time axis and one pointer line. Events on a chart can carry a tone and a count, and you can press them.


### Added

* `IntervalTrack` and `MiniBars` (new `x` prop) line up under a chart and share its pointer line. New: `y.gutterEnd`, `crosshair`, and `tone`, `count`, `onPress` on `ChartEvent`; events nearer than 20 px join into one numbered mark. A lane's current value is a 3 by 10 px mark. <!-- upstream: 12884 -->
* init --profile app --tauri writes a Tauri 3 desktop shell to src-tauri, wry by default and CEF through the tauri:dev:cef and tauri:build:cef scripts. <!-- upstream: 12888 -->
* A PageBar link tab takes a `hint` shown on hover and keyboard focus, and the band keeps its under-head look below a wrapped `PageSummary` or, with `underHead`, below a head the app draws itself. <!-- upstream: issue_12895 -->
* PageBar parent takes a list of parents, nearest last: the breadcrumb draws each as a link and a phone keeps the nearest one. <!-- upstream: 12908 -->
* createChannel and fetchTransport take `credentials`, so a page on another origin than its server can send the cookie with its event stream. <!-- upstream: 12911 -->
* The Tauri shell from init --tauri ships share sheet, keychain and Quick Look commands, one { code, message } error that a panicking command also returns, a single instance, and an updater that a release config overlay switches on. <!-- upstream: 12915 -->

### Changed

* The command palette's list now spans the dialog, the highlighted row carries a bar you can see at a glance, and a fade shows that more rows follow. <!-- upstream: 12891 -->
* On a phone, a Markdown table of three or more columns now shows every cell without sideways scrolling: each row stacks as header and value pairs under its first cell. Tables that still scroll show a faded edge and keep their first column in place. Wider screens still show a table. <!-- upstream: 12907 -->

### Fixed

* A `Board` card you drop stays where you let go while the app answers, instead of jumping back to its old place first. Undo and server changes now slide cards and their neighbours to their new places. <!-- upstream: 12890 -->
* A long chat no longer jumps while you scroll up: Conversation keeps each message at its real height instead of guessing one for a message never seen. <!-- upstream: 12909 -->
## [3.78.0](https://github.com/jkrumm/basalt-ui/compare/v3.77.0...v3.78.0) (2026-12-29)
A chart over time can now draw bars as wide as the time they cover and write each value on its own mark at the pointer. A card whose refresh failed keeps what it showed and says how old it is, and a page bar's tabs can be links.


### Added

* A time or number x takes `x.end`: bars fill their slot, so a part hour is as wide as it is long, lines are steps, a series takes `now`, a line `behind` and a bar `foot`, and `tooltip.at: 'marks'` writes each series' value on its own mark at the pointer in place of the box. <!-- upstream: 12653 -->
* PageBar tabs can be links, one per page, that scroll like view tabs and mark the open page. Under a page head the bar keeps to the content width, underlines its tabs and leaves the same room below on every screen. <!-- upstream: 12788 -->
* After a failed refresh, `DataPanel`, `ChartCard` and `StatCard` keep the body and show the data's age and the cause in the title row, at the ready height. `phase` takes `{ tag: 'stale', dataAt, message }`; a failed query refetch fills both. <!-- upstream: 12809 -->
* `SuggestInput` (`basalt-ui/ui/suggest-input`): a search field with a list of suggestions at about a quarter of the bytes of `Autocomplete`, for a bounded first load. <!-- upstream: 12810 -->
* A flat RowList item takes a change id and a DataTable takes getChangeId: the row lights with every ChangeMark of that change, under the pointer and the keyboard. <!-- upstream: 12822 -->
* A `multiple` Combobox draws a tick box on every row, ticked while its value is chosen; a single Combobox keeps its check. <!-- upstream: 12833 -->
* Apps can now keep what a person types into `QuestionCard`'s own-words field across reloads and unmounts, using the optional `defaultOwnText` and `onDraftChange` props. Your app stores the words per `matterId`, and restored words are chosen as the answer. Without the props, nothing changes. <!-- upstream: 12836 -->
* `ux` in `basalt-ui/testing` checks in a browser that focus returns after an overlay, two quick edits end in the second, a failed write shows a message, every control is in reach at 320 px and repeat visits add no DOM nodes. <!-- upstream: 12848 -->
* `tokens:css --format dtcg` now exports enough to draw borders, hover, selection and type weight natively: alpha colors for hairline, input, hover, selected, scrim, scrim-wash, grid, crosshair and status tints, plus font weights and tracking (an em-factor number). <!-- upstream: 12847 -->
* `Conversation` takes `ruler`: a tick beside a wide conversation for each message you mark, dark for the one being read, tinted where you set a tone, and a press goes to it. <!-- upstream: 12861 -->
* A platform map records how each component and chart kind appears on the web, on desktop, in a phone web view, in Swift and in NitroUI. <!-- upstream: 12853 -->

### Changed

* A CardBand with no info, menu or actions no longer ships their code: it loads once a card passes them. Server-streamed and static pages still have them in the HTML. With renderToString or a client-only mount an empty box holds each place until then, so a test uses findByRole. <!-- upstream: 12855 -->

### Fixed

* A Sheet opened by a pointer takes focus itself, so no control draws a focus ring; opened by a key it focuses its first control, and initialFocus still names a field that should always take it. <!-- upstream: 12821 -->
* A field a command palette command opens keeps the focus, instead of losing it to the closing palette. <!-- upstream: 12825 -->
* A flat RowList row of 72 px wraps a name with labelLines onto two lines, a value wider than 56 px takes its room from the name, an act button is named with its row and valueTooltip is drawn. <!-- upstream: 12829 -->
* A folded `Composer` takes a tap on its whole height: the text box is 44 px tall, where only its 24 px line answered before. <!-- upstream: 12860 -->
* `quality.ringWalk` sees the focus ring a stretched link or row target draws on its own `::after`, so a flat `RowList` no longer fails it with "no focus outline". <!-- upstream: 12863 -->
* A generated primitive doc keeps a summary's fenced example whole, blank line and all, instead of cutting it short. <!-- upstream: 12867 -->
## [3.77.0](https://github.com/jkrumm/basalt-ui/compare/v3.76.0...v3.77.0) (2026-12-29)
An app can now draw lists with answers, place numbers, two buttons and pictures as flat `RowList` rows, so it no longer needs rows of its own for these.


### Added

* A flat `RowList` row now takes an area `below` it, a `lead` text, a `secondAct` button, `actNote` words before the buttons, `disabled` on an act, `data` attributes and, alongside `href`, an `onClick` that gets the click event. A failed picture offers a retry, and `label` names an untitled list. <!-- upstream: 12775 -->
* A Meter part takes innerLine, a series color drawn as a 1 px line inside the edge of its fill, for a fill too pale to stand out. <!-- upstream: 12777 -->

### Fixed

* `FieldsetLegend` keeps the fieldset's gap to the first field again. <!-- upstream: 12783 -->
* An open Sheet, Dialog, Lightbox, WizardDialog or Peek no longer adds a second banner landmark beside the page's header (axe landmark-no-duplicate-banner and landmark-unique). <!-- upstream: 12787 -->
* A phone bottom sheet stays inside the screen under a width class, a right sheet opens with focus off its resize handle, and shot skips hover and focus behind an open sheet <!-- upstream: 12789 -->
## [3.76.0](https://github.com/jkrumm/basalt-ui/compare/v3.75.0...v3.76.0) (2026-12-29)
A keyed `notify` now updates its open toast in place, so a send can report progress and result in one toast. A channel also closes an unused stream right away in a hidden or unloading page.


### Changed

* A notify with the key of a still-open toast now updates it in place, keeping its id, taking the new text, Undo button and action, and restarting the close timer. <!-- upstream: 12759 -->

### Fixed

* A channel closes an unused stream at once in a hidden or unloading page, so a page in the back/forward cache holds no connection. <!-- upstream: 12758 -->
* A popover open from the first render no longer takes the focus when `initialFocus` is set later. <!-- upstream: 12770 -->
## [3.75.0](https://github.com/jkrumm/basalt-ui/compare/v3.74.0...v3.75.0) (2026-12-29)
An app can now put a question to a person as a card with a proposed answer, answer it from the keyboard and keep one line in the chat once it is answered. A result action that needs a confirmation now asks before it runs, from its button and from Mod+Enter.


### Added

* QuestionCard in basalt-ui/ai asks the person one matter: who asks, two to four answers with the proposed one chosen, their own words, keys 1 to 4 and Enter, and one thin line once answered. <!-- upstream: 12645 -->
* `Composer` takes `choices`: your own control at the foot before the model, for a choice `pickers` cannot make, such as several products in a `Combobox` with `trigger="button"`. <!-- upstream: 12733 -->

### Changed

* `ModelPicker` puts the `proposed` mark beside the model's name, so the description keeps the full row width. <!-- upstream: 12733 -->

### Fixed

* A result's trailing action with `confirm` now asks first, from its button and from Mod+Enter, as it does on every other door. <!-- upstream: 12720 -->
* A Popover or a button Combobox open from its first render now takes focus and stays open inside a Dialog. A controlled Popover also stays open when the page focuses a field it just rebuilt. <!-- upstream: 12725 -->
* A table in a Markdown answer no longer breaks a number or a word in the middle, and one wider than the text scrolls sideways on its own instead of the page. <!-- upstream: 12731 -->
* `data-selected:` styles match basalt parts again beside shadcn/tailwind.css, when bridge.css is imported after it. <!-- upstream: 12752 -->
* The palette draws the actions of the thing in view before the app's groups, so Enter on the first row runs the act. <!-- upstream: 12754 -->
## [3.74.0](https://github.com/jkrumm/basalt-ui/compare/v3.73.0...v3.74.0) (2026-12-29)
A page can now show how many changes stand at each step of their way, and which ones, with one square per change. Hovering a change lights it everywhere else on the page, and a named meter draws its scale on one line.


### Added

* Belt in basalt-ui/ui/belt shows a way of stations with their counts and one square per change. ChangeMark in basalt-ui/ui/change-mark is that square, and hovering it lights the same change everywhere on the page. Meter takes a name and then draws a scale on one 32 px line, with its limit as a tick. <!-- upstream: 12646 -->
## [3.73.0](https://github.com/jkrumm/basalt-ui/compare/v3.72.0...v3.73.0) (2026-12-29)
Charts can now show every single value behind a median, one row per group, and bars can grow both ways from one line. A page can show its spread and what a total leaves out without drawing its own chart.


### Added

* charts: `Strips` draws every value of each row as a dot on a linear or log axis. From five values on, a row also shows its middle half as a band and its median with the figure. A bar series with `under: true` hangs below the zero line and reads as positive. <!-- upstream: 12669 -->
* `OrderGraph` (`basalt-ui/cards`) shows a plan of 5 to 100 steps by what each waits for, with the chain that decides the end bold when the end is known. Above 40 steps chapters open in place; where columns do not fit it is a list. A wait can carry words such as "7 days later". <!-- upstream: 12670 -->
## [3.72.0](https://github.com/jkrumm/basalt-ui/compare/v3.71.0...v3.72.0) (2026-12-29)
This minor gives dense pages a flat row list and more room in their heads: `RowList` draws a list without a card, and the page head, section head and app shell take a roomy setting. New text steps `text-answer` and `text-stat` hold a headline figure.


### Added

* An `enabled` reason keeps an act, grey, with that line under it or in its tip; `note` gives a second line and `toChat` the sign of an act sent to a chat. `ActionFoot`, `CommandPalette actions` and `bindActions` share one list of acts. <!-- upstream: 12644 -->
* A roomy page head and section head. PageSummary takes size="page" and actions at its right end. Section takes a count, an end slot and divided="above". AppShell takes roomy: 32 px between sections and in the split, 24 px at the edge. New text steps: text-answer and text-stat. <!-- upstream: 12648 -->
* AppShell rail blocks take kind 'list': head rows with a lamp and a count at work over rows of one or two lines, menus, arrow keys, and one icon on the collapsed rail. NavBadge adds a live count, a count with words and words alone. <!-- upstream: 12649 -->
* `RowList` with a `size` of 32, 48 or 72 draws a flat list without a card. Rows carry a sign or picture, fixed columns at the right and a "..." menu; groups fold, a fault row has one button, J, K and the arrows move between rows, and `EmptyState` takes `tier="line"`. <!-- upstream: 12650 -->

### Changed

* Action menus are 224 px wide, a list of more than seven acts keeps the rest under More, and `Action.enabled` returns `boolean | string`: code that calls it itself compares with `=== true`. <!-- upstream: 12644 -->

### Fixed

* A fresh parts app passes `bun lint --no-script .`: the shipped edit hook declares its path helper before its first use. <!-- upstream: 12690 -->
## [3.71.0](https://github.com/jkrumm/basalt-ui/compare/v3.70.0...v3.71.0) (2026-12-29)
An app can now stand its toasts in the middle above a chat's writing box, filter with loose chips that carry counts, and offer acts from the connection sign.


### Added

* ToastHost takes position="bottom-center", which also stays above a Composer at the foot; Segmented takes variant="chips" (loose toggles that wrap) with a count per option; ConnectionIndicator takes acts, offered in its popover. <!-- upstream: 12651 -->
## [3.70.0](https://github.com/jkrumm/basalt-ui/compare/v3.69.0...v3.70.0) (2026-12-29)
Sheet, the phone navigation tray, Dialog, AlertDialog and Lightbox now run on UI SDK, so an app that styles or queries their slots has to update them. SectionGrid is new: it lays out a page's sections from plain data.


### Breaking

* `Sheet` and the phone navigation tray run on UI SDK's drawer: `[data-slot="sheet-*"]` is now `[data-name="sheet-*"]`, `data-swiping` is `data-dragging` and some `Sheet` props are gone. `basalt-ui migrate --from 3.69.0 --profile <profile>` lists what to change. <!-- upstream: 12577 -->
* `Dialog`, `AlertDialog` and `Lightbox` run on UI SDK: an alert's close, title and description slots are `alert-dialog-*`, `[data-slot="lightbox"]` is `[data-name="lightbox"]` and `onOpenChange` reasons changed. Run `basalt-ui migrate --from 3.69.0 --profile <profile>`. <!-- upstream: 12603 -->

### Added

* SectionGrid and SectionGridItem in basalt-ui/page: a twelve-column grid laid out by a span and an order per cell, from data; under 840 px of its own width a cell takes half or all of the row, under 600 px the grid is one column. <!-- upstream: 12642 -->
* `RowList` rows take a `mark` (picture or icon with a fallback letter) and a `chart` slot for a `Sparkline` or `MiniBars`, and a `StatCell` row takes a `meter`, so a machine or app list needs no table. <!-- upstream: 12643 -->
* `tokens:css --surfaces bright` opts into a near-white page, darker wells and white raised planes and fields, so frame, page and wells stand apart. Accent, series and text colors are unchanged, and without the flag the sheet is byte for byte as before. <!-- upstream: 12652 -->
* Composer takes collapse (one line of 48 px until focused or filled), pickers beside the model and a waiting line over the box; ModelPicker takes proposed, note and effort. <!-- upstream: 12647 -->

### Changed

* `DataTable` no longer cuts titles at 40 characters while width is free: content columns (`width: 'content'` or link) grow to fit, and the last column ends at the table's right edge. `useDataTable`'s new `restColumn` option picks the column taking the rest. <!-- upstream: 12628 -->

### Fixed

* A read-only checkbox, radio or switch and its label show the arrow cursor, not the pointer. <!-- upstream: 12587 -->
* Escape pressed right after a click opens a menu now closes it, also inside a Dialog. Before, the menu could stay open. <!-- upstream: 12604 -->
* The oxlint presets no longer print two `@shadcn/lint` warnings about `rounded-ctrl` and `rounded-chip` on every lint run in a project whose theme the plugin cannot read. <!-- upstream: 12654 -->
## [3.69.0](https://github.com/jkrumm/basalt-ui/compare/v3.68.0...v3.69.0) (2026-12-28)
Popovers, tooltips, menus, form fields and text inputs now run on UI SDK, and some props and data attributes changed. Run the `migrate` line of each Breaking entry before you upgrade.


### Breaking

* Form fields and text inputs now run on UI SDK. Some data-slot names change, some Field, Form and NumberField props are gone, and OneTimeCode is one input. In tests, type with `fireEvent.input`. Run `basalt-ui migrate --from 3.68.0 --profile <profile>` to find each use. <!-- upstream: 12455 -->
* Every menu and context menu runs on UI SDK, smaller on first load: a submenu row is `data-slot="menu-trigger"`, an open menu marks `data-open` and some Base UI menu props are gone. Run `basalt-ui migrate --from 3.68.0 --profile <profile>`. <!-- upstream: 12456 -->
* In a monorepo, `basaltAstro()` and share images skip token rows in another app's package, so declare a shared sheet's package as a dependency of the site or import it yourself. Run `basalt-ui migrate --from 3.68.0 --profile site`. <!-- upstream: 12487 -->
* Popovers, tooltips and the SmartInput list run on UI SDK in the top layer: a popover trigger marks `data-open`, a tooltip is `data-slot="tooltip-content"` and some popover props are gone. `basalt-ui migrate --from 3.68.0 --profile <profile>` lists what to change. <!-- upstream: 12564 -->

### Added

* `useHotkey` takes `restUnderLayers: true`, so a page key rests while a dialog, menu or listbox is open over the page, and ignores the repeat of a held key. <!-- upstream: 12482 -->

### Fixed

* A phone table card whose answer is a meter or progress mark keeps the first meta value readable beside a long second one, and a status word on a meta line truncates in place of vanishing into an ellipsis. <!-- upstream: 12476 -->
* A long meter or progress readout on a phone table card stays inside the value column and ellipsizes, so the row's actions stay on the card. <!-- upstream: 12486 -->
* MailThread: the open message's recipient and time line wraps instead of being cut on a phone; closed rows stay truncated. <!-- upstream: 12537 -->
* On a phone card, a DataTable group row no longer cuts a long group label: the label wraps and the sums move to a second line. <!-- upstream: 12539 -->
* `basaltAstro({ shareImages })` frees each picture's native memory as it goes; a build of a few hundred pages held over a gigabyte more than it needed. <!-- upstream: 12553 -->
* On phones, the list in Select, Combobox and Menu bottom sheets now fills the sheet's width instead of sitting in a narrow box that taps and swipes could miss. <!-- upstream: 12583 -->
* The label of a field around a select, combobox or file field shows the pointer, and the space around a password field the text cursor. <!-- upstream: 12585 -->
* The assistant composer's @ button opens the mention list again. <!-- upstream: 12585 -->
## [3.68.0](https://github.com/jkrumm/basalt-ui/compare/v3.67.1...v3.68.0) (2026-12-28)
Many parts now run on UI SDK and some props and data attributes changed, so run the `migrate` line of each Breaking entry before you upgrade. That covers buttons, Segmented, Toolbar, tabs, accordion, collapsible, toasts, meters, progress bars, separators, checkboxes, radios, switches, sliders, `QuickPicks`, `SwatchPicker` and the search-less `Select`; component names stay. Toasts now stay visible and pressable above open modals, narrow charts and phone sheets show full labels and lists, and `Board` swimlane rows take `static`, `addable` and `counted`.


### Breaking

* Meter, Progress and Separator run on UI SDK: names and props stay, but a segments or parts meter is marked `data-name="meter"`, no longer `data-slot="meter"`. Change selectors that read it: `basalt-ui migrate --from 3.67.1 --profile <profile>`.
* `Select` without a search field runs on UI SDK: `actionsRef`, `inputRef`, `highlightItemOnHover` and `onItemHighlighted` are gone, callbacks report UI SDK's details, and tests that open one call `installDomShims()`. Run `basalt-ui migrate --from 3.67.1 --profile <profile>`. <!-- upstream: 12309 -->
* Buttons, Segmented and Toolbar run on UI SDK: `nativeButton` is gone, and a copy button, a Pressable and a segmented item take UI SDK's `data-slot` (select `data-name`): `basalt-ui migrate --from 3.67.1 --profile app`
* Tabs, Accordion and Collapsible run on UI SDK: four part slots, `data-panel-open` and a tab's `data-active` are renamed, `nativeButton` and two `TabsList` focus props are gone. Run `basalt-ui migrate --from 3.67.1 --profile <profile>`. <!-- upstream: 12310 -->
* Toasts now run on UI SDK and stay visible and pressable above an open modal. `ToastHost` and `notify` are unchanged; check your code if you compose `ToastViewport` yourself, and tests that query `alert` or `status` roles. Run `basalt-ui migrate --from 3.67.1 --profile parts` to find each use. <!-- upstream: 12311 -->
* Checkboxes, radios, switches, sliders, `QuickPicks` and `SwatchPicker` run on UI SDK: a checkbox, radio and switch is a `<button>` tests click, callbacks report UI SDK's details, and both pickers are marked `data-name`, not `data-slot`. Run `basalt-ui migrate --from 3.67.1 --profile <profile>`. <!-- upstream: 12424 -->
* Combobox, Autocomplete, searchable Select, ModelPicker and the command palette run on UI SDK. List rows are `data-slot="combobox-item"`, and other slots and Base UI props are renamed or removed. Run `basalt-ui migrate --from 3.67.1 --profile <profile>`. <!-- upstream: 12425 -->

### Added

* Input takes size="heading": a title edited where it stands, in the page title type with no border until hover or focus, so it needs no restyle waiver. <!-- upstream: 12294 -->
* A stacked `BarList` row takes a sentence per part (`partDetails`, by series key). It prints under the track when the part is pointed at, or stepped to with Left and Right. A screen reader reads it with the parts. <!-- upstream: 12295 -->
* A `Board` swimlane row takes `static: true` (its cards are not dragged, take no drop and offer no move), `addable: false` (no plus in its cells) and `counted: false` (its cards stay out of the column head counts). <!-- upstream: 12349 -->
* Recipe `treemap-drill`: a `Treemap` that opens a group over its parts, with a breadcrumb and each part split into two shares. <!-- upstream: 12285 -->
* Added a linear easing token, `var(--basalt-ease-linear)`, for scroll-linked and progress motion, where time maps one to one onto the scroll: a reading bar takes it and the motion lint accepts it with no waiver. The token is CSS only; the basalt-ui/tokens scale does not export its constant. <!-- upstream: 12402 -->
* A `Composer` attachment with a `preview` URL now shows a thumbnail in its chip. `files.onPreviewError` reports a preview that fails to load. `Photo` gains `onFail` for the same. <!-- upstream: 12429 -->

### Changed

* A `KanbanCard` meta line wraps to a second line instead of being cut at the card's edge; in a `virtual` column it stays one line. <!-- upstream: 12349 -->

### Fixed

* A push enum chosen at its default stays in the URL when a child route mounts a second store; `defineControls` now documents mounting a second page store on a pathless layout route. <!-- upstream: 12304 -->
* A narrow chart's vertical rule captions and the labels a page places with chartLabels keep off the y labels standing inside the plot. A caption with no spot clear of them drops. <!-- upstream: 12322 -->
* The command palette's preview starts level with the list's first group heading, and its dialog is titled Search like its phone sheet. <!-- upstream: 12374 -->
* On a phone card, a tags column in the first meta slot now folds into +N so the second value stays visible. <!-- upstream: 12375 -->
* On a narrow chart, a vertical reference line now breaks around the y labels inside the plot instead of striking through them. <!-- upstream: 12375 -->
* A phone table card keeps a second meta value readable beside a long first one. <!-- upstream: 12378 -->
* A long list in a phone sheet (`Combobox`, `Select`, `Menu`, `Popover`) now scrolls inside the sheet; before, rows below the fold and a picker's footer could not be reached. <!-- upstream: 12379 -->
* The filter button of FilterSet is named Filter, the word it shows, so speech input can press it. <!-- upstream: 12385 -->
* On macOS a screen reader now reads the shell's sidebar rows as lists with positions, and no longer meets a nameless pressable group around a chart or a pressable empty toast region <!-- upstream: 12433 -->
* A menu `SwatchPicker` inside a `Field` takes the disabled state and the name of its field: its trigger is disabled, and its hidden input submits under the field name. <!-- upstream: 12438 -->
## [3.67.1](https://github.com/jkrumm/basalt-ui/compare/v3.67.0...v3.67.1) (2026-12-27)

### Changed

* A `Board` with few columns uses the width of a wide page: up to three columns grow to 32 rem each and four to 24 rem, where they stopped at 18 rem. The loading board of `DataTable` follows. <!-- upstream: 12299 -->

### Fixed

* Filters in a Section head or a section-header home stay in the row when there is room: a row that once folded them behind +N now brings them back <!-- upstream: 12298 -->
* Pointing at a line of a chart with a focus now emphasises its series, so a table or list of the series marks that row. <!-- upstream: 12306 -->
## [3.67.0](https://github.com/jkrumm/basalt-ui/compare/v3.66.0...v3.67.0) (2026-12-27)
The command palette can show the highlighted result beside the list and mark the words you searched for. Long names can wrap on a phone table card instead of being cut, and the chain and page tabs no longer cut what you need to read.


### Added

* basalt/old-anatomy at warn: a data-slot passed to a part imported from basalt-ui is a finding, because the slot belongs to the part. Mark the part with an attribute of your own, such as data-testid. Run basalt-ui sync to take the rule.
* `CommandPalette` takes `preview`, a pane beside the list in a wide dialog from a 1200 px viewport. `mark` marks the typed words in row titles and details, and `Marked` from `basalt-ui/shell` marks the same words in a preview. <!-- upstream: 12242 -->
* `c.title` and `c.entity` take `wrap: true`: the name shows whole on a phone card's title line instead of ending in an ellipsis. <!-- upstream: 12263 -->
* An IntervalTrack series takes a groupTokens ref as its color, as well as a { light, dark } pair. <!-- upstream: 12289 -->
* A URL field with `{ remember: true }` now opens on the value last picked on this device, and a shared link still wins. <!-- upstream: 12281 -->
* A `Meter` part that is a category takes `series` (a `groupTokens` ref) instead of `tone`, drawn in the track and the legend; a `StatCell` row key follows it. <!-- upstream: 12282 -->
* RadioGroup and CheckboxGroup take orientation="horizontal": card and tile options lie in one row of equal columns, two or three in a narrower box. <!-- upstream: 12283 -->
* `SwatchButton` (`basalt-ui/ui/status`): a round color dot that is a button, for a popover or menu trigger in a line of text; no nested span or custom class. <!-- upstream: 12291 -->
* A declared control kind can now give its header pill the value text. With the optional `valueText` on `defineControlKind`, the pill reads "Label: value", and the override cue matches. <!-- upstream: 12292 -->

### Changed

* UI SDK (@ui-sdk/react and @ui-sdk/core, exactly 0.1.0-beta.26) installs beside Base UI, and tailwind.css declares its cascade layer first. No part runs on it yet, so nothing changes on screen. An app that states its own @layer order names ui-sdk first.
* basalt/import-boundary also refuses @ui-sdk/react and @ui-sdk/core in app code, as it refuses Base UI. Import the part from basalt-ui/ui.
* A `useDataTable` table with a URL state can now have more columns than the codec holds, so data-built columns can sit beside fixed ones. Columns outside the codec have no sort or column filter. <!-- upstream: 12290 -->

### Fixed

* A `PageBar` tab count at an edge of the scrolling strip is drawn whole or not at all, so a cut 16 no longer reads as 1. <!-- upstream: 12239 -->
* `ChainView`'s phone list wraps the "Also waits on" line instead of cutting it. <!-- upstream: 12263 -->
* ChainView marks the one-line cut of a long node title as meant, so basalt-ui shot detect no longer reports it as craft-6/cut-text <!-- upstream: 12273 -->
* A Scatter whose label takes a leader or a plate draws without an x zone or reference line instead of throwing that scale zx is not configured. <!-- upstream: 12276 -->
* A pinned hand-drawn chart container now releases its pin on Escape, as its marks already do. <!-- upstream: 12284 -->
* Button rendered as an anchor with an href keeps the link role and no longer warns without nativeButton={false} <!-- upstream: 12288 -->
* A grouped table's group summary is no longer cut at the first column's width: in the reading look it spans the empty cells beside it, and a long text wraps (a windowed table keeps one line). <!-- upstream: 12287 -->
* A focused Meter part rings itself in both colour schemes, in addition to the strip <!-- upstream: 12296 -->
* A StatCard without a chart wraps its error and empty text at a narrow width instead of cutting it off. <!-- upstream: 12297 -->
* Chart tooltip rows break a long label token inside its column instead of running under the figure, and a long text value wraps inside the card instead of being cut at its width. <!-- upstream: 12300 -->
* BandStrip's legend key draws the glyph its bands draw, so a state told apart by glyph reads the same in the legend as in the strip. <!-- upstream: 12303 -->
* A chart tooltip that opens beside a column stays inside its card, so the last bar of a wide card no longer runs off the page edge. <!-- upstream: 12301 -->
* Scatter label leaders no longer log a missing unique-key warning per leader on a crowded chart <!-- upstream: 12312 -->
* A BandStrip no longer draws a y chip reading 1 on its cursor: a strip has no value axis. <!-- upstream: 12302 -->
* A Scatter whose dots share an x and repeat a y no longer logs TanStack Charts' unique-key warning on every render. <!-- upstream: 12315 -->
* A page bar search and a control with a placeholder grow to hold it instead of cutting it, and a filter pill keeps a long label with its value whole. <!-- upstream: 12293 -->
* Conversation keeps following a streaming answer when the keyboard closes, instead of stopping as if the reader had scrolled up <!-- upstream: 12335 -->
## [3.66.0](https://github.com/jkrumm/basalt-ui/compare/v3.65.0...v3.66.0) (2026-12-27)
A page search can now wait for typing to pause: set `delay` on `PageSearch`, and your app needs no timer of its own. This release also fixes three problems: half-cut labels in scrolled `PageBar` tabs on phones, a Vite build manifest without its entry chunk, and `shot detect` counting key cap glyphs as text sizes.


### Added

* `PageSearch` takes `delay`: the search writes after that many milliseconds of quiet, at once on Enter, blur and an emptied box. <!-- upstream: 12232 -->

### Fixed

* On a phone, a scrolled `PageBar` tab strip fades each edge that has tabs behind it, so no label ends in a hard half letter. <!-- upstream: 12229 -->
* `basalt()` keeps the entry chunk (`index.html` with `isEntry`) in the Vite build manifest. It was missing since 3.61.0 in apps with a lazy chunk outside the first-load groups that loads more of its own, such as one that awaits at its top level. <!-- upstream: 12234 -->
* On a coarse pointer, a tap anywhere on the 44 px target of a DataTable phone card's Details door opens the details. <!-- upstream: 12175 -->
* `shot detect` no longer counts a shipped `Kbd` glyph as a text size, so a `PageBar` search with a key hint passes `craft-2/font-sizes`. <!-- upstream: 12238 -->
## [3.65.0](https://github.com/jkrumm/basalt-ui/compare/v3.64.0...v3.65.0) (2026-12-27)
Parts basalt-ui draws now answer a thumb with 44 px on a touch tablet, so an app needs no touch overrides of its own for them. The rail of icons can open over the page (`AppShell railOpens="over"`), and `Composer` reports every change of the draft.


### Added

* `AppShell railOpens="over"` keeps the 48 px icon rail in the column and opens the full rail over the page, for a touch tablet. <!-- upstream: 12154 -->

### Changed

* Parts answer over 44 px on a touch tablet: rail rows, tabs, inputs and table rows draw 44 px from 600 px wide (a phone keeps the density height), and the header, crumb, collapsible, column head and filter pill targets are no longer narrow or clipped. <!-- upstream: 12154 -->
* `Composer` calls `onDraftChange` after every change, not at most once in 200 ms, so a box that remounts reads the latest draft; throttle a slow write in the app. <!-- upstream: 12154 -->

### Fixed

* The phone section bar stays while a field holds focus with no screen keyboard (an `autoFocus` on load). <!-- upstream: 12154 -->
* On a coarse pointer the ChainView hint says to tap a node. <!-- upstream: 12154 -->
## [3.64.0](https://github.com/jkrumm/basalt-ui/compare/v3.63.0...v3.64.0) (2026-12-27)
`Combobox` takes `trigger="button"` for a searchable picker behind a button, `Composer` can upload files before the send, and `Scatter` takes labels that are never left out. Fixes cover blank pages after a top-level await, value labels on bar and narrow charts, and `sync` and `doctor` calling untouched files edited.


### Added

* `Combobox` with `trigger="button"` is a searchable picker behind a button (single or `multiple`): a popup from 840 px and a bottom sheet on a phone, with a `trailing` part per row, `renderValue` for the button and one fixed `footer` action. <!-- upstream: 12070 -->
* `Composer` can now work with a file list your app keeps (`files.value`), so files upload before the send, each with an uploading or failed state and a retry. <!-- upstream: 12129 -->
* `Scatter` takes `required` (a label that is never left out, farther out with a hairline when its dot is crowded), `labelText` (a label's own text, apart from the tooltip title) and `labelTone` (strong or muted per point). <!-- upstream: 12183 -->

### Fixed

* `basalt()` no longer blanks the page of an app that awaits a lazy load at the top level of its entry or a module it imports. Modules that evaluate asynchronously stay out of the first-load chunks. Since 3.61.0 such an app rendered nothing and logged no error. <!-- upstream: 12073 -->
* BandStrip measures its labels, fold and glyphs against the plot, not the whole chart: beside a y gutter a word no longer runs past its stretch. <!-- upstream: 12116 -->
* Bars: a single series' tallest bars keep their values centred above them, the value axis growing for the room instead of writing the value beside the bar. <!-- upstream: 12147 -->
* `basalt-ui shot detect` no longer reports cut text on a DataTable phone card for the disclosure button's touch hit area. <!-- upstream: 12164 -->
* `sync` and `doctor` no longer call a file edited locally when an earlier basalt-ui placed it and a `git pull` brought the newer manifest: a digest the committed `.basalt/manifest.json` ever held counts as sync's own, so the file is refreshed and a hand edit is still left. <!-- upstream: 12196 -->
## [3.63.0](https://github.com/jkrumm/basalt-ui/compare/v3.62.0...v3.63.0) (2026-12-27)
Import and filter names now say what they are, and display faults on phones and narrow charts are fixed. Two changes need an edit: some imports moved or were renamed, and `NavBadge` from `basalt-ui/router` is now a different type. Run `basalt-ui migrate` with your profile to find each use.


### Breaking

* cn and vars come from basalt-ui, combineQueries from basalt-ui/data, toSubmitErrors from basalt-ui/form; filterSlot and spec are now filters and filter. Run `basalt-ui migrate --from 3.62.0 --profile app` (or parts) to find each use. <!-- upstream: 11951 -->
* `NavBadge` from `basalt-ui/router` is now the badge `AppShell badges` takes; type an `InnerNav` badge as `InnerNavItem['badge']`. Run `basalt-ui migrate --from 3.62.0 --profile app`. <!-- upstream: 12055 -->

### Added

* A nav dot takes `tone` (`warn` or `bad`), drawn in the rail, on the phone bar and in its lists, so a state no longer looks like "new". <!-- upstream: 12051 -->
* `basaltAstro({ crawl })` reports a title or description two pages share, a missing description and one over 160 characters: a build warning by default, a failed build with `headIssues: "error"`. <!-- upstream: 12011 -->

### Fixed

* A phone card shows a date with its time whole: in a table whose second meta value is a dateTime column, the card's answering value now sits on the title line. <!-- upstream: 11946 -->
* The lowest y tick label drawn inside a narrow chart's plot now stands 2 px higher, so it no longer cuts the x axis under it. <!-- upstream: 11948 -->
* The command palette's result list fills the sheet on a phone or an upright tablet instead of stopping at 320 px. <!-- upstream: 12046 -->
* The phone bar draws a count with `attention` in the warn color, apart from a plain count. <!-- upstream: 12055 -->
## [3.62.0](https://github.com/jkrumm/basalt-ui/compare/v3.61.0...v3.62.0) (2026-12-26)
This release fixes code blocks, chats and charts, and lets a page declare a short reading pane to the screenshot check. A code block's first highlighting no longer freezes WebKit, the wheel over a chat's latest button scrolls the thread, and Enter selects a chart's focused datum.


### Added

* `basalt-ui shot detect` takes `data-shot-short="<reason>"` on a reading pane that holds one short document: its box is no empty region, every other check still reads it, and the run lists it. <!-- upstream: 11925 -->

### Fixed

* CodeBlock's first highlight no longer freezes the page in WebKit: the plain block paints first, and shiki runs on its Oniguruma wasm engine (a CSP without wasm-unsafe-eval keeps the JavaScript one). <!-- upstream: 11912 -->
* A wheel over the latest button of a Conversation now scrolls the thread. <!-- upstream: 11956 -->
* Enter selects the focused datum of a CartesianChart that takes both focus and selection; on the selected one it proposes null. <!-- upstream: 11929 -->
* `Page fill="last"` skips a chart focus's live region when it picks the last block, so `{focus.live}` after a card no longer takes the leftover height from it. <!-- upstream: 11940 -->
## [3.61.0](https://github.com/jkrumm/basalt-ui/compare/v3.60.0...v3.61.0) (2026-12-26)
An app can now show a chat with `Conversation` and one file's changes, also on a phone, with `DiffView`. Time-axis charts can compare a marked stretch, `Lightbox` can draw a fixed black photo viewer, and apps with many lazy routes preload far fewer files. A tab count can be capped, and display faults in charts, tabs and the combobox are fixed.


### Breaking

* The create-flow block's NewOrderDialog requires `save` and `onCreated` in place of `onCreate`, and a refused save keeps it open and says why. If `sync` updates your copy, pass both: `basalt-ui migrate --from 3.60.0 --profile app`. <!-- upstream: 11842 -->
* Base UI 1.10: `Dialog` passes arrow, Home and End keys through, so your page's keys and area-less commands on them fire behind it; gate them with `enabled`. Under an `AlertDialog` your `useHotkey` on them rests. Run `basalt-ui migrate --from 3.60.0 --profile app`. <!-- upstream: 11906 -->

### Added

* A `PageBar` tab count and `TabsTrigger` take `max`: with `max: 99` a count of 1204 draws as `99+`, and a screen reader still gets the full number. <!-- upstream: 11823 -->
* `Lightbox` draws a fixed black photo viewer: `variant="stage"`, `labelHidden`, `arrows`, `arrowsAtEnds`, `thumbShape="ratio"` (with an item's `ratio`) and `thumbSize`. <!-- upstream: 11748 -->
* CartesianChart, Lines and Bars take compare on a time x: a drag or Shift and the arrows marks a stretch, a read-out gives up to three series' change, percent and mean, and compare.zoom writes it into a window handle. <!-- upstream: 11799 -->
* `Conversation` in `basalt-ui/ai` holds the messages of a chat: it follows at the end, keeps a sent message near the top while the answer grows, stays still when scrolled up and counts what is new, keeps the place through older messages and late pictures, and gives that place out and takes it back. <!-- upstream: 11860 -->
* `DiffView` in `basalt-ui/diff` shows the changes of one file from its unified diff text, also on a phone: it marks changed words, folds unchanged stretches and, above 840 px of its own width, offers two columns. <!-- upstream: 11859 -->
* `c.date` takes `width` (a `dateTime` column without one is now 20 ch, so its time is no longer cut), `c.number` takes `tint`, `useDataTable` takes `searchPlaceholder`, and the raw-table lint messages name `DataTable` with `variant: 'grid'`. <!-- upstream: 11774 -->
* basalt-ui/page: New useQueue hook opens the next item when an act takes the open one out of a list, and the "work a queue" recipe says when to use it. The mailbox block now does this: archive and delete show a toast with Undo, E archives the open mail and Z undoes. <!-- upstream: 11875 -->

### Changed

* `basalt-ui shot` records a card that the empty state does not draw as skipped, not failed, when the page still draws another anchor; it adds that state's full-page shot. <!-- upstream: 11712 -->
* basalt() groups what the entry imports into a few chunks (React, engines, charts, initial), so an app with many lazy routes no longer preloads hundreds of small files <!-- upstream: 11756 -->
* `Lightbox` touch gestures: a tap toggles the chrome only after the wait for a double tap, nothing pages or closes while the page is pinch-zoomed, and pinch zoom works on the picture. <!-- upstream: 11748 -->
* motion 15 is accepted beside 14.
* An app that draws `CartesianChart`, `Lines` or `Bars` loads about 13 kB less JavaScript (gzip): a log axis no longer brings `d3-scale`, and `BASALT`, `BP` and `p` no longer bring the palette derivation. An app that also draws `Heatmap` or `Treemap` saves about 10 kB.

### Fixed

* A single-value Combobox with options shows the label of its value once the options arrive after mount, not the raw value. <!-- upstream: 11767 -->
* A `variant: 'grid'` table wider than 1800 px no longer warns that it stays in the reduced tier. The `col` docs and the `basalt/primitive-bypass` help for mapped table rows now name `variant: 'grid'` for a matrix that must draw every column. <!-- upstream: 11755 -->
* A CartesianChart that follows another chart's cursor no longer draws its hover chip over one of its own x tick labels. <!-- upstream: 11697 -->
* MailList marks the one-line cuts of its sender, subject and snippet with data-shot-cut, so basalt-ui shot detect no longer reports them as craft-6/cut-text. <!-- upstream: 11822 -->
* A chart with `selection` now recompiles on its measured plot, so bars and custom marks that read `plot.plotWidth` or `plot.plotHeight` get the plot size, not the frame size. <!-- upstream: 11793 -->
* The page bar's tab strip brings the selected tab back into view when a late count widens it, unless the reader has scrolled it out of view. <!-- upstream: 11828 -->
* The High and Low captions of two line series no longer print over each other: a later series places its captions round the earlier ones. <!-- upstream: 11801 -->
* In a stack of charts, the pane that holds the focused datum keeps its hover chip, and a pane that tracks a focus draws none for another pane's datum.
* DocumentTabs reveals the shown tab as the page bar does, clear of the strip's padding, and leaves a tab wider than the strip where it is while part of it shows. <!-- upstream: 11837 -->
* The create-flow order dialog's review step shows the due day formatted like the preview, not as the raw YYYY-MM-DD value. <!-- upstream: 11874 -->
* A bottom `Sheet` resting below its full height no longer jumps up when a control far down its body is scrolled into view; only the body scrolls. <!-- upstream: 11889 -->
* A zone named in a chart legend is hidden and shown by its legend button, with its edge rules and edge ticks; the axis keeps its range. <!-- upstream: 11943 -->
* The expanded view of `ChartCard` draws its chart behind its own error boundary: a chart that throws there shows the error with Retry in the dialog, and a `chart` slot may call hooks. <!-- upstream: 11943 -->
* A `ChartCard` that loads again holds the line footer of its last ready frame, also after that footer or its end label changed. <!-- upstream: 11943 -->
* The `title` of a clipped legend label follows a changed label, note or value. <!-- upstream: 11943 -->
* A line colored by its own value (`colorBy`) prints one tooltip row; the second stays where its `format` prints something else. <!-- upstream: 11943 -->
* `IntervalTrack` draws a date axis when only `rowExtent` returns dates, not epoch milliseconds. <!-- upstream: 11943 -->
* A custom window of `RangeNavigator` keeps every point of its last day when the data is not at UTC midnight. <!-- upstream: 11943 -->
* The arrow keys step through chart items that share an x value on a chart with `focus`; ArrowRight no longer sticks on the first. <!-- upstream: 11943 -->
* The `doctor` site class clash check runs under Node again: check 12 printed "site class clashes not checked" instead of naming the classes. <!-- upstream: 11907 -->
* A second nav section with no label no longer crashes the phone section bar: it takes its first destination's name. <!-- upstream: 11955 -->
* `MailList` with a swipe set draws the underlay only while a row is dragged: with an `end` side every resting row showed it. A swipe side also takes a status tone, `{ action, tone: 'good' }`. <!-- upstream: 11924 -->

### Removed

* The `chat-thread-scroll` recipe and its `useStickToBottom` hook are gone: the `chat-thread` recipe draws its thread with `Conversation` from `basalt-ui/ai`, which keeps the reader's place. A copy in your app keeps working; replace it with `Conversation` for a chat thread. <!-- upstream: 11911 -->
## [3.60.0](https://github.com/jkrumm/basalt-ui/compare/v3.59.0...v3.60.0) (2026-12-26)
basalt-ui now holds the table, form, chart and live-data parts to their loading, empty and error states and fixes the races and stale values behind them, and adds `CardGrid` `split` layouts plus the `BandStrip` and `IntervalTrack` marks. Two changes need an edit: a Markdown twin fails the build where a page shows no single value, and the message keys `shell.showMore`, `shell.showLess`, `table.cellFilter` and `table.columnActions` are removed; run `basalt-ui migrate --from <previous version>` with your profile.


### Breaking

* A Markdown twin from `crawl.twins` writes each `{…}` in MDX prose as the built page shows it, and the build fails where the page shows no single value: `basalt-ui migrate --from 3.59.0 --profile site`. <!-- upstream: 10933 -->
* Removed the message keys `shell.showMore`, `shell.showLess`, `table.cellFilter` and `table.columnActions`, which no app could reach. Delete any overrides of them in BasaltProvider messages: `basalt-ui migrate --from 3.59.0 --profile app`. <!-- upstream: 11374 -->
* `buildPaletteCss` no longer emits the `[data-basalt-dense]` rule: put `data-density="dense"` on that element and read `--basalt-ctl-h`. See `basalt-ui migrate --from 3.59.0 --profile app`.

### Added

* Scatter takes a per-point opacity and hollow, and marks as a list of entries the reader toggles from the legend. <!-- upstream: 10526 -->
* basalt/short-hex at warn: a hex color of three or four digits inside a longer CSS string, such as a border, a shadow or a gradient, is a finding; color-literal passes it as an issue number. An issue number in a sentence stays valid. Run basalt-ui sync to take it. <!-- upstream: 10749 -->
* lint --no-oxlint leaves out the oxlint pass for a script whose own lint runs the preset over the same roots with --report-unused-disable-directives-severity=error and no basalt rule at warn. lint --changed asks git once for ignored files. <!-- upstream: 11291 -->
* `basalt-ui shot --profile app` takes `--own-states`, which limits a round to the manifest states on the path of a route you pass, instead of adding every state. <!-- upstream: 11394 -->
* AppShell can put your block at the top of the rail with `placement: 'top'`, and `mobileBar={{ more: false, action }}` gives the phone bar five places, a round action button in the middle and no More. Without these props nothing changes. <!-- upstream: 11498 -->
* CartesianChart and ChartCard panes take range: the reader drags, taps or uses Shift and the arrows to mark a stretch of the x axis, snapped to the data's buckets; it marks and never zooms. <!-- upstream: 11497 -->
* BandStrip can write state names in the band (short names, the legend goes once all are named), propose a stretch on click or Enter, hatch absence and draw as bare bands at 24 px and under; IntervalTrack has hatched and open series, warn and bad rings, selection and a figure at the end of each row. <!-- upstream: 11496 -->
* The Composer message box now attaches pasted or dropped files when `files` is set, and `onDraftChange` gives out the draft so your app can keep it. `about` shows removable chips above the text, returned in `onSend`, and `tall` starts the box three lines high. <!-- upstream: 11505 -->
* `BarListItem` is exported from `basalt-ui/cards` and `StandardSchemaV1` from `basalt-ui/router`. `Input`, `PasswordInput` and `Textarea` take `mono`. `DateStepper` takes `showDate` to print the shown day in its calendar button.
* `CardGrid` takes `split="2:1"` or `split="3:2"`: a lead card beside a narrower side, stacked while the grid is narrower than `wide`. <!-- upstream: 10855 -->
* The create-flow block's NewOrderDialog takes an optional onCreate, called when the reader places the order. <!-- upstream: 11000 -->
* `CartesianChart`, `Lines` and `Bars` take `morph`, off by default: the marks glide to new data in 200 ms, and stay immediate on the first draw, a resize, a canvas chart and under reduced motion. <!-- upstream: 11611 -->
* `ControlHome` takes `home="cell"` for one table row's control and `home="picker"` for a choice grid in the page body. Both pass `basalt/control-home` without a waiver. <!-- upstream: 11687 -->

### Changed

* shot --api asks each 2xx GET answer once per round (not event streams, writes runs or --film), and takes the phone's first screen from the page's own load. <!-- upstream: 10658 -->
* The edit hook answers without starting the CLI when no edited file can hold a finding: a file outside the install, one that is not lintable or one under no declared root. An edit of a dot path or a managed file is still checked first. Run basalt-ui sync to take it. <!-- upstream: 10747 -->
* The stop hook answers without starting the CLI when git lists no changed lintable file under the declared roots, so a turn that edited none ends about a second sooner. Run basalt-ui sync to take it. <!-- upstream: 10747 -->
* A hidden tab no longer refetches on stream frames: bindInvalidation marks the pushed queries and each mounted one is read once when the tab shows. A pushed query that feeds the title or a badge needs the new background: true, which keeps its fallback or safety poll running while hidden. <!-- upstream: 10994 -->
* An app build with basalt() scans only the basalt-ui files the app's imports run, so the stylesheet carries the parts it draws. The dev server still scans whole subpaths. App source outside the Vite root is read through a relative import or a workspace dependency, not through a path alias alone. <!-- upstream: 10657 -->
* A form binding always carries the field's name (`aria-label`, or `aria-labelledby` for an element label), so `<Select {...bind} options={SIDES} />` needs no second label; a hand-built `ControlBinding` now needs one of the two. <!-- upstream: 10852 -->
* The list-page and settings-page blocks draw Import, New part, Add to order, Export and Delete only when the matching port is passed, and the list page keeps search, filters, sort and the saved view in the address (partsControls). <!-- upstream: 11000 -->
* A card, chart, stat, list or table that takes your query as its phase now shows the loading, empty and error states basalt-ui shot asks for, so the query no longer has to go through shotState; keep shotState for text the page draws outside those parts. <!-- upstream: 11266 -->
* basalt-ui lint starts oxlint and stylelint once per ~128 KiB of file paths, not once per 200 files, so a large scan spends less CPU on linter startup. Findings are unchanged. <!-- upstream: 11366 -->
* `ControlHome home="view-mode"` now draws a plain box instead of a toolbar named "Filters", so a view switch can sit inside your own toolbar. Each control there is now its own tab stop. <!-- upstream: 11687 -->

### Fixed

* A page or global key no longer runs behind an open confirmation dialog: the keys wait until it closes. <!-- upstream: 10810 -->
* Closing a Peek after another history entry was pushed on the same page now closes it instead of undoing that entry, and a Toc click keeps the router's history state while a modified click on a contents link opens a new tab. <!-- upstream: 10603 -->
* A pushed query whose fetch is slower than the incoming frames now updates, and a frame no longer overwrites a pending optimistic() write with the old server value. <!-- upstream: 10605 -->
* useNow is current on every server render; zonedInstant lands a skipped wall time after the gap; persisted never migrates a newer envelope; leaving a frames() loop early ends the run and idles the store. <!-- upstream: 10627 -->
* A page aside without a state field shows its column again after its sheet was dismissed on a narrow page. <!-- upstream: 10750 -->
* Resizing a peek window by its north edge stops at the top of the screen, so its header stays reachable. <!-- upstream: 10750 -->
* Escape in a property list editor no longer closes it while a save is running, so a failed save is still shown. <!-- upstream: 10750 -->
* Closing a property list editor by Enter, Escape or a pick returns focus to its value instead of leaving it on the page body. <!-- upstream: 10750 -->
* Closing the phone More rail by Escape or a tap or drag on the page returns focus to the More button. <!-- upstream: 10750 -->
* The invisible remove button of a rail favorite no longer takes a tap on a touch screen; the tap follows the row. <!-- upstream: 10750 -->
* Collapsing the rail no longer opens the flyout of a parent row that was focused or hovered earlier. <!-- upstream: 10750 -->
* basalt/control-home no longer refuses a control whose value reads a property that is only called like a useState value, such as value={form.state.value}. <!-- upstream: 10749 -->
* basalt/label-literal no longer overflows the stack on two constants that alias each other. <!-- upstream: 10749 -->
* An in-app path link's href carries the router base path, so middle click, Cmd click and copy link open the right page. <!-- upstream: 10752 -->
* A field's useHref() on a store with resets gives the address that choosing the value gives. <!-- upstream: 10752 -->
* Text typed in a search or filter box just before a Back key or gesture is no longer written to the next page's address, and no longer draws the error page. <!-- upstream: 10752 -->
* `useMotionPreset` collapses when the system asks for reduced motion, not only when the app `MotionConfig` does. <!-- upstream: 10756 -->
* A `ConfirmDialog` that the parent opens again no longer shows the last rejection. <!-- upstream: 10756 -->
* A creatable `Combobox` lists a created value once when the caller also adds it to `items`. <!-- upstream: 10756 -->
* `DateTimePicker` and `DateRangePicker` drop an uncommitted draft when the parent opens them again. <!-- upstream: 10756 -->
* A server-rendered `Calendar` with no month and no value opens on the month of the app time zone, not the server one. <!-- upstream: 10756 -->
* `Input` keeps focus and caret when `start` or `end` appears while typing; passing either prop, even as `undefined`, draws the wrapper. <!-- upstream: 10756 -->
* Alt, Ctrl or Cmd with an arrow on a tab or header entry of a static site is left to the browser. <!-- upstream: 10756 -->
* The composer sends on Enter with no mention to pick and keeps a mention typed before; a refused block reports once. The copy button reads "Copy message": `ai.actionCopy` is now "message", so change an override to that word. <!-- upstream: 10773 -->
* The shipped blocks count deliveries in the next 7 days without overdue ones, print calendar days as that day in zones west of UTC, restore a new-order draft left on the first step, and show no count on a saved view that holds a search term. <!-- upstream: 10774 -->
* Recipes: the field-array form saves, chat shows a mid-stream error, a cancelled tool call reads as an error, the AI card aborts its request on unmount, CSV export neutralises formula cells, file drop takes the same file again, and the later language switch wins. <!-- upstream: 10775 -->
* A CheckboxMatrix toggle keeps the checked ids of rows and columns it is not shown, so a filtered matrix no longer drops grants. <!-- upstream: 10753 -->
* With a caller's ViewStore, no view is written until list() has resolved, so + View can no longer replace a stored view while the list is loading or after it failed. <!-- upstream: 10753 -->
* A view rename that the store refuses says the views could not be updated, not that the name is taken. <!-- upstream: 10753 -->
* The range filter's slider no longer rounds values from zero, so dragging one thumb keeps the other end as typed. <!-- upstream: 10753 -->
* An offline or failed Schedule says so and prints "Nothing else is planned" only once it has read its events. While offline, the footer, legend, tiles, strip and headline figure of StatCard, DataPanel and ChartCard print no number. EventList heads the right day Yesterday around a clock change. <!-- upstream: 10789 -->
* A swipe on a mail row now asks an action's confirm question before it runs, a mail list no longer jumps back to the last keyboard row when mail arrives, and a swapped list of the same length is asked for its next page. <!-- upstream: 10790 -->
* A disabled TagInput and a disabled menu SwatchPicker no longer submit their value with a native form. <!-- upstream: 10796 -->
* Pasting a list into a read-only TagInput no longer adds tags. <!-- upstream: 10796 -->
* A native form around FileUpload now posts the files the part lists, including dropped ones and without removed or refused ones. <!-- upstream: 10796 -->
* Shift+Tab in a SmartInput with its completion list open moves focus back instead of picking an option. <!-- upstream: 10796 -->
* The size of a Select built from parts now reaches its SelectTrigger instead of being dropped. <!-- upstream: 10796 -->
* DocumentTabs no longer moves focus to the neighbour later when a close was declined or is still pending. <!-- upstream: 10796 -->
* Tree logs why loadChildren failed, keeps folders opened during an async create open and no longer shows stale sticky parents after a filter is cleared. <!-- upstream: 10796 -->
* A save made offline now fails at once with the form's "request failed" sentence and is not sent later, because `createQueryClient` runs mutations with `networkMode: "always"`. To get the queue back, set `defaultOptions.mutations.networkMode` to `"online"`. <!-- upstream: 10811 -->
* ASTRO_PARTS names idle as the best render mode of ToastHost: its client:visible island never hydrated. <!-- upstream: 10932 -->
* Tables act on the rows the reader sees: select-all runs on matching rows only, a partial server total is hidden, two quick filter picks both stay, a progress range survives the URL, an open detail follows edits, and pager 'more' without a cursor draws pages <!-- upstream: 10607 -->
* A live frame that arrives while a saved change settles refetches its query once the settle has answered. <!-- upstream: 11075 -->
* DocumentTabs: closing a tab with a slow save no longer pulls focus back from the tab you moved to meanwhile. <!-- upstream: 11073 -->
* TagInput: disabled by its Field, it posts no tags and its remove buttons are off. <!-- upstream: 11073 -->
* FileUpload: after a form reset the input still holds the listed files, so the next submit posts them. <!-- upstream: 11073 -->
* FileUpload: a render while the file dialog is open no longer refills the input, so picking the same file again counts as a change. <!-- upstream: 11073 -->
* A number range filter whose bounds are off the slider step leaves the end open when a thumb is at the right end. <!-- upstream: 11073 -->
* Text typed while the next page loads is dropped even when the debounce fires or the box unmounts later, so it no longer lands on that page; a global search box drops it too. <!-- upstream: 11072 -->
* A table bound to a URL field no longer writes back a filter cleared outside the table before the previous pick had committed. <!-- upstream: 11072 -->
* short-hex no longer reports an issue number in a sentence that has a bare number or a word beside it. <!-- upstream: 11074 -->
* The basalt-site skill sends a part whose client:visible island never hydrates to client:idle. <!-- upstream: 11119 -->
* When events arrive after a loading phase, Schedule's month view now draws only the events that fit each day cell and "+N more". <!-- upstream: 11120 -->
* In the ai-external-runtime recipe, a cancelled or failed tool call keeps its reason as `errorText`. <!-- upstream: 11120 -->
* A link action that is disabled or loading is drawn as a disabled button, so neither a click nor Enter opens it <!-- upstream: 10989 -->
* A live channel no longer keeps every chunk it has read in memory until the connection closes <!-- upstream: 10989 -->
* cn merges the paren variable forms like their bracket forms, shadow-(--x) as the shadow value <!-- upstream: 10989 -->
* A streamed Markdown block keeps its DOM when it settles, and an unchanged text is not parsed again when its parent renders <!-- upstream: 10989 -->
* Another tab's appearance change, a failed object menu chunk, a throwing notify hook, a live query seeded by setQueryData, an offline state left during its hold and an accented tree filter now behave <!-- upstream: 10989 -->
* `WizardDialog` now shows the message of a failed save above the primary button, also when the server answers with field errors alone. <!-- upstream: 11014 -->
* "Reset all" in a row of filters now makes one history entry, appears on a deep link, and no longer resets a multi-select with an empty default that holds every option. <!-- upstream: 11014 -->
* `labelHidden` on a control registered with `createAppForm` now hides the label. <!-- upstream: 11014 -->
* A `useLocalControl` multi-select or range set back to its starting value now reads as unchanged. <!-- upstream: 11014 -->
* Counted tabs stay reachable with the Tab key when no option matches the value. <!-- upstream: 11014 -->
* A table detail with a form and no key shows the next record after Discard, instead of keeping the text of the last one, and an edited row that new data no longer holds keeps its text. State an app holds inside a detail body no longer survives a step to the next record. <!-- upstream: 11033 -->
* The unsaved changes question and `useFormDraft` compare a form with its current defaults, so a value typed back to a default that a push or a save replaced counts as an edit. <!-- upstream: 11033 -->
* `usePeek`'s own Escape and a link to another record ask `Discard unsaved changes?` before they drop typed text in the open `Peek` or `Dock`, and after Discard a body without a key shows the next record. `close`, `go` and `pin` still ask nothing. <!-- upstream: 11033 -->
* The settings page block keeps a saved choice after its parent renders again, instead of writing the first values back. <!-- upstream: 11033 -->
* A table filter undone by the browser's Back button before the page finished loading stays undone after the next sort. <!-- upstream: 11144 -->
* The short-hex lint rule reports a border colour again when the width is a variable, a CSS function or a keyword such as thin. <!-- upstream: 11144 -->
* FileUpload posts its listed files after a form reset that renders and after a disabled Field is enabled again, and a range slider over very large bounds keeps its maximum open. <!-- upstream: 11145 -->
* A synced setting changed while the server is unreachable stays on screen and is sent once the server answers again, instead of jumping back as if the server had refused it <!-- upstream: 11162 -->
* An outage that was still held back when the last connection listener left no longer shows as offline if the server answered in the meantime <!-- upstream: 11162 -->
* A disabled or loading action on a KanbanCard can no longer be used, as the primary action or as the only menu entry <!-- upstream: 11184 -->
* The assistant block takes the picked models and the answer ratings from the app (selectedModels, onModelChange, feedback, onFeedback) instead of holding them inside, seeded with two demo ids. <!-- upstream: 10656 -->
* useFormDraft keeps a restored draft when new default values reach the untouched form, instead of replacing the text and deleting the stored draft. <!-- upstream: 11224 -->
* A refused save from the schema of a `WizardDialog` form now shows its message on the review step, and "Reset all" restores an emptied or filled multi-select that starts with a selection. <!-- upstream: 11223 -->
* Lint no longer reads a batch as clean when a finding quotes No files found, --changed and the stop hook check files with non-ASCII names. A left-over recount copy no longer zeroes a waiver's held count, and sync keeps commas inside strings of the oxlint config. <!-- upstream: 11232 -->
* A disabled or loading KanbanCard action now dims, and a loading one reads aria-busy, as the card head's buttons do. <!-- upstream: 11253 -->
* A synced setting stays when an Eden transport cannot reach the server or a proxy answers a kept save with 502 or 503, and an outage the push channel saw with nothing mounted is no longer dropped. <!-- upstream: 11252 -->
* A shot round no longer reads an opaque color with a zero blue channel as no fill, names an API answer that stalls, passes event streams to the page, trusts a 304, and prints all in the detect table only for a finding in every viewport and scheme. <!-- upstream: 11265 -->
* An idle RunList (empty, waiting or failed runs only) no longer re-renders every second. <!-- upstream: 11032 -->
* A client table under a page filter no longer re-filters and re-sorts its rows when a re-render keeps the same ones. <!-- upstream: 11032 -->
* A search that cannot load now says so: the trigger's error label shows in a small dialog that a click or Escape closes, and the next click tries the load again. <!-- upstream: 11283 -->
* A table duration from 23.5 hours up reads as a day instead of 24 hr. <!-- upstream: 11034 -->
* A table delta that rounds to zero at its printed precision draws the dash instead of a chip with a raw float. <!-- upstream: 11034 -->
* migrate --check finds a removed prop behind an arrow or written bare. eject --raise writes a budget every command accepts. doctor skips commented-out config and copies a symlinked config file. fonts:css writes to --out=fonts.css. A command's --help prints that command alone. <!-- upstream: 11290 -->
* A second failed board move of the same card is announced to a screen reader again. <!-- upstream: 11034 -->
* A table with thousands of ticked rows no longer searches the whole selection once per row. <!-- upstream: 11034 -->
* An offline indicator that mounts late no longer reads offline while the server answers the polls; an answer with nobody listening now clears a held outage. <!-- upstream: 11301 -->
* A row open in the page aside follows edits: its title and body take the edited row, as a table's sheet does. <!-- upstream: 11302 -->
* A second init and the next sync keep a retuned accent: init takes what the run does not name from the recorded token row, and tokens:css --out says when a recorded sheet will be written back <!-- upstream: 11370 -->
* In a monorepo, doctor sees the shot round made in the app's folder, and a round in which no shot succeeded no longer silences the notice. <!-- upstream: 11371 -->
* doctor now passes what init wrote: a tokens install gets its lint script and the setup playbook, a site gets sitemap() wired and one to-do for site and crawl, and a root added by hand is floored at its own profile or that of the root around it <!-- upstream: 11402 -->
* `slider` controls now show their own value while dragged and write once on release or key step, so a URL field no longer navigates on every step. <!-- upstream: 11435 -->
* A custom date range no longer writes a half-typed year such as `0002`. <!-- upstream: 11435 -->
* `useFormDraft` no longer moves a signed-out draft to the account that signs in next: an owner-scoped form reads only its own key, so a 1.x draft is not carried over. <!-- upstream: 11435 -->
* A clearable string pick now keeps focus on first pick and on clear, and a numeric pick says why an option is disabled. <!-- upstream: 11435 -->
* `FormConfirmRow` now reports a rejected `onConfirm` through `reportError` instead of dropping it. <!-- upstream: 11435 -->
* A pointer move over linked charts reads each chart's box on the page once instead of once per tick label, and a resize compiles a chart once instead of twice. <!-- upstream: 11587 -->
* A table with phone="fields" and cardsBelow="always" puts a mono entity's id on the row's title line, as it does at the other card widths, instead of on a labelled line of its own. <!-- upstream: 10812 -->
* A BarList with bodyRows 1 is one row tall and draws its empty and error arms as one line, so a part of a whole fits one stacked row; bodyRows 2 now holds two rows instead of three <!-- upstream: 10851 -->
* A series group may be named `status-*` (`groupTokens('status-page', …)`): only the group `status` and the five status tones are basalt’s.
* A chart's High and Low captions move off lines, rules and dots, and are never hidden. A sparkline's threshold name sits 4 px off its rule, on the edge its line leaves clear, fluid sparklines included; a server render keeps the start edge. <!-- upstream: 10853 -->
* A CopyButton's name follows each language's word order (`Nachricht kopieren`, `复制消息`), ordered by the new message `common.copyNamed`; a pack of your own adds that key, and overriding `common.copy` alone no longer changes a labelled button's name. <!-- upstream: 10984 -->
* The create-flow block's default due day counts the lead time from today in the app's zone, not from the UTC day. <!-- upstream: 10992 -->
* A window focus or reconnect no longer refetches a ticker or pushed liveQuery while a mutation holds it, so the server's old value cannot replace a pending optimistic write; optimistic() also refetches the targets of a shorter key when a longer key under it settles last. <!-- upstream: 10993 -->
* Stat cards no longer leave a blank gap in two layouts: a cell with a `sub` but no delta, meter, chart or rows draws it on the delta line, and a row-stretched card grows its inner well. <!-- upstream: 11015 -->
* A server's field error that no field on screen shows is the form's message, and it no longer holds the form from the next submit <!-- upstream: 11023 -->
* A `Tree` fetches a `'load'` folder again after an edit inside it, so it no longer shows the list from before; an `edit` handler that writes asynchronously returns its promise so the fetch waits for it. <!-- upstream: 11028 -->
* A useHotkey key that types a character no longer fires while a ConfirmDialog or AlertDialog is open, unless its target is inside that dialog <!-- upstream: 11043 -->
* A page action with a link now takes `disabled` and `loading`, and while either holds it draws a disabled button or menu item instead of a link that still navigates. <!-- upstream: 11134 -->
* A commented JSONC config keeps its strings as written: a string holding ",]" or ",}" is no longer altered when the CLI reads the file. <!-- upstream: 11289 -->
* Past `Schedule` events, the `KanbanCard` chip with choices and `DocumentTabs` pass axe in both themes. A tab's close button has no accessible name now: tests find it by `[data-document-tab="close"]`. Close is also in the tab's context menu and, for the shown tab, the trailing menu. <!-- upstream: 11439 -->
* A detail shown in a `PageAside` now redraws with the table, so a value it reads outside its row, such as a currency or a newer callback, no longer stays as it was at the tap. <!-- upstream: 11379 -->
* A build of a standalone Astro site, with basalt-ui in its own node_modules, no longer ships classes of basalt-ui files the site never reaches. <!-- upstream: 11444 -->
* `basalt/untrusted-markdown` no longer refuses an iframe `srcDoc` whose `sandbox` holds `allow-same-origin` without `allow-scripts`: that frame runs no script, so a mail reader can size it and listen to its keys. <!-- upstream: 11573 -->
* Doctor check 12 asks for a ToastHost only in app roots: a parts library leaves the host to the consuming app, and a ToastHost named in a comment no longer counts. <!-- upstream: 11580 -->
* basaltAstro() reads the site's configured srcDir for the parts it styles, not only its default source folder. <!-- upstream: 11444 -->
* A Lightbox with one picture draws no previous or next arrows and no "1 of 1" counter. <!-- upstream: 11609 -->
* DataTable rows are now level, and each row's checkbox and menu are named after the record ("Select Rent", "Actions for Rent"). Grid-variant tables size the name column to the names unless a width is set, and phone card rows draw no vertical rules. <!-- upstream: 11660 -->
* Chart axes and labels measure Chinese, Japanese and Korean characters at full width, so date ticks in those languages no longer draw over each other. <!-- upstream: 11669 -->
* A `pushed` or `ticker` `liveQuery` no longer polls while an `optimistic` write to it is pending, so it cannot show the old server value over the new one; polling resumes when the write settles. <!-- upstream: 11678 -->
* quality.axe no longer counts a popup that was already on screen as the one its opener should open, and quality.textSpacing no longer reports a box that was clipped before the spacing was added. <!-- upstream: 11764 -->
## [3.59.0](https://github.com/jkrumm/basalt-ui/compare/v3.58.0...v3.59.0) (2026-12-24)
Scatter can now leave the focused point's x value off the axis, for a chart that withholds it in its tooltip. SiteTimeline pin labels stay one line apart away from a note.


### Added

* Scatter: x.readout: false draws no x value on the axis for the focused point and keeps the ticks, for any focused point; the tooltip is unchanged. <!-- upstream: 10528 -->

### Fixed

* SiteTimeline: a note on one pin label now lowers only the labels under it, so a stack elsewhere on the axis stays one line apart. <!-- upstream: 10547 -->
## [3.58.0](https://github.com/jkrumm/basalt-ui/compare/v3.57.0...v3.58.0) (2026-12-24)
A confirm dialog can now word its Cancel button for your question and carry your own test ids.


### Added

* ConfirmDialog takes `cancelLabel` for the Cancel button and `testIds` for the panel and both buttons. <!-- upstream: 10484 -->

### Fixed

* SiteTimeline: filled spans show on the canvas, a pin row is one line high unless a label has a note, stems use the faint ink, and tighter label widths keep pins on lower rows. <!-- upstream: 10487 -->
## [3.57.0](https://github.com/jkrumm/basalt-ui/compare/v3.56.0...v3.57.0) (2026-12-24)
A scatter chart can now say what a point stands for in your own tooltip rows. The browser bar follows the color scheme the reader picked.


### Added

* Scatter takes tooltip.rows: the focused point's tooltip shows these rows under its name, in place of the y and x rows. <!-- upstream: 10423 -->
* `SiteHead` takes `type="profile"` (`og:type` profile, no article tags) and `viewportFit={false}`, which writes the viewport without `viewport-fit=cover`. <!-- upstream: 10424 -->
* Static parts take the options a site needs: SiteFacts valueSize large (32px bold figures in a dense row), SiteDayBars draw (bars drawn in once), SiteIndex markResting (the row open at rest is highlighted and data-active once in view), and SiteIndexRow headingLevel, media and data-* attributes <!-- upstream: 10427 -->
* Photo takes fit="natural" for a picture of unknown size in running text: its own size up to the container width, never cropped, with the fallback in the line when it fails. <!-- upstream: 10457 -->
* Scatter takes marks: lines, rings and halos drawn under the points on the plot scales, without taking the pointer or a click. <!-- upstream: 10430 -->

### Changed

* DatePicker clears on a preset with an empty value (onValueChange now takes null) and takes one action button in its popup. <!-- upstream: 10431 -->

### Fixed

* The browser bar now takes the color of the scheme the reader picked, after a switch and after a reload, and follows the system again on auto. <!-- upstream: 10369 -->
* `basalt/control-home` passes a `NativeSelect` named by `aria-label` with no `FormField`, unless `useState` or `useReducer` holds its value. <!-- upstream: 10435 -->
* Following a link in an AppShell app keeps the Tree's active row in view in the rail: router scroll restoration no longer puts the rail back over the reveal, and back and forward still restore it. <!-- upstream: 10426 -->
## [3.56.0](https://github.com/jkrumm/basalt-ui/compare/v3.55.0...v3.56.0) (2026-12-24)
An action can now ask first: `confirm` opens one `ConfirmDialog` on every door that runs it, and a picture that fails draws a quiet fallback in its own box instead of the broken-image glyph. PageBar actions take `loading` and `disabled`, and two fixes land: a columns table's value wraps on a phone, and the site's motion toggle hides where JavaScript is off.


### Added

* A destructive action can ask first: `confirm: { title, description?, label? }` on an Action opens one `ConfirmDialog` on every door that runs it (menus, bulk bar, palette, chord). `ConfirmDialog` is new at basalt-ui/ui/confirm-dialog; onConfirm may return a promise. <!-- upstream: 10152 -->
* Photo part: a picture that never shows the broken-image glyph. A missing or failing src draws a quiet fallback in the picture's own box, fallback takes a node or none, and a changed src tries again. <!-- upstream: 10318 -->
* phaseTag (basalt-ui/cards) says what a phase, a query or a combineQueries result shows, so page code reads no query flags. <!-- upstream: 10350 -->

### Changed

* PageSummary says "You are offline" for a paused first read instead of drawing a loading skeleton. <!-- upstream: 10350 -->

### Fixed

* A columns table's value sub line wraps on a phone instead of ending in an ellipsis <!-- upstream: 10332 -->
* SiteMotionToggle is hidden where scripting is off: with JavaScript disabled the button showed and did nothing. <!-- upstream: 10417 -->
## [3.55.0](https://github.com/jkrumm/basalt-ui/compare/v3.54.0...v3.55.0) (2026-12-24)
A dot chart, a date and time picker, a mail list that groups and pages, and new static parts for dense indexes and timelines. Long category names now wrap instead of being cut, and a table's phone card no longer clips a value.


### Added

* SiteMotionToggle in basalt-ui/static: one icon button that pauses the motion of a page, remembers the choice for the visit and hides under reduced motion; its script joins siteScript(). <!-- upstream: 10027 -->
* SiteIndex, SiteIndexGroup and SiteIndexRow on basalt-ui/static: a dense list whose rows open a preview beside it under a mouse, or under the row by a button on a phone, with every preview in the HTML. <!-- upstream: 10041 -->
* SiteTimeline and SiteDayBars (with SiteDayBarsGroup for a shared cursor) are new static parts, and SiteFacts takes up to eight facts with density=dense. <!-- upstream: 10042 -->
* `Scatter` in `basalt-ui/charts` draws named points on two numeric axes, focuses the point nearest the pointer, keeps labels off each other and off the dots, and takes linear or log axes in either direction. <!-- upstream: 10076 -->
* `DateTimePicker` picks a day and a time of day as local wall time `YYYY-MM-DDTHH:mm`, with caller-worded presets, a native time input and Done; `DatePicker` takes the same optional `presets` (days), which commit and close. <!-- upstream: 10091 -->
* MailList groups by a caller function, loads more pages, has a compact density, selects ranges, takes j and k and swipes on touch; MailThread takes a custom message body and keys attachments by id. <!-- upstream: 10090 -->
* `basalt-ui docs <Type>` answers for a type a part's signature names, exported or not: its definition, the import specifier or "not exported", and the parts that take it; a miss names the nearest types beside the nearest parts. <!-- upstream: 10192 -->
* `basalt-ui/router` exports `useRouteRetry(reset)`, the retry of a failed route that the `route-error.tsx` scaffold wrote by hand. A retry that fails again now puts focus back on the button. <!-- upstream: 10316 -->
* PageBar actions take loading and disabled: a loading action draws the button busy state (a spinner, the width kept) and does not run; a disabled one is inert. In the More menu either is an inert item that a screen reader hears as busy. <!-- upstream: 10317 -->

### Fixed

* A category axis no longer cuts names that do not fit side by side: it breaks them over two lines at a space or a soft hyphen, else steps them onto two rows; an ellipsis is the last resort. <!-- upstream: 10025 -->
* A site with styles of its own takes basalt-ui without surprises: digits in headings keep their width, lint skips what git ignores, init writes no Layout.astro beside your own layouts, and doctor warns on a class name that is also a Tailwind utility. <!-- upstream: 10038 -->
* A y axis title on a narrow chart, whose labels stand inside the plot, is no longer cut off at the left edge. <!-- upstream: 10076 -->
* A PageBar with many tabs scrolls its tabs instead of squeezing the filter beside them, so the filter's label and value stay whole; the +N fold button is at least 44 px wide on a touch screen. <!-- upstream: 10303 -->
* The diagram check refuses a label wider than its box and an arrow drawn through a text, so a README picture fails at build time instead of on GitHub <!-- upstream: 10311 -->
* A DataTable phone card no longer clips a status or a change beside a wide value: the second takes its own line. <!-- upstream: 10309 -->
## [3.54.0](https://github.com/jkrumm/basalt-ui/compare/v3.53.0...v3.54.0) (2026-12-24)
A card, table or summary can now take its phase from several queries at once, with one Retry for the queries that failed, and a one-line entity link has the 24 px hit area. Redirects can keep the screenshot state, and `basalt-ui shot detect` reports cut text and empty tiles.


### Added

* `combineQueries` (`basalt-ui/cards`) joins the query results behind one card, table or summary into one value for `phase`, with one Retry that refetches only the failed queries. <!-- upstream: 10153 -->
* Redirects can now keep `?shot-state` with `keepShotState` from `basalt-ui/data`, without a lint waiver. <!-- upstream: 10154 -->
* `basalt-ui shot detect` now finds cut text (mark a meant cut with `data-shot-cut="<reason>"`) and, on a site, a largely empty grid tile and a lone last tile, and it no longer reports a drawing layered over its own labels. <!-- upstream: 10026 -->

### Fixed

* Table: a one-line entity name link has a 24 px hit area (44 px on touch) without changing the row height. <!-- upstream: 10215 -->
* The edit hook now answers for a file in a git worktree with that worktree's own manifest, lint bin and findings, instead of staying silent; run basalt-ui sync to take the new hook. <!-- upstream: 10191 -->
## [3.53.0](https://github.com/jkrumm/basalt-ui/compare/v3.52.0...v3.53.0) (2026-12-24)
A grouped table now reads on a phone, with each group and the summary on one line and the unit on every sum. A fields card can leave out what a record does not have.


### Added

* A fields card can leave an absent field out, label included, with the table option phoneBlank; the wide table keeps the dash. <!-- upstream: 9675 -->
* BandStrip takes y.gutter, and in a card's panes the shared gutter, so a strip stacked under a chart starts and ends on the chart's columns. <!-- upstream: 9859 -->

### Changed

* The command palette's default rank now puts record groups above command groups when a record matches the query better, such as at a word start against scattered letters. <!-- upstream: 9829 -->
* The FormField docs name what labelHidden costs an app entry and show the free way to name a lone control, aria-label. <!-- upstream: 10089 -->

### Fixed

* On a phone card tier a group row and the summary row are one line each, and their money reduces carry the currency. <!-- upstream: 9675 -->
* A column stacked from two or more bar series no longer prints one unnamed segment's value on the y axis while hovered. <!-- upstream: 9680 -->
* A Kanban card's rename field takes focus when it opens, not a frame later. <!-- upstream: 9689 -->
* A loading, empty or failed table keeps the columns its loaded rows show, so they no longer shift when the data arrives <!-- upstream: 9780 -->
* DataPanel no longer clips a table's footer row: a table with a footer is shown uncut, unless it fills the panel and scrolls on its own. <!-- upstream: 9799 -->
* The managed editor hook keeps its once-per-session markers in one per-user temp directory and removes them after a week, instead of leaving one file per session in TMPDIR for good. <!-- upstream: 9890 -->
* A change badge in a phone table row keeps its full width: the text beside it gives way first, and the badge is never cut. <!-- upstream: 10029 -->
* A page without AppShell now stands on the canvas and ink tokens, not the browser's own white or black. <!-- upstream: 10060 -->
* On a content site, the Footnotes heading GFM writes for screen readers stays hidden under Astro's MDX instead of showing on the page. <!-- upstream: 10066 -->
* reveal and scroll-stagger animate in a minified production build: the CSS minifier folded their animation shorthand and timeline into a value browsers reject. <!-- upstream: 10079 -->
## [3.52.0](https://github.com/jkrumm/basalt-ui/compare/v3.51.1...v3.52.0) (2026-12-23)
`batchWrites`, exported from `basalt-ui/router`, lets you set and clear several control fields in one navigation with one history entry, so one Back undoes the whole batch. Stacked ChartCard panes no longer clip y tick labels that get wider after the first layout.


### Added

* SiteDiagram draws a diagram that changes from scene to scene while the page scrolls, and basalt-ui diagram writes the same scenes as light and dark SVG files for a README. <!-- upstream: 9547 -->
* batchWrites from basalt-ui/router writes several control fields, sets and clears, in one navigation with one history entry. <!-- upstream: 9566 -->
* The new `ink-fall` class in `basalt-ui/static` gives one marketing wordmark per page an ink that falls to the faint tone. The gradient-text rule now says it does not read stylesheets. <!-- upstream: 9597 -->
* PanelRail takes onPartFailure, called when a chunk it loads after the first paint does not arrive, so an app can say so and offer a reload. <!-- upstream: 9666 -->

### Fixed

* toErrorMessage reads an error body's sentence (detail, message or error) instead of its JSON, so a server 422 with a detail reads as that detail <!-- upstream: 9554 -->
* Stacked ChartCard panes no longer clip y tick labels that get wider after the first layout: the shared gutter follows the widest current label, wider or narrower. <!-- upstream: 9528 -->
* A two-line table cell keeps the row inset, and with a tag its title stays on one line; on a phone the tag ends the second line. <!-- upstream: 9658 -->
## [3.51.1](https://github.com/jkrumm/basalt-ui/compare/v3.51.0...v3.51.1) (2026-12-23)

### Fixed

* A query that never loaded keeps its error on every frame while it refetches, and no longer flips back to the loading state until data arrives. <!-- upstream: 9440 -->
## [3.51.0](https://github.com/jkrumm/basalt-ui/compare/v3.50.0...v3.51.0) (2026-12-23)
Bar series can now be drawn as blocks of a unit: a count per category shows one block per unit, and `enterDelay` arrives once per block. A series past the unit limit falls back to a solid bar, so a large count stays readable.


### Added

* A bar series takes unit and unitMax: a bar is drawn as whole blocks of that size, and enterDelay is asked once per block. <!-- upstream: 9423 -->

### Fixed

* A bar series with enterDelay now holds each bar back in the browser; before, the chart's first re-render drew every bar at once. <!-- upstream: 9423 -->
* An Input with an end slot pads for the slot's own width, so a long value no longer runs under it and ends in an ellipsis until the field is focused. <!-- upstream: 9426 -->
## [3.50.0](https://github.com/jkrumm/basalt-ui/compare/v3.49.0...v3.50.0) (2026-12-23)
Form fields take a label that is there for a screen reader only and takes no room, for a control whose value already names it. Month views draw only the events that fit a day's cell, and the landing skill ports a page you name value by value.


### Added

* FormField takes labelHidden: the label is for a screen reader only and takes no room, for a control whose value names it. <!-- upstream: 9405 -->

### Changed

* The landing skill reads your taste file, ports a page you name as the look value by value, and sends each tour to the dev address where you can mark the page. <!-- upstream: 9364 -->

### Fixed

* Month view draws only the events that fit in a day's cell, and '+n more' counts the rest, so a busy day no longer spills past its cell onto the next week's day numbers. <!-- upstream: 9404 -->
## [3.49.0](https://github.com/jkrumm/basalt-ui/compare/v3.48.0...v3.49.0) (2026-12-23)
Basalt UI now enforces the copy caps on app text: an app label over 4 words, a subtitle or caption over 5, a tooltip over 8 or an info text over 25 fails `basalt-ui lint` and the edit hook refuses it. Cut such text before you upgrade, then run `basalt-ui sync` to take the error level.

The release also fixes legend swatches and the frame checkbox so they use the chip radius, keeps the shown document tab in view on narrow screens, and leaves unused static styling out of built Astro sites.


### Changed

* The edit hook now refuses an app label, subtitle, tooltip or info over its word cap: basalt/app-copy moved from warn to error. <!-- upstream: 9357 -->

### Fixed

* Core legend swatches and the frame checkbox use the chip radius; rounded-xs wrote no rule, so they drew square. <!-- upstream: 9830 -->
* Open combobox and autocomplete lists no longer hide the rest of the page from assistive technology, and the searchable Select and ModelPicker popups have an accessible name. <!-- upstream: 9847 -->
* DocumentTabs brings the shown tab into view when it becomes shown from outside the strip, such as by a route, so a narrow screen no longer shows another document's tab. <!-- upstream: 9243 -->
* A built Astro site's stylesheet now leaves out styling for static parts your site never imports. <!-- upstream: 9853 -->
## [3.48.0](https://github.com/jkrumm/basalt-ui/compare/v3.47.1...v3.48.0) (2026-12-23)
A read-only result list can now drop its column menus and its row tab stop, so a page with a list of results no longer adds keyboard stops that do nothing. The focus ring on links, headings and sort heads in the static, page and table parts draws again, after a radius name the theme never declared had left it unstyled.


### Added

* useDataTable takes columnMenu: false (plain headers, no column menu) and onRowActivate: false (rows open nothing), so a read-only result list without ticks, nesting or the grid look holds no tab stop of its own unless it scrolls or a cell has its own control. <!-- upstream: 9771 -->

### Fixed

* Links, heading anchors and sort heads in the static, page and table parts round their focus ring again: they named a radius the theme does not declare, so no rule was written for it. <!-- upstream: 9825 -->
## [3.47.1](https://github.com/jkrumm/basalt-ui/compare/v3.47.0...v3.47.1) (2026-12-23)

### Changed

* Sites built with `basaltAstro()` now ship a smaller base stylesheet, about 5 kB gzip less on a large site, because a build only scans the package files your imports run. <!-- upstream: 9777 -->

### Fixed

* Open select, combobox and autocomplete popups sit inside a named region landmark, so axe no longer reports them under its region rule. <!-- upstream: 9707 -->
## [3.47.0](https://github.com/jkrumm/basalt-ui/compare/v3.46.1...v3.47.0) (2026-12-23)
Line charts keep two end labels in the order of their lines and draw no leader on the last x, and a narrow line chart keeps its y labels outside the plot where data would run under them. A SiteHeader menu entry takes lang, hrefLang and data attributes, and the current entry is marked.


### Added

* A SiteHeader menu entry takes lang, hrefLang and data attributes on its anchor. <!-- upstream: 9724 -->

### Changed

* A Ring with tone current draws its track in the surrounding ink at low opacity, so arc and track both belong to the button or fill around it. <!-- upstream: 9740 -->

### Fixed

* SiteHeader shows which menu entry is current and keeps each bar item on one line. <!-- upstream: 9724 -->
* Line charts name their lines in the order the lines end, draw no leader on the last day, and on a narrow chart keep the y labels in their own column when a line or dot would run under them. <!-- upstream: 9725 -->
* A `RowList` with a `status` starts the status of every row at one x, whatever the width of the figure beside it. <!-- upstream: 9737 -->
## [3.46.1](https://github.com/jkrumm/basalt-ui/compare/v3.46.0...v3.46.1) (2026-12-22)

### Fixed

* axe no longer reports "region" for an open menu, context menu or tooltip: each popup sits in its own named landmark, translated with the new messages base.popup.menu and base.popup.tooltip. <!-- upstream: 9641 -->
## [3.46.0](https://github.com/jkrumm/basalt-ui/compare/v3.45.1...v3.46.0) (2026-12-22)
Tables and cards get finer control over numbers and groups: digits and money tones on number and money columns, and checkbox selection and start-closed options on grouped rows. A KanbanCard also keeps the title you were typing when the card unmounts, such as on a route change.


### Added

* c.delta takes digits, c.money takes a tone from its value and row, group and nested take startClosed, and with selection on a group row carries a checkbox over all its rows. <!-- upstream: 9453 -->

### Changed

* A number column with digits now writes that many decimals at least as well as at most (4 reads 4.0 with digits 1). <!-- upstream: 9453 -->

### Fixed

* KanbanCard saves the open title field when the card unmounts, such as on a route change, instead of dropping the typed title <!-- upstream: 9682 -->
## [3.45.1](https://github.com/jkrumm/basalt-ui/compare/v3.45.0...v3.45.1) (2026-12-22)

### Changed

* The load error quotes a capitalised title (Could not load “Deploys”.), and the Retry line of frames sharing a source names a card by its error label when it has no title <!-- upstream: 9441 -->

### Fixed

* A scrolling linked list in RowList or BarList draws its whole focus ring, a failed MiniBars capsule is broken near its top so it reads without color, and a failed PageSummary wraps its message on a phone <!-- upstream: 9441 -->
## [3.45.0](https://github.com/jkrumm/basalt-ui/compare/v3.44.0...v3.45.0) (2026-12-22)
DataTable can now turn column resizing off, and a brand button's ring follows the ink around it. A site root that renders CopyButton outside an island fails its build from this version, so run `basalt-ui migrate --from 3.44.0 --profile site` before you upgrade.


### Breaking

* doctor no longer asks a site root importing ui/copy-button or ui/table for the parts profile. basaltAstro() now fails a build on a CopyButton outside an island; wrap it in a client:visible island. Run basalt-ui migrate --from 3.44.0 --profile site. <!-- upstream: 9640 -->

### Added

* Ring tone current takes the surrounding ink, so a bare arc sits on a brand button <!-- upstream: 9617 -->
* useDataTable takes resizable: false, which draws no column resize handle, offers no width preset or width reset and ignores stored widths. <!-- upstream: 9625 -->
## [3.44.0](https://github.com/jkrumm/basalt-ui/compare/v3.43.0...v3.44.0) (2026-12-22)
KanbanCard can be renamed from outside the card: pass `renaming` and `onRenamingChange` to open and close its title field from an app command or a double click. Turning `renaming` off saves the title, as leaving the field does.


### Added

* KanbanCard takes renaming and onRenamingChange, so an app command or a double click opens the same title field as the card menu. <!-- upstream: 9594 -->
* Board columns take a menu of actions, drawn behind a button in the column head and on a right click there. <!-- upstream: 9577 -->
* defineCommands takes a second argument, { singleKeys: false }, that leaves the shell's "?" shortcut list and the record j and k unbound, so an app can own those keys (WCAG 2.1.4). The entries stay listed and Mod+K and Mod+B still bind. <!-- upstream: 9626 -->

### Fixed

* The icon strip of a PanelRail is a navigation landmark named by the rail's aria-label, so a page with a rail passes axe's region rule. <!-- upstream: 9624 -->
## [3.43.0](https://github.com/jkrumm/basalt-ui/compare/v3.42.0...v3.43.0) (2026-12-22)
A figure in `StatCard`, `StatCell` or a `SiteFacts` fact can now wear the color of its chart series and stay readable. With your own series colors, run your `tokens:css --extra` command again.


### Added

* `StatCard`, `StatCell` and a `SiteFacts` fact take `series`, a `groupTokens` ref: the figure wears the hue of its series, at text contrast. `tokens:css --extra` now writes a `--basalt-<group>-<key>-ink` beside every series color; run it again to get them. <!-- upstream: 9332 -->
## [3.42.0](https://github.com/jkrumm/basalt-ui/compare/v3.41.0...v3.42.0) (2026-12-22)
Updating the basalt-ui package gives your app quieter muted text in dark mode, in-place card renaming on a Board, a faster-opening Lightbox and readable messages when the server refuses a save. Astro sites with their own token sheet now show the declared fonts, AppShell gains an optional glass material, and every site must now pass `skipLabel` to SiteHeader.


### Breaking

* In forced colors the Switch thumb and primary Button keep a border. SiteHeader has a skip link to the main element with id main (mainId); skipLabel is now required. A SiteCodeBlock wider than its frame is a named tab stop (scrollLabel). Run basalt-ui migrate --from 3.41.0 --profile site. <!-- upstream: 9399 -->

### Added

* A DataPanel can now draw a table edge to edge: `bodyInset="none"` with a `DataTable` body aligns the first column under the card title and gives the table the reclaimed width. The default look is unchanged. <!-- upstream: 9092 -->
* Tree takes labelTooltip: the whole text behind a shortened header label, shown on hover and keyboard focus. <!-- upstream: 9133 -->
* `Ring` takes `label={false}`: the bare arc with no text, 16 px or the size its `className` gives it, for a control that already has its words. <!-- upstream: 9251 -->
* `SiteField` shows an error line under the control: `error` for a message the page already knows, `invalidMessage` for one shown while the browser marks the field `:user-invalid`, with no script. <!-- upstream: 9434 -->
* AppShell takes material="glass": the rail, header, column and phone section bar share one translucent blurred tint and the section tray turns translucent too, while the work surface stays opaque; a reader who asks for reduced transparency gets the solid frame. <!-- upstream: 9436 -->
* `KanbanCard` renames its title in place: pass `onRename`, then choose Rename in the card menu or press F2 with focus on the card; Enter or leaving the field saves, Escape cancels. Apply the new title yourself, optimistically. <!-- upstream: 9476 -->
* `Board` takes `reveal={cardId}` to scroll to a card, in a `virtual` column too. To show the same card again, pass `undefined` first. <!-- upstream: 9476 -->
* basalt-ui shot detect reports two controls whose boxes overlap (craft-6/control-overlap, P1). <!-- upstream: 9456 -->

### Changed

* Each landing arm now builds a whole page, not a first screen: one identity from hero to close, every section finished at 1440 and 390 in both schemes and looked at by the builder before the owner's tour, with up to four tours planned. <!-- upstream: 9088 -->
* The spotlight utility now draws free-planning-poker's original spotlight: six very faint beams from the two top corners that fade in and sway sideways, instead of the two stronger strips. <!-- upstream: 9228 -->
* In dark, muted text is now clearly quieter than ink, so headings and values stand out from labels. Faint text is a little darker too. If a part of yours used muted text for something a reader has to notice, give it ink. <!-- upstream: 9318 -->
* The Lightbox thumbnail strip draws only the thumbnails near its middle, so a gallery of thousands opens quickly, and a drag along the strip changes the picture. <!-- upstream: 9439 -->
* The editor hook names the skill to load before the first UI edit: that one edit is refused once per session with the hint, and the retry passes. The page rule opens with what a page must read like. <!-- upstream: 9458 -->

### Fixed

* In the collapsed sidebar, Tab now leaves a section's flyout for the next row or the page content, instead of restarting at the top of the page. <!-- upstream: 9242 -->
* On an Astro site with its own token sheet, body and code text now use the fonts BasaltFonts declares instead of falling back to the system font. BasaltFonts no longer preloads any font, so text paints sooner. <!-- upstream: 9318 -->
* The increased-contrast block that follows the system setting now yields to any explicit data-contrast value, so data-contrast=off restores the standard palette while the system asks for more. <!-- upstream: 9437 -->
* A save the server refuses through an Eden client shows the body's sentence in the form, toast or card, not its raw JSON, and its field errors reach their fields. <!-- upstream: 9452 -->
* Chart roles follow the app's language pack: the engine no longer names the chart role in English in the server picture or the client draw. <!-- upstream: 9505 -->
## [3.41.0](https://github.com/jkrumm/basalt-ui/compare/v3.40.0...v3.41.0) (2026-12-21)
This release adds DTCG token export with an increased-contrast sheet, and a `flush` option on SitePhoneFrame for children that bring their own edge. It also fixes what the dense apps showed: DocumentTabs draws its tabs at the small text step, and the Tree header's buttons show a tooltip with their name.


### Added

* tokens:css takes --format dtcg: DTCG 2025.10 token files and a resolver with light and dark sets, accents and scalars <!-- upstream: 9016 -->
* Increased contrast: a prefers-contrast sheet and DTCG contrast sets <!-- upstream: 9028 -->
* `cta-shine` in `basalt-ui/static.css` animates the call to action of a page that sells: on hover and focus a band of light sweeps across the fill and a soft glow of the brand color comes up, timed from the motion tokens, with the glow alone under reduced motion. <!-- upstream: 9065 -->
* SitePhoneFrame takes flush, which leaves the screen to the child and draws no inner frame or band, so a child with its own edge shows in one bezel. <!-- upstream: 9064 -->
* Spotlight utility for the site sheet: two soft beams of the brand fill from the top corners that sway slowly, on one class so an app needs no mask of its own. <!-- upstream: 9066 -->
* A parts app can now import the types PaletteGroup, PaletteResult, PaletteRow and PaletteSource from the root basalt-ui entry, so it no longer re-declares them by hand. <!-- upstream: 9068 -->

### Fixed

* shot detect no longer reports the phone frame's device corners as an off-scale radius: the body and screen of SitePhoneFrame are a picture of hardware, left out of the radius steps. <!-- upstream: 9001 -->
* DocumentTabs draws its tabs at the small text step, with a hairline under the strip. <!-- upstream: 9051 -->
* The Tree header's buttons show a tooltip with their name. <!-- upstream: 9052 -->
* count-up keeps its thousands separator while it counts: a figure over 999 reads 0,000 at the start of the count, and the separator is the symbol of the counter-style basalt-count-separator, which a site redefines for another locale. <!-- upstream: 9063 -->
## [3.40.0](https://github.com/jkrumm/basalt-ui/compare/v3.39.0...v3.40.0) (2026-12-21)
This release gives a photo gallery the Lightbox slots it needs: per-picture actions, srcSet and sizes, your own image element, keys, and touch controls where a tap hides the chrome and a swipe down closes the viewer. It also adds StaticTable, a table drawn from data, and two chart recipes, context-meter and horizon.


### Added

* Board slides a moved card from its old cell to its new one on the base motion step, and jumps under reduced motion. <!-- upstream: 8880 -->
* `border-beam-run` in `basalt-ui/static.css` is a ring of light that shows and turns only while its element is `aria-busy="true"` and goes out when the work ends; the home page's guided session wears it. <!-- upstream: 8918 -->
* Two chart recipes: context-meter, a Waffle of one cell per thousand tokens with a neutral free category that fills the window, and horizon, one series folded into three overlaid bands in a 56 px row. <!-- upstream: 8919 -->
* Lightbox takes `actions` for header buttons, `srcSet` and `sizes` per picture, `renderImage` for your own image element, `onKeyDown`, close reasons in `onOpenChange`, `children`, and on touch `tapTogglesChrome` and `swipeDownToClose`. <!-- upstream: 8989 -->
* StaticTable in basalt-ui/ui/table draws a static table from data: head and rows as arrays, no sorting or paging; the primitive-bypass table-rows message names it for author content. <!-- upstream: 8995 -->
* basalt-ui eject --lower brings the eject and adopted ceilings of the budget file down to the real counts; the edit hook names it beside the raise command. <!-- upstream: 8996 -->

### Changed

* primitive-bypass reads an h2 to h6 as long-form text under Prose, ArticleLayout or SiteArticle, also in a component of the same file that is rendered there, and Prose now styles h5 and h6 <!-- upstream: 8994 -->

### Fixed

* A resting kanban card's title takes the card's width less the age instead of wrapping mid-word beside a reserved action slot; the slot widens only while the actions show (hover, focus, an open menu). <!-- upstream: 8935 -->
* useHotkey from basalt-ui/shell no longer warns "already registered" when a second shell in one document binds the same key; pass conflictBehavior: 'warn' to get the warning back. <!-- upstream: 8952 6351 -->
* A table title or entity name link on one line now meets the 24 px hit floor (44 px on touch) with block padding taken back by a negative margin, so the row height does not change. <!-- upstream: 8956 -->
* A site root without a vendored ui folder no longer gets the rule-off override for that folder in its generated lint preset; sync writes the block only for a root that holds the folder. <!-- upstream: 8990 -->
* A kanban card with actions keeps the title width when they show on hover: the actions paint over the end of the age slot and the title keeps room for them on its first line, so the title no longer reflows. <!-- upstream: 8997 -->
## [3.39.0](https://github.com/jkrumm/basalt-ui/compare/v3.38.0...v3.39.0) (2026-12-21)
Gauge in basalt-ui/charts draws one value on a ring with named threshold bands. KanbanCard takes `done`, and a card menu entry with the id `open` or `copy-link` now replaces the standard right-click item. A long one-line entity title ends in an ellipsis inside its column instead of running past the right edge, and `shot --film` and `shot --profile app` check a live page and each state of an app.


### Added

* `shot --film` reloads each selling route with animations running and shoots the first tagged picture at 0, 1, 2.5 and 5 seconds, and `shot detect` flags a picture that never moves (motion-1/still-picture, P2) or a layout jump of 0.01 or more (motion-2/jump, P1). <!-- upstream: 8763 -->
* Gauge in basalt-ui/charts draws one value on a 270 degree ring with named threshold bands, prints the name of the band under the figure and reads as a meter to a screen reader. <!-- upstream: 8817 -->
* `data-shot-exclude="<name>"` takes a subtree, such as an embedded editor, out of the craft-1 and craft-2 checks; the document overflow still counts it; `shot detect` lists it by name. <!-- upstream: 8836 -->
* `shot --profile app` shoots 390, 1024, 1280 and 1800 wide, adds the address of each state named in the manifest's new `states` key as a route and records which state pairs with which in the round's `pairs` list. <!-- upstream: 8859 -->
* `shot detect` lists every box that moves more than 2 px between two paired states of an app screen (`craft-6/box-moved`, P2), with the state pair, the viewport and how far it moved <!-- upstream: 8914 -->
* KanbanCard takes done: it strikes the title through and fills the primary action with the brand color, eased on the motion scale, with no easing under reduced motion. <!-- upstream: 8881 -->
* A site sheet gains mark-dots, the mark cut into dots beside mark-hatch, and two recipes aim the site masks at a chart: area-fill (a dotted or hatched area) and entry-sweep (a chart drawn in from the left). <!-- upstream: 8890 -->

### Changed

* A KanbanCard menu entry with the id open, open-in-new-tab or copy-link now replaces that standard right-click item, so an app that lists its own Open or Copy link shows each once; a chip with choices keeps its 20 px face and takes a 24 px hit area (44 px under a coarse pointer). <!-- upstream: 8693 -->

### Fixed

* A link entry with checked set now draws its tick in the card menus, as an action does. <!-- upstream: 8821 -->
* DocumentTabs cuts a tab name at 20 rem (narrower on a phone) instead of 12 rem. A cut name shows in full on hover, on keyboard focus and at the head of the tab's long-press menu. <!-- upstream: 8838 -->
* `basalt-ui shot --dist` serves the app for a route with a dot in its last segment (`/draw/a.excalidraw`) instead of a 404 page; a missing asset is still a 404. <!-- upstream: 8836 -->
* A `Tree` row label that is cut now shows in full in a tooltip, on hover and on keyboard focus. <!-- upstream: 8836 -->
* A one-line entity name's link is clipped to its name, so a long title ends in an ellipsis inside its column instead of running past the right edge <!-- upstream: 8863 -->
* A chip with choices shows a hover affordance that differs from its rest, in light and dark <!-- upstream: 8900 -->
* KanbanCard no longer draws its hover actions over the title: the actions share the age slot after the title, so the title wraps before them. <!-- upstream: 8898 -->
## [3.38.0](https://github.com/jkrumm/basalt-ui/compare/v3.37.0...v3.38.0) (2026-12-20)
Board adds a card in place: with `onCreate`, a plus in a column or swimlane cell opens a one-line title field, and Enter adds the card and keeps the field open for the next one. A Board that passes no `onCreate` keeps its `onAdd` plus as it was.


### Breaking

* The assistant block draws its approval with `ApprovalCard`. Keep the AI SDK `approval` record on each tool part, or the call shows no buttons; `Decision` adds `id` and the `approve` and `deny` words are gone. Run `basalt-ui migrate --from 3.37.0 --profile app`. <!-- upstream: 8801 -->

### Added

* Board takes onCreate and createPlaceholder: a plus opens a one-line title field in its cell, and Enter adds the card and keeps the field open. <!-- upstream: 8609 -->
* c.entity and c.title take wrap: false to keep the name on one line with an ellipsis at every container width, so a list of long titles holds one row height. <!-- upstream: 8614 -->
* SmartInput takes a ref to its input element, so an app can focus the field without querying the DOM. <!-- upstream: 8683 -->
* shot detect names a picture that covers text and text or a picture that runs out of its tile, both P1 (layout) <!-- upstream: 8671 -->
* A tool step of ReasoningTrace opens to its arguments and its result, each a block with a copy button, cut at 220 px until Show all. New message keys: ai.toolArguments, ai.toolResult, ai.toolShowAll, ai.toolWaiting. <!-- upstream: 8673 -->
* A multiple Combobox given keepOnEscape keeps its values when Escape is pressed on its closed list, and the Escape reaches a Peek around it. Without the prop Escape clears as before. <!-- upstream: 8738 -->
* RowList takes a menu per row, with submenus and ticked choices beside its actions. <!-- upstream: 8694 -->
* A card menu submenu takes search, a field that filters its items as the reader types, and onCreate, a row that creates the typed text. <!-- upstream: 8739 -->
* A failed tool step of ReasoningTrace opens itself on its error, offers Retry when onRetry is passed (ReasoningTrace and partView), and the folded line counts the failures. New message keys: ai.toolRetry, ai.stepsFailed. <!-- upstream: 8774 -->
* `Waffle` chart kind: parts of a total as countable cells, one accent category, solid and framed neutral steps, a legend with each share and a spoken summary. <!-- upstream: 8674 -->
* `ApprovalCard` (`basalt-ui/ai`): a tool call that waits for Approve or Deny, then reads as one result line (`Approved`, or `Denied` with its reason); the `ai-approvals-sources` recipe draws it. <!-- upstream: 8789 -->
* `SiteHighlight` from `basalt-ui/static` sets one headline word of a selling page on the brand fill, with its ink, in both color schemes and every `SiteBand` tone. It needs no lint waiver. <!-- upstream: 8790 -->

### Changed

* On a path a site root lists under `marketing` in its manifest the edit hook names the basalt-landing skill, and the AGENTS block limits "restraint over a bold aesthetic" to app screens. The basalt-site skill names classPrefixes and bespoke for a page's own classes. Run `basalt-ui sync`. <!-- upstream: 8601 -->
* The basalt-design, basalt-site and basalt-landing skills tell a builder to answer the owner's marks first: a clear detail is made inside the look that exists, a new page, screen or direction is answered deferred. The design review step now reads findings and a stop line instead of a score. <!-- upstream: 8658 -->
* The basalt-landing skill says what outside code may enter a site: free MIT code only, with its copyright line and permission notice kept. <!-- upstream: 8672 -->
* Board: with onRowMove, a card dropped in another row’s cell moves to that row and that column in one drop; onRowMove then carries the column. <!-- upstream: 8677 -->
* In dark mode the fourth chart color is a lighter teal, so small marks no longer read it as the fifth one (green). Under the green accent the fourth and fifth colors change in both schemes. Run basalt-ui sync to rewrite a committed token sheet. <!-- upstream: 8742 -->

### Fixed

* SiteDataTable shows a shadow on the side a wide table runs past its box, with no script, so a table whose last column is cut at a phone width no longer looks whole. <!-- upstream: 8398 -->
* A PropertyList row whose onCommit or validate throws keeps its editor open and shows the message, as a rejected save does. <!-- upstream: 8650 -->
* A card added with Board onCreate in a virtual column is scrolled into view; it could land below the list's window, where only the count showed it. <!-- upstream: 8649 -->
* Section's collapsible heading shows an ink step on hover, in light and dark, so a collapsed section reads as pressable before the pointer lands. <!-- upstream: 8659 -->
* A virtual Board column is a named keyboard stop, so a static board of cards that are not links can be scrolled from the keyboard. <!-- upstream: 8661 -->
* A card created in a full matrix cell scrolls into view, so it is no longer left below the cell's scroll area. <!-- upstream: 8662 -->
* A submenu opened from a menu's sheet on a phone now stands on the window; it used to open partly below the screen. <!-- upstream: 8739 -->
* Escape on a focused treemap tile no longer reaches the dialog or popover around the chart <!-- upstream: 8794 -->
## [3.37.0](https://github.com/jkrumm/basalt-ui/compare/v3.36.0...v3.37.0) (2026-12-20)
On Bun 1.5 or newer, the lint and format checks run through `bun lint` and `bun fmt`, so a new app installs neither oxlint nor oxfmt. One break comes with it: the generated lint preset now extends `basalt-config` by its package path, so add `basalt-config` to the folder that holds the lint config, then run `basalt-ui sync`.


### Breaking

* The generated lint preset extends `basalt-config` by its package path: add `basalt-config` to the folder that holds `.oxlintrc.basalt.json`, then run `basalt-ui sync`; `basalt-ui migrate --from 3.36.0 --profile app` prints the rows. <!-- upstream: 8458 -->

### Added

* DocumentTabs takes menuActions for the trailing list menu (a Reopen closed tab row), and a DocumentTab takes removed (a struck label read as removed) and actions (items at the head of its context menu). <!-- upstream: 8523 -->
* usePhone() from basalt-ui/page is true below 600 px, so an app can tell a phone from a portrait tablet that useSizeClass() still reads compact. <!-- upstream: 8483 -->
* SmartInput at basalt-ui/ui/smart-input: one line that tints the spans the app parsed inside the field and opens a completion list after a trigger character such as # or @ (arrows move, Tab or Enter pick, Escape closes only the list, Enter submits, IME-safe). <!-- upstream: 8525 -->
* KanbanCard takes `quick` rows of icon-only buttons, a menu entry may be a submenu of ticked choices, `moveInMenu: 'app'` (also on Board) leaves the Move to rows to the app, and a `CardChip` with `choices` opens them in place. <!-- upstream: 8524 -->
* preloadRichTooltip() resolves the RichTooltip popup chunk, so a test can await it before it fakes timers <!-- upstream: 8557 -->
* field.openMulti() from basalt-ui/router is a multi filter over any strings, for values that come from data such as project ids; spec(handle, label, { options }) draws it, and it counts as active while it holds anything. <!-- upstream: 8586 -->
* Tree takes `empty`, a line or node shown in place of "Nothing here yet" while it has no row; a control in it keeps its own keys. <!-- upstream: 8591 -->

### Changed

* The empty-chart sentence of a Sparkline and the empty-cell tooltip of a Heatmap read Nothing measured instead of No data, in every language pack. <!-- upstream: 8422 -->
* On Bun 1.5 or newer `basalt-ui lint`, `doctor` and `sync` run `bun lint` and `bun fmt`, and `init` installs neither oxlint nor oxfmt; the lefthook preset needs Bun 1.5. <!-- upstream: 8458 -->
* The lint presets turn `react/refs` off and the CI seed calls the shared gate of `basalt-server`; delete `react/refs` waivers, which report as unused. <!-- upstream: 8458 -->
* RevisionList takes an optional onRestore. Without it no Restore button is drawn, so a read-only host no longer gets a dead button. <!-- upstream: 8521 -->
* The design and site reviewers report findings, at most five a round, and no score: they read the render, the owner's verdicts and the DESIGN.md, and stop on thrash, on a finding carried twice or after the third round. <!-- upstream: 8564 -->

### Removed

* The basalt-landing skill no longer ships its brief, concept, copy, pattern and critique references, and the landing rubric is gone: the site reviewer scores a landing route by the site rubric. <!-- upstream: 8416 -->
## [3.36.0](https://github.com/jkrumm/basalt-ui/compare/v3.35.0...v3.36.0) (2026-12-19)
An app that keeps documents can now open them in a strip of tabs with DocumentTabs and list what was opened or saved with RecentList and RevisionList. The favorite star works on a phone, SiteBento follows the pointer with a calm edge of light by default, and `basalt/app-copy` warns about labels, subtitles and info texts that run long.


### Added

* `CardPhase` takes `skeleton={{ bars: [{ width, height }] }}`: a loading frame in the shape of the loaded card's bars instead of one slab. <!-- upstream: 8251 -->
* DocumentTabs, a strip of open-document tabs that closes, pins and reorders its tabs, at basalt-ui/ui/document-tabs. <!-- upstream: 8325 -->
* basalt/app-copy at warn: a label over 4 words, a subtitle or caption over 5, a tooltip over 8 or an info text over 25 is a finding. Run basalt-ui sync to take it. <!-- upstream: 8376 -->
* RecentList and RevisionList, two bare lists for recently opened documents and the saved revisions of one, at basalt-ui/ui/document-list. <!-- upstream: 8400 -->

### Changed

* FavoriteToggle draws on a phone, where a starred record appears in the rail behind More. <!-- upstream: 8323 -->
* A `SiteBento` that passes no `light` now gets the calm edge of light that follows the pointer instead of the turning hover beam, so its page ships the pointer duty of `siteScript()`; `light={true}` keeps the beam and `false` still turns the light off. <!-- upstream: 8340 -->
* shot detect --verdict reads a reviewer result that has findings and no score: the verdict line says findings where a score would be <!-- upstream: 8339 -->
* The `basalt-landing` skill is rewritten at about 3 KB: three first screens on one axis, each beside a reference the owner picked, every claim listed with its source, the note table of the last round at the head of each round, and the image step named by role. It no longer scores a page. <!-- upstream: 8338 -->
* The missing-page template names its link "Go to start page" and the settings-page block its pack setting "Round to pack size", four words each, to meet the label cap of basalt/app-copy. An app that ran init or add keeps its own copy. <!-- upstream: 8376 -->
* The seeded `DESIGN.md` names the angle of the product (`Instead of`, `Their words`, `Taken`, `checked`) and the shelf ids it takes its look from (`References`), points to the file of a person's verdicts, and lets a sitting draft `Direction` from his dictation. <!-- upstream: 8391 -->

### Fixed

* `basalt-ui shot detect` no longer charges `craft-1/nested-radius-step` for a segmented track (a `Tabs` segment list, `Segmented`) or for a surface directly on an open sheet or dialog; `toErrorMessage` and a forced shot error no longer put an HTTP status code in the words a reader sees. <!-- upstream: 8251 -->
* A bespoke directory may declare its own color, radius and font theme names, which the linter does not scope, so declare them on the editor's own selector; a basalt token is still refused there. <!-- upstream: 8322 -->
* On a phone the favorite star is a 44 px target, and its hit area stops at the page bar's 8 px gap so it no longer overlaps its neighbours. <!-- upstream: 8385 -->
## [3.35.0](https://github.com/jkrumm/basalt-ui/compare/v3.34.0...v3.35.0) (2026-12-18)

### Added

* basalt/waiver-needs-mark at warn: a waiver of a basalt/* rule is a finding unless its reason ends in upstream:<id> (the Issue that reports the gap in basalt-ui) or in the words no basalt-ui gap. Run basalt-ui sync to take it. <!-- upstream: 8048 -->
* Schedule: an event sharing a lane draws its title as one clipped line with the start time under it, and `hourPx` (a number, or `'fit'` to size the `hours` window to the grid's height) sets the hour height <!-- upstream: 8210 -->
* A StatCell meter takes readout false, which drops its readout line on any figure, so a figure with its value beside the meter needs no second readout. <!-- upstream: 8212 -->
* Schedule events take an optional emphasis: 'outline' draws the tone's border with no tint in every view and the rail, for an event that is a projection. <!-- upstream: 8218 -->

### Changed

* The design and site reviewer agents run on the reviewer tier (model: sonnet) instead of inheriting the caller's model. <!-- upstream: 8054 -->
* FocusReadout: a string `rest` reads in the muted ink at card and tall, the card is 176 px and the tall card 256 px (144 and 224 px of content inside the default card edge, 32 px taller than before) and a tall meaning clips after six lines, not three. <!-- upstream: 8036 -->
* A Sparkline past its threshold draws a run of breaching samples as one stretch of the line in the rule's tone, and a dot marks only a lone breach. Its summary says how long the series was past the rule. Two new messages, mark.pastRuleFor and mark.pastRuleShare, join every locale. <!-- upstream: 8197 -->

### Fixed

* expectShellInvariants no longer asks a custom rail foot block for the nav row height or pitch: it is one row of its own height, and button rows keep both rules. <!-- upstream: 8022 -->
* A Treemap in a fill box keeps its state legend to one row that never wraps, its entries shrinking and ellipsizing, so two maps in one grid row plot at one height even where the states no longer fit a line. <!-- upstream: 8024 -->
* A StatGroup warns in development about bare numbers from three cells, not two, so a two-cell group of bare figures is silent. <!-- upstream: 8212 -->
## [3.34.0](https://github.com/jkrumm/basalt-ui/compare/v3.33.0...v3.34.0) (2026-12-17)

### Added

* FocusReadout (basalt-ui/cards) is a fixed-height panel for the focused datum: a name, status chips, labelled figures, a sentence and an action, in three sizes (line, card, tall) that never move the page under them. <!-- upstream: 7888 -->
* `Sankey` chart kind: flows between stages, a colour per node, focus along a path, tooltip rows and arrow-key reach. <!-- upstream: 7889 -->

### Fixed

* migrate no longer lists a bare word like shadow, found in a script held in a template literal, as a dead class. <!-- upstream: 7866 -->
* primitive-bypass no longer reports a chart kind name the app imports from its own path (a local Treemap) as a chart outside a card; a name imported from basalt-ui still does. <!-- upstream: 7868 -->
* Treemap wraps a long tile name at its underscores, dots and spaces instead of dropping it, and shows the count alone when only that fits. A Treemap in a fill box now holds its legend row, so two maps in one grid row plot at one height with or without a state legend. <!-- upstream: 7867 -->
* A chart that follows a chart in another card now prints its own x chip at the shared cursor instead of leaving its axis without the date. <!-- upstream: 7887 -->
* A custom rail block in the foot counts as one row in expectShellInvariants, so a one-line group of controls (a three-icon scheme switch in one 32 px track) no longer breaks the footer height and pitch rules. <!-- upstream: 7923 -->
* Hovering a chart in one card prints the x chip once on a stack of panes in another card, on its lowest pane, not once per pane. <!-- upstream: 7980 -->
## [3.33.0](https://github.com/jkrumm/basalt-ui/compare/v3.32.0...v3.33.0) (2026-12-17)

### Added

* `Treemap` chart kind: sized tiles, a colour per tile, two-level groups, focus, tooltip rows and arrow-key reach. <!-- upstream: 7466 -->
* A chart-draw utility in the static sheet draws a chart in from the left on load, behind reduced motion. <!-- upstream: 7668 -->
* toggleSlot from basalt-ui/controls draws the segmented views and switches of a card without loading any other input. On a static Astro site two such card controls add about 21 kB of gzip JavaScript where filterSlot adds 133 kB; they look and behave the same. <!-- upstream: 7571 -->
* A site root may import Avatar and Calendar in an island: the Astro matrix now measures them. <!-- upstream: 7717 -->
* A site root may import OneTimeCode and TagInput in an island: the Astro matrix now measures them. <!-- upstream: 7755 -->
* Board swimlane rows are controllable: `folded` (or `defaultFolded`) with `onFoldedChange` fold rows from outside, and `onRowMove` lets a row header, folded or open, take a card dropped from another row, with Move to <row> in each card's menu. <!-- upstream: 7558 -->
* Treemap takes selection: a click or Enter on a tile proposes its datum, so an app can swap data for a drill-down. A tile stays one fill; zoom and breadcrumb stay with the app. <!-- upstream: 7661 -->
* basalt({ codeLanguages: ['sql', 'bash'] }) ships only those CodeBlock grammars: the others leave the app's build and their fences render plain. <!-- upstream: 7709 -->
* basalt-ui/astro/SiteSearch.astro draws a site's search with no island: React and the palette are imported at the first click or shortcut. <!-- upstream: 7723 -->
* MenuContent takes collisionAvoidance, as PopoverContent does, so a menu can avoid the viewport edge. <!-- upstream: 7687 -->

### Changed

* The basalt-site skill and rule build docs pages from SiteArticle, SiteNav and SitePager instead of Starlight. <!-- upstream: 7674 -->
* A linked stat cell and an interactive list row hover with 60% of the table row's step (3% ink in light, 4.2% in dark), so a large card no longer flashes bright. <!-- upstream: 7591 -->
* A nav item with `collapsible: true` and children folds in the expanded rail. The current page's item is drawn on the path (foreground ink, medium weight, no fill) while one row keeps the active fill and aria-current; a folded item holding the active child takes the fill and opens on its link. <!-- upstream: 7592 -->
* A swimlane or matrix cell's add plus on `Board` shows on hover and on focus inside the cell, stays a tab stop while hidden and is always shown under a coarse pointer; a column head's plus stays. <!-- upstream: 7558 -->
* `KanbanCard`'s title starts at the card's left edge and clamps at three lines (a windowed board's `cardHeight` counts three), its primary action and menu draw over the title's end on hover and focus, and a clipped title reads in full in a tooltip. <!-- upstream: 7558 -->
* A pointer resting on a chart, a row or a Schedule event only highlights the linked rows: it no longer scrolls their table or list. A key step, a key on a row or a pinning click still brings the row into view. <!-- upstream: 7683 -->
* The collapsed rail is 48 px wide, with each icon centred in a square row; a rich tip opens after 100 ms, and a rail tip opens at once once a neighbour has closed. <!-- upstream: 7735 -->
* Article figure captions are 14 px instead of 13 px, and a wide figure's caption keeps the reading measure. <!-- upstream: 7560 -->
* The edit hook now refuses a heading of more than six words (basalt/site-copy) and an uppercase tracked label (basalt/no-eyebrow); both moved from warn to error in the shipped presets. <!-- upstream: 7834 -->

### Fixed

* A custom action marked more kept a focused control's ring clipped in the phone More list; its row now keeps the ring room the header has.
* A frame given a Phase value (or no phase) now honours empty.when, called with undefined and so written over the page's own rows, instead of ignoring it and drawing the empty arm over a loaded card. <!-- upstream: 7611 -->
* A phone card's second meta value keeps its change whole beside a long first value, and takes a line of its own when both values carry a change. <!-- upstream: 7635 -->
* The tw-off-law fixed-width form lets w-120 and w-160 through on SheetContent, the widths its className documents. <!-- upstream: 7658 -->
* SiteArticle leaves its breadcrumb, table of contents, action and related list out of the Pagefind search index, so a search finds only the page a title belongs to. <!-- upstream: 7710 -->
* The chain view keeps its focus button at one width while its label follows the hovered node, so the toolbar no longer shifts on hover. <!-- upstream: 7681 -->
* A table tags column no longer collapses and expands on a loop when its chips barely fit. <!-- upstream: 7685 -->
* The phone section bar stays while a popup's search field has focus, so opening the model picker no longer grows the page. <!-- upstream: 7684 -->
* A chart card's readout line holds its height at rest, so a hover that fills it no longer moves anything. <!-- upstream: 7682 -->
* A column header's menu now opens below its header and scrolls inside the room there, instead of opening upward when it was a few pixels taller than that room. <!-- upstream: 7687 -->
* A liveQuery class annotated Freshness and shared between queries type-checks against typed queryOptions again. <!-- upstream: 7714 -->
* basaltSearch links each result at the URL the site serves the page at: no .html on a build.format 'file' site, and the slash trailingSlash asks for. <!-- upstream: 7724 -->
* The site header's phone menu wraps its actions row, so a search button label is no longer cut at 360 px. <!-- upstream: 7725 -->
* The `init --locales` scaffold imports the source language's catalogue statically and loads the others lazily; a language whose chunk fails to load now falls back to the source language instead of leaving `LocalizedProvider` unmounted. <!-- upstream: 7728 -->
* A board card's link takes a click anywhere on the card body, not only on its title. <!-- upstream: 7815 -->
* A phone card row keeps a status word whole beside a meter in its second value. <!-- upstream: 7815 -->
## [3.32.0](https://github.com/jkrumm/basalt-ui/compare/v3.31.0...v3.32.0) (2026-12-16)

### Added

* The design skill and the page rule now say where a control goes. One that changes a single card's content sits in that card's head `controls` (right of the title, under it on a phone), and one that changes the page sits in the page bar. <!-- upstream: 7366 -->
* `Sparkline` and `MiniBars` show a tooltip with the point name over its value, on hover and, with `axisLabels`, on the arrow keys; `tooltip={false}` leaves it out.
* A column the plan hides at the table's width stays reachable: the Display list says from which width a priority 3 column draws, or that no width shows it. <!-- upstream: 7380 -->
* `RichTooltip` takes an optional `body`: read-only rows of facts under the title and line, shown on hover and on keyboard focus. <!-- upstream: 7463 -->
* A control option can be disabled with a reason, a spec can name the routes it shows on with `when`, and `globalControls` is exported from `basalt-ui/controls`. <!-- upstream: 7461 -->
* Recipe `stacked-scales`: series on three or more magnitudes as one pane per scale on one shared cursor. <!-- upstream: 7464 -->
* `f.relative` takes `style: 'short'` to print short unit names. <!-- upstream: 7462 -->
* `shouldRetryQuery` is exported from `basalt-ui/data`. <!-- upstream: 7462 -->
* `Meter` parts take an optional `detail`: with a `focus`, the focused part's sentence prints under the readout.
* `c.status` takes `definitions`: one sentence per value, listed in the column's header hint under its `info`.
* `groupTokens` and `seriesTokens` take ramp entries `{ hue, light?, dark? }` beside `{ light, dark }` pairs; `buildPaletteCss` refuses a ramp entry instead of writing its step numbers.
* `AppShell` takes `hidden` (nav item ids left out for a reader role) and a nav item takes `description` (a hover line in the rail and the top layout).
* In an Astro site with `basaltAstro({ markdown })`, a bold-only first paragraph of a plain Markdown file is the lead paragraph and a `> [!pull]` blockquote the pull quote, as `Lead` and `Pull` draw them in MDX. <!-- upstream: 7561 -->
* A nav item with children can fold in the expanded rail: set `collapsible` (and `defaultCollapsed`) on the item. The fold is stored per item id, and the list opens when one of its children becomes active. <!-- upstream: 7562 -->
* `SiteBento` takes `light="follow"`: a calm edge of ink light that follows the pointer, drawn by the new `border-light` utility and the site script. <!-- upstream: 7604 -->
* `DataTable` takes `pageSize`, the page size of a table nobody has touched. <!-- upstream: 7606 -->
* A site install can list the pages that sell under `marketing` in its manifest, and `basalt-ui doctor` says when a site declares none. <!-- upstream: 7603 -->
* The basalt-site skill gains an article reference: topic from search demand, a sharp title with a real argument, a visual per section and a closing action. <!-- upstream: 7615 -->

### Changed

* The landing rubric caps a page at 60 for over 150 prose words a screen or 450 a page, no recorded motion, a number figure row or trailing the human reference pages; a passing score still needs your own verdict. The site rubric adds a one-frame code block and more banned filler. <!-- upstream: 7237 -->
* A chart series may leave out color: a lone series draws in neutral ink (the muted ink), several take the categorical steps in order, and an explicit pair still wins. The basalt-charts skill and the chart-color reference now say: color separates, a lone series is neutral, the accent marks the answer.
* `liveQuery` types a ticker's cadence function from the query's data. <!-- upstream: 7462 -->
* The testing guide covers vitest with jsdom, and the setup guide says how to install on npm over create-vite's oxlint. <!-- upstream: 7462 -->
* Input borders take 20% ink in both schemes, down from 52% light and 44% dark, so they no longer reach 3:1 contrast against the surface. The focus ring is unchanged. <!-- upstream: 7364 -->
* A stat card's context line now sits beside the figure on one baseline, or in the delta's line in a narrower card; a multi-line sub stays under the figure. <!-- upstream: 7605 -->
* Chart series 2 to 5 now follow Tableau 10 (orange, red, teal, green), muted, with a calmer dark; chart 1 stays the accent. An accent whose own hue is one of them takes the next family. Apps that mint series from these tokens see new colors; apps with their own series file are unchanged. <!-- upstream: 7610 -->
* The basalt-landing skill now asks for headings of at most 6 words that name the thing, no proof strip or code hero, three recorded motions and a live product picture. A reviewer's score is a floor; your own verdict is the pass. <!-- upstream: 7623 -->

### Fixed

* A StatCard wraps its delta chip onto its own line under the figure when the label does not fit, so the label prints whole. <!-- upstream: 7452 -->
* A rail or top-nav parent that links where its child does no longer carries aria-current beside the child: only the item the resolver picks is the current page. <!-- upstream: 7563 -->
* `shot` reports `craft-7/states-ignored` as P2, not P1, when a state frame equals a rest frame that already draws that state (live data that is empty), and the shot carries a note. <!-- upstream: 7503 -->
* A stat card's stretched link now rises above its chart while it has keyboard focus, so the focused link is no longer covered when the delta chip wraps under the figure. <!-- upstream: 7567 -->
* installDomShims() now shims the Popover API (showPopover, hidePopover, togglePopover) under jsdom and happy-dom, so a hover that opens InfoHint no longer throws a TypeError in a consumer test. <!-- upstream: 7576 -->
* Custom header actions keep their focus ring inside a clipped row and no longer overflow the header trail <!-- upstream: 7643 -->
## [3.31.0](https://github.com/jkrumm/basalt-ui/compare/v3.30.0...v3.31.0) (2026-12-15)

### Added

* `notify` takes an optional `action: { label, run }` that shows as a button beside Undo; `run` fires at most once and the toast closes after it. <!-- upstream: 7312 -->
* MailItem takes a strong flag that sets the heavier sender and subject weight with no unread dot, so a row can stand out without claiming it is unread <!-- upstream: 7338 -->
## [3.30.0](https://github.com/jkrumm/basalt-ui/compare/v3.29.0...v3.30.0) (2026-12-15)

### Breaking

* SiteHero has no `eyebrow` prop, so put the words in the description or drop them. Run `basalt-ui migrate --from 3.29.0 --profile site`. <!-- upstream: 7195 -->
* The `starlight.css` sheet of basalt-ui is removed; docs are built from `SiteArticle`, `SiteNav` and `siteDocsNav`. Run `basalt-ui migrate --from 3.29.0 --profile site`. <!-- upstream: 7247 -->

### Added

* A site's words module now gets a `basalt/site-copy` warning for a heading over six words, with a trailing period or a second clause, and for a "Not X. Y." turn, a second-person metaphor or a filler word. <!-- upstream: 7179 -->
* basaltShiki marks highlighted and diff lines (a {2,4-6} brace list or [!code] comments) and writes data-title and data-variant on a fence's pre. <!-- upstream: 7182 -->
* `shot` writes `words` to `metrics.json` for a route that sells: prose words per page, per 900 px screen and per section, heading words, section height and `h2` size, and picture area against text area. `data-shot-picture` marks a hand-built picture. <!-- upstream: 7180 -->
* SiteChangelog takes foldAfter and foldLabel to fold the change lists of older releases, and a release takes a title. <!-- upstream: 7184 -->
* `SiteTrace` from `basalt-ui/static`: a static waterfall of an agent run, with a bar on the time axis and the duration for every step, nested steps indented and failed ones in the bad tone. <!-- upstream: 7181 -->
* `basalt-ui shot --film` records each route that sells with motion on: viewport frames of its load animations at fixed times and at four scroll positions, in `film/` and `metrics.json` `film`. <!-- upstream: 7203 -->
* A CSS effect kit for pages that sell, in static.css only: border-beam, border-beam-hover, mesh-field, scroll-stagger, mark-fade and mark-hatch, still or finished without motion. <!-- upstream: 7202 -->
* `SitePicture` takes `loading="eager"`: the file the page shows loads ahead of the scroll and the other scheme's stays off the wire (needs `siteScript()`, which `basaltAstro()` inlines). <!-- upstream: 7190 -->
* siteDocsNav in basalt-ui/static turns a docs collection into SiteNav groups with previous and next links, and the docs describe docs pages built from SiteArticle. <!-- upstream: 7209 -->
* `SitePlanCard` from `basalt-ui/static`: an agent plan as a static card, a titled list of steps with done, running, queued and failed marks, notes and an optional status chip. <!-- upstream: 7211 -->
* A hand-written eyebrow (`uppercase` with widened tracking on one element) now gets a `basalt/no-eyebrow` warning that names the plain label, in `.tsx` and in `.astro`, `.mdx` and `.html` templates. <!-- upstream: 7215 -->
* basaltSearch() in basalt-ui/astro indexes the docs, guides and articles of a built Astro site with Pagefind, with a filter for the kind of page. <!-- upstream: 7222 -->
* `SiteBento` from `basalt-ui/static` takes `recipe="asymmetric"` (twelve columns from 64rem) and a tile takes `body="part"` for a real part as its picture; its tiles now light up on hover and focus and rise in on scroll (`light={false}`, `stagger={false}` turn either off). <!-- upstream: 7217 -->
* `SiteHero` from `basalt-ui/static` takes one effect: `accent` (`beam` rings the picture, `mesh` drifts soft light behind the hero) or a `video` background, muted and looping with no script, its poster alone under reduced motion. <!-- upstream: 7218 -->
* `SiteAgentRun` from `basalt-ui/static`: the transcript of an agent run as static HTML, user and agent messages with each tool call, its input, state, duration and output. <!-- upstream: 7226 -->
* SiteSearch in basalt-ui/search is a keyboard-first search palette for an Astro site that loads the Pagefind index only when the reader reaches for it. <!-- upstream: 7238 -->
* SiteHeader takes inlineFrom (50rem by default, 64rem) for the width from which its items and actions sit inline, so a long nav with a search button does not overflow the bar. <!-- upstream: 7246 -->
* basaltAstro() copies the sitemap index to /sitemap.xml, and doctor fails a site with no site URL, no @astrojs/sitemap or no crawl option, and the build refuses a site's own sitemap.xml <!-- upstream: 7271 -->
* Board takes `onAdd` and `addLabel`: a plus button on every enabled column head, swimlane cell and matrix cell. KanbanCard takes `primary`: one action as an icon button at the leading edge, shown on hover and focus, kept out of the menu. <!-- upstream: 7290 -->
* EventList: a row whose id was not in the previous render now enters with the shipped enter motion (none under reduced motion, none on the first render or when the whole list is replaced), so a live feed shows what arrived. <!-- upstream: 7311 -->
* MailThread takes a detail render prop that is given each message and renders under that message's body, so a consumer can put a disclosure inside each message. <!-- upstream: 7325 -->

### Changed

* Tree: the `active` row holds the Tab stop until a row is focused, and is scrolled into view when `active` changes, in the tree's own scroller and the host's. <!-- upstream: 7158 -->
* SiteToc, SiteFooter, SiteComparison, SiteChangelog, SitePager and the titles in the site nav and contents rail draw their labels in plain sentence case, no longer as small mono uppercase tracked text. <!-- upstream: 7178 -->
* `SitePicture` holds a card-face fill until its file arrives; `imageClassName="bg-transparent"` removes it. <!-- upstream: 7190 -->
* SiteCodeBlock draws a variant per fence: a file tab or a terminal bar with a visible copy button, and tinted highlighted and diff lines in prose; the MDX pre reads data-title and data-variant. <!-- upstream: 7208 -->
* SiteBand's grid and dots backdrops fade on every side and end before the bottom edge, and a new mesh backdrop draws the mesh lights behind a closing section, on a page that sells. <!-- upstream: 7216 -->
* The article meta line, the previous and next labels, the table of contents heading and the Starlight sidebar group and table of contents headings read as sentence-case medium muted text, no longer as mono capitals with widened letters. <!-- upstream: 7212 -->
* Code blocks in plain .md notes draw the same frame as in .mdx: a fence with a title gets the file tab, a shell fence the terminal bar, and every code figure carries data-variant unless it is plain. <!-- upstream: 7241 -->
* Site articles get a larger heading scale (h2 32 px, h3 24 px, 28 and 22 px below 64rem), a 40 px title on wide pages, `sm` figure captions that sit centered under a wide figure, and two new MDX parts in `siteMdxComponents`: `Lead` for the opening paragraph and `Pull` for a pull quote. <!-- upstream: 7240 -->
* A build with `basaltAstro()` now fails when `SiteSearch` sits outside an island, instead of shipping a button that does nothing: give it a `client:idle` directive. <!-- upstream: 7243 -->
* Guides and articles read wider: the reading measure is 72ch (was 54ch), and a code frame or wide figure takes the whole body column beside a TOC rail, so a line of about 100 characters fits at 1440 without scrolling while the text stays at the measure. <!-- upstream: 7287 -->
* A horizontal ButtonGroup of secondary buttons now draws a shared hairline between buttons and one outline around the group, so it reads as one joined control in light and dark. <!-- upstream: 7308 -->

### Fixed

* Headings on a site draw at the 88% stretch of the heading face, and the Hubot face declares its width range. <!-- upstream: 7183 -->
* A zero value draws no bar: Bars no longer paints a 2 px mark for a value of 0. The zero still takes keyboard focus, hover and its readout. <!-- upstream: 7192 -->
* The edit hook no longer refuses the design reviewer's result file for a shot round; the rest of basalt-ui's own directory stays refused. <!-- upstream: 7193 -->
* Collapsible and Accordion panels no longer scroll while they open, so a click inside a long panel is no longer lost <!-- upstream: 7207 -->
* A server-rendered chart is no longer scaled into a box of another width: the server picture shows only where the box is the width it was drawn for, and elsewhere the box stays empty until the chart measures it, so tick labels are never shrunk or letterboxed. <!-- upstream: 7191 -->
* Code comments in a site's fenced code blocks reach 4.5:1 in both color schemes; basaltShiki's dark theme is now github-dark-default. <!-- upstream: 7232 -->
* basaltShiki no longer drops notation comments on a loaded machine: a line that hit Shiki's 500 ms tokenize limit printed its [!code] comment as text. <!-- upstream: 7234 -->
* Every token in CodeBlock reaches 4.5:1 on its surface in both color schemes: the dark theme is now github-dark-default and light tokens lean 10% toward the ink. <!-- upstream: 7235 -->
* The crawl option of basaltAstro no longer lists an Astro redirect page in llms.txt as a page of the site. <!-- upstream: 7242 -->
* quality.overflow from basalt-ui/testing fails after 10 s and says the page stopped drawing frames, instead of running into the test timeout when headless Chromium stalls after a resize; run it again on a new page. <!-- upstream: 7252 -->
* shot takes a full-page screenshot taller than 2000 px in bands and stitches them, so a long page needs a few hundred MB less memory. <!-- upstream: 7248 -->
* A standalone InnerNav with group labels no longer makes a phone page scroll sideways. <!-- upstream: 7257 -->
* The table's layout switch names each layout in a tooltip, in the table toolbar and in the page bar. The Display popup opens below its trigger and scrolls inside the room there, flipping above only when under 12 rem is left; `PopoverContent` takes `collisionAvoidance`. <!-- upstream: 7286 -->
* basaltAstro() now reads the basalt-ui subpaths that the site's workspace libraries import, so a part a library renders (a ButtonGroup in a table package) is styled on the site without an import in the site's own source. <!-- upstream: 7307 -->
* A wheel turn over a pinned chart tooltip now scrolls the shell scroller around the chart, where it was lost to the viewport. <!-- upstream: 7322 -->
## [3.29.0](https://github.com/jkrumm/basalt-ui/compare/v3.28.0...v3.29.0) (2026-12-14)

### Added

* `basalt-ui/core/slug` exports `headingSlug` and `SlugTracker` from a React-free subpath, so the content surface and basalt-ui-obsidian share one heading-id rule without a copy. <!-- upstream: 7114 -->
* persisted takes a legacy option: a value the app stored under its own raw key is read while basalt:<key> is absent, counts as set, and is removed by reset and clearOwner. <!-- upstream: 7115 -->
* StepRail takes `day` to write each step's day before its time; the default output is unchanged. <!-- upstream: 7125 -->
* `inAppHref(path)` brands a root-relative path for any link prop, so a package with no router can give `Tree` an `itemHref`. <!-- upstream: 7124 -->

### Fixed

* A mixed app and site workspace gets the site rows in one `migrate` run: it lists the rows of every profile the manifest declares, not only the `--profile` one. <!-- upstream: 7110 -->
* basalt() and basaltAstro() add basalt-ui to resolve.dedupe, so a monorepo whose app and workspace packages installed it twice bundles one copy. <!-- upstream: 7123 -->
* `Tree`: in single selection Enter and Space open and close a folder with no page, typeahead folds accents, and a node with no action draws no menu button. <!-- upstream: 7124 -->
## [3.28.0](https://github.com/jkrumm/basalt-ui/compare/v3.27.0...v3.28.0) (2026-12-14)

### Breaking

* The astro peer floor is now 7.5.0, because a fresh install of astro 7.4 can fail `astro build` on a page with an island: a site on an older astro upgrades it. Run `basalt-ui migrate --from 3.27.0 --profile site`. <!-- upstream: 6548 -->

### Added

* `Tree` takes `itemHref`: a node with a page renders a real link through the link component of `BasaltProvider`, so Cmd and middle click open a new tab, Enter follows it and the chevron still opens the folder. <!-- upstream: 7077 -->
* StepRail takes longestMs, so several rails share one bar scale, and wrap, so a step's words get more of the line and the bar takes less room. <!-- upstream: 7079 -->
* Format has bytes(n) for byte sizes in steps of 1024, and relative() takes { style: 'compact' } for the locale's narrow form such as 3w ago. <!-- upstream: 7078 -->

### Changed

* MailThread prints an attachment size through Format.bytes, so 1536 bytes reads 1.5 KB instead of 2 kB. <!-- upstream: 7078 -->

### Fixed

* `Tree` in single selection answers Enter, Space, F2 and Delete again: its key handler threw on every press that reached the range keys. <!-- upstream: 7077 -->
## [3.27.0](https://github.com/jkrumm/basalt-ui/compare/v3.26.0...v3.27.0) (2026-12-13)

### Added

* SiteSplit takes align: 'start' to top-align its text with the picture from 64rem; 'center' stays the default.
* SiteTranscript takes wrap='scroll': each command and line stays on one row that scrolls sideways at a narrow width, instead of breaking inside a word; the default stays wrap. <!-- upstream: 7001 -->

### Changed

* SiteQuestionList writes less markup per question (a details, a summary and a div): the chevron and the summary styling move to one group class in the stylesheet, with the same look and focus ring <!-- upstream: 7003 -->
* basalt-ui shot writes each anchor's contact sheet as numbered parts about 6000 px tall at most, each on a fresh page, so a tall anchor no longer sets the run's peak memory (4 GiB before, about 1 GiB now); metrics.json lists them in anchors[].sheets, which replaces anchors[].sheet: run basalt-ui sync so the reviewer agent reads them <!-- upstream: 7020 -->
## [3.26.0](https://github.com/jkrumm/basalt-ui/compare/v3.25.0...v3.26.0) (2026-12-12)

### Added

* basaltAstro's `speculation` option takes `{ prefetch: { exclude: ['/room*', '/api/*'] } }`: each pattern is left out of the prefetch rules beside /demo*, for paths that other apps serve behind the same origin. `'prefetch'` keeps today's rules. <!-- upstream: 6965 -->
* `SiteHero` takes `titleWidth` (`wide` gives the title a 34ch measure for a two-line headline) and `actionsAfter` to place its actions under the children. <!-- upstream: 6973 -->
* SiteHead takes `articleJsonLd={false}` for an article: it keeps `og:type` article and the article tags and writes no `Article` JSON-LD, for a page whose site writes a richer one. <!-- upstream: 6964 -->
* SiteSection in basalt-ui/static draws a section of your own under the shared heading and standfirst the landing blocks use, with its body at the frame's full width. A page no longer copies the heading's classes by hand. <!-- upstream: 6969 -->
* SiteCodeBlock takes an action, the label of a filled button under the block that copies it. A page whose one action is to copy a prompt or a command shows a visible control, where the icon button only appears on hover. <!-- upstream: 6969 -->
* SiteBand takes tone="night": the dark token set in both color schemes, so a band stays dark on a light page and on a dark one. <!-- upstream: 6975 -->
* SwatchPicker takes size="large" for 40 px discs, a 44 px touch target on a coarse pointer; the 28 px default is unchanged. <!-- upstream: 6980 -->
* SiteTranscript in basalt-ui/static draws a terminal run: each command with the lines it printed (plain text or a finding with location, rule, caught value and fix), an exit chip toned by its code, and an optional staggered reveal. Set it in a SiteWindow. <!-- upstream: 6976 -->
* A `tokens` row of `.basalt/manifest.json` takes `"scope": "page"`: `basaltAstro()` leaves that css sheet out of `.basalt/sources.css`, so a sheet for one page (the accents of a campaign page) ships in that page's css when the page imports it, and in no other. <!-- upstream: 6981 -->
* `AccentSwitch` (`basalt-ui/static`) is a static accent picker for a content site: toggle buttons whose labels are props, no island and no module script. `siteScript()` gains an `accent` duty (`SiteScriptPart`) that sets `data-accent` on `<html>` and stores it in `basalt:appearance` as `setAppearance` does; `persist={false}` leaves it at this page. `basaltAstro()` inlines the duty on a page that renders the switch. The full head script grows by about 170 B gzip. <!-- upstream: 6978 -->
* `SitePicture` takes `accent`: a map from accent name to its `{ light, dark, narrow }` files. While `<html>` wears that `data-accent` the pair shows in place of the default one, by CSS alone, and only its file is fetched. A page needs no stylesheet of its own for it. <!-- upstream: 6978 -->
* SiteLink and SiteCodeBlock pass data-* attributes through: a link to its anchor, the copy button to the button, so an app can put analytics hooks such as data-umami-event on them. <!-- upstream: 6982 -->

### Changed

* SiteStory's fallback (no scroll timelines, reduced motion, short screens, print, more than five steps) now shows each step as a row from 64rem, its text beside its picture with the sides alternating, so a picture narrower than its column no longer leaves an empty half row; below 64rem it still stacks. <!-- upstream: 6967 -->

### Fixed

* `basalt-ui shot --dist` serves an Astro build.format 'file' route its own page (`/lab/a` is `lab/a.html`), not the root index.html <!-- upstream: 6962 -->
* `basalt-ui shot --dist` on a site root fails a route with no built page by its name (`route /lab/c has no page in dist`) instead of shooting the home page; an app root keeps the single-page fallback <!-- upstream: 6966 -->
* SiteBand is a container, so a @narrow: or @wide: child switches at the band's width <!-- upstream: 6972 -->
* SiteSplit's media is optional in its type, so an Astro page that passes it as the media slot passes astro check. <!-- upstream: 6969 -->
* `setAppearance` takes `{ persist: false }`: it applies the attributes and writes no `basalt:appearance` key, as `setScheme` does, so a demo accent no longer leaks to other pages. <!-- upstream: 6979 -->
* A site island may import `SwatchPicker` from `basalt-ui/ui/swatch-picker`, and `basalt-ui doctor` accepts the import. <!-- upstream: 6980 -->
* `SitePicture` keeps the ratio of the file it shows when `imageClassName` says `aspect-auto` (bare, or behind `@narrow:`, `@regular:` or `@wide:`): the box had no height until the file decoded, which shifted the page under a phone capture in a crop such as `aspect-4/5 @narrow:aspect-auto`. <!-- upstream: 6977 -->
* SiteFacts sets a value of more than twelve characters, a name or a phrase, at the text-lg size, so a row of names no longer outsizes the section heading above it at 390 px. Figures keep the title size. <!-- upstream: 6987 -->
## [3.25.0](https://github.com/jkrumm/basalt-ui/compare/v3.24.0...v3.25.0) (2026-12-11)

### Added

* SiteHero takes layout 'stacked' or 'centered' (the picture under the text at full width, with bleed to run it off the end edge), a pill, a note beside the actions and titleSize 'masthead'; its large title sizes now track tight. SiteWindow in basalt-ui/static frames a product shot in a flat browser or app window. <!-- upstream: 6840 -->
* SiteSplit puts a claim beside a large picture, and SiteStory with SiteStoryStep tells three to five steps whose stage stays in view while the text scrolls, by CSS alone; both ship no script. <!-- upstream: 6843 -->
* `basalt-ui shot --landing <routes>` (default `/` on a content round) marks the pages that sell: the site reviewer scores them out of 100 by the new landing rubric, points earned per axis, and every round adds one `_fold` crop per route, the first screen at 1440×900 and 390×844. <!-- upstream: 6848 -->
* Static pages move in CSS alone. `static.css` has the classes `reveal`, `count-up` and `marquee`, a same-origin navigation cross-fades the page body while `SiteHeader` and `SiteFooter` stay put, and reduced motion, `data-motion="reduced"` and a browser without a feature show the finished page. `stagger`, in `static.css` and `tailwind.css`, now takes the place among siblings when `--i` is not set. Action: set `--i: 0` on a `stagger` element that must start at once. <!-- upstream: 6841 -->
* SiteFacts sets three to five checkable facts under a hero; SiteBento takes joined tiles, and SiteFeature a bleed body, a linked tile (href) and a large figure with its source. <!-- upstream: 6839 -->
* `SiteArticle` takes a `breadcrumb`, an `author` and `modified` line, an `action` drawn after the first section and at the end, and `related` posts; `SitePostList` takes `featured` for a wide first tile; the MDX `Figure` takes `width="wide"`. <!-- upstream: 6837 -->
* SiteBand gives a section its own surface: a grid, dot or brand-field pattern and a raised, inverted or brand tone, from the tokens and with no script. <!-- upstream: 6838 -->
* `client:interaction` on `basaltAstro()`: an island hydrates on the first pointer, focus or touch that reaches it, so a server-rendered picture loads no JavaScript until a visitor reaches for it. <!-- upstream: 6844 -->
* SiteHeader takes an announcement strip, a primary action that stays in the bar and ends the phone menu, and a featured entry beside a menu's rows; the phone menu's menus are disclosures with 44 px targets. SiteFooter takes license and source for its closing row. <!-- upstream: 6842 -->
* `basaltAstro({ speculation: 'prefetch' })` writes `speculationrules.json` into the built site: same-origin links prefetch at moderate eagerness, so a click lands on a page the browser already has. The host sends the `Speculation-Rules` header the build logs. Off by default. <!-- upstream: 6845 -->
* Static sites get a `text-headline` type step at 40 px (line height 1.1), between `text-display` and `text-hero`, for a phone landing headline that a token can set without a waiver. Action: none; use it on a title that is too large at 390 px. <!-- upstream: 6855 -->
* A basalt-landing skill for a page that sells: brief, three concepts, copy, a build from the shipped parts with the real product as the picture, and a critique loop on the rendered page. A site install gets it from init and sync, in .claude/skills or, for OpenCode alone, .agents/skills, and the site block names it; basalt-site's landing line now points to it. <!-- upstream: 6901 -->
* `SiteHead` writes icon and manifest links (`icons`), a `theme-color` pair, `og:image` size and type, `og:locale:alternate`, and JSON-LD from `breadcrumbs` and `site`. It now locks Dark Reader out (`darkReaderLock={false}` allows it) and warns once per page without an `image`, or per article without an author `url` or `modified` date. Drop `theme-color` and `darkreader-lock` tags a layout writes by hand. <!-- upstream: 6905 -->
* SitePicture in basalt-ui/static shows a screenshot that has a light and a dark file, and optionally a narrow pair. The page's scheme picks the one that shows, data-theme included, with no script, and only that file is fetched. <!-- upstream: 6913 -->
* `basaltAstro({ crawl })` writes `robots.txt`, `llms.txt` and a Markdown twin per content page into the built site. <!-- upstream: 6933 -->
* `basaltAstro({ shareImages: true })` draws one 1200x630 share image per page at the end of a static build, from the page's `og:title` and `og:description` in the site's token colors, and `SiteHead` names it. Install the optional peers `satori` and `@resvg/resvg-js`. <!-- upstream: 6934 -->

### Changed

* RichTooltip loads its popup on the first hover or keyboard focus, so a page that draws it no longer loads Base UI's Tooltip with the first load; apps change nothing. <!-- upstream: 6788 -->
* A `SitePostList` card without an `image` reads as a text card: larger title, words centred in the tile. <!-- upstream: 6837 -->
* the site agent layer states two postures in the basalt-site rule, restraint for guides, articles and docs and full commitment for a landing, product or campaign page, and the managed block's precedence line points to it instead of "Restraint over a bold aesthetic" <!-- upstream: 6939 -->

### Fixed

* A MailThread message from an earlier year prints its year, and a focused message row draws its full 2 px outline inside the card instead of clipping to a divider. <!-- upstream: 6821 -->
* shot names a card by its heading, so one absent in a state no longer renumbers the others <!-- upstream: 6820 -->
* SiteFooter's content shares the header's left edge; it sat 8 px left of it on a wide screen. <!-- upstream: 6842 -->
* A focused first or closed last message row of a MailThread follows the card's rounded corners, so its outline is no longer cut there. <!-- upstream: 6821 -->
* usePeek's fullPageHref carries the router's basepath and rewrite, so a copied record address opens the record under a base path; an app that prefixed the base itself drops that prefix <!-- upstream: 6858 -->
* MailThread prints a message's year in the format's time zone, not the host's, so a message from last year keeps its year on any host zone. <!-- upstream: 6852 -->
* The edit hook names the design or site reviewer only where a harness places one, so a Pi-only install is no longer told to load a subagent it never gets. <!-- upstream: 6888 -->
* A PageBar whose view tabs do not fit shows an arrow on each cut edge, and an action label no longer lets the actions cover + View. <!-- upstream: 6859 -->
* shot names a content site's split and story blocks by their data-slot (site-split, site-story) instead of as bare sections <!-- upstream: 6891 -->
* sync writes a json token output as json: a row's format now sets --format, and a manifest row whose flags name another format is refused <!-- upstream: 6904 -->
* A first app build with a chart and a table no longer passes Vite's 500 kB chunk warning on Vite 8.4: basalt() splits the render engines and basalt-ui's tokens and charts off the route chunk. <!-- upstream: 6893 -->
* `defineControls` reads a `.labels()` entry when an option's `label` is accessed, not while the store is defined, so a route whose message catalogue loads later logs no uncompiled-message warning in production. <!-- upstream: 6899 -->
* A link inside SiteHeader's menu or phone sheet closes the menu it sits in, so a same-page anchor no longer leaves the sheet open over the page. The head script gains one listener and its gzip budget moves from 2,100 to 2,120 B. <!-- upstream: 6912 -->
* tokens:css rows spelled --extra=<file> are read by doctor's series check and by lint's --extra names, as the bare spelling is <!-- upstream: 6922 -->
## [3.24.0](https://github.com/jkrumm/basalt-ui/compare/v3.23.0...v3.24.0) (2026-12-11)

### Added

* c.spark takes width, in ch and never under its header (default 22), so a table of trends can narrow them and keep every column <!-- upstream: 6725 -->
* Board takes sorted for cells the app keeps in order: a card's menu lists column moves only and a drop inside its own column does nothing (KanbanCard move.sorted). A DataTable board is sorted. <!-- upstream: 6729 -->
* `c.money` takes `per`, the period of a rate: the header names `EUR/mo` and a phone card reads `1,100.00 EUR/mo` with both decimals. <!-- upstream: 6767 -->
* A RowList item takes valueTooltip, the full form of its value, shown on hover of the value and read after it by a screen reader, so a relative age can name its absolute time without a custom row <!-- upstream: 6749 -->

### Changed

* A Board of five or more columns narrows a column to 11 rem before it scrolls, so six fit a 1440 px window with the rail open. <!-- upstream: 6729 -->

### Fixed

* StatCell never cuts its figure for a status: a status too wide to sit beside it wraps there, or drops under it where little room is left <!-- upstream: 6670 -->
* SiteArticle draws no empty footer box when its footer slot is empty: an Astro layout that forwards an unused footer slot no longer leaves a ruled gap under every article <!-- upstream: 6717 -->
* The y chip of a focused bar below zero reads the bar's value instead of 0, the baseline it stands on. <!-- upstream: 6699 -->
* The x tick a focused stacked bar's y chip covers is blanked by the value the chip prints, not the segment's own value. <!-- upstream: 6731 -->
* The design reviewer no longer charges a hover chip for a tick the readout replaces on purpose; a chip that paints over tick text is still charged.
* A lifted bar value's leader no longer runs through a neighbouring value label; an unnamed value whose leader would cross one is dropped instead, and a highlighted or largest value keeps its label. <!-- upstream: 6723 -->
* SiteArticle: a data-wide block beside a section navigation widens from 64rem, as it does on a one-column page. <!-- upstream: 6716 -->
* A focusable fact in PageSummary keeps its focus ring clear of its text, and the facts row leaves room inside its clip so the ring at the line's edge is not cut. <!-- upstream: 6727 -->
* A DataTable header's info mark stays centred on its label when another header in the row is two lines tall. <!-- upstream: 6728 -->
* PageBar's layout choice is reachable below the regular container tier: one button with the current layout's icon opens it as a menu. <!-- upstream: 6729 -->
* a table row's derived sheet titles a date identity column as its cell shows the date, never the raw Date string <!-- upstream: 6753 -->
* basalt() reads the basalt-ui imports of an installed package that declares basalt-ui as a peer, so its parts get their content classes, and an app module importing it gets the table and prose sheets. A module that imports ArticleLayout gets the prose sheet too. <!-- upstream: 6741 -->
* The `basalt-ui shot detect` command reports a figure an ellipsis cuts (a `StatCell` value printed as "U…") as a P1 `craft-6/cut-figure` finding naming the cell. <!-- upstream: 6742 -->
* Tooltip and RichTooltip popups carry role="tooltip", so basalt-ui shot crops them in its tooltip state <!-- upstream: 6749 -->
* PageBar identity wraps a long record title onto further lines at a narrow width instead of ending it in an ellipsis. The basalt-page rule no longer requires an identity on a record page that has no subtitle or tags. <!-- upstream: 6787 -->
* An app that imports partView from basalt-ui/ai gets the prose sheet, so a chat page's markdown gets paragraph spacing and heading sizes without importing basalt-ui/prose.css. <!-- upstream: 6784 -->
* A RowList row is one width and one radius at rest, hover and focus, a row with actions only takes the hover surface and its focus ring clears the label, and bodyRows takes a whole number of rows from 1, so a one-row list is one row tall <!-- upstream: 6794 -->
* A BarList row is one width and one radius at rest, hover and focus: its list bleeds 8 px past the content edge instead of each row sitting 8 px left of it, and the row takes the 5 px chip radius. <!-- upstream: 6816 -->
## [3.23.0](https://github.com/jkrumm/basalt-ui/compare/v3.22.0...v3.23.0) (2026-12-11)

### Added

* RailPanel takes buttonAttributes for its rail button, and PanelRail's panel title and close button carry the data-slot names panel-rail-title and panel-rail-close. <!-- upstream: 6677 -->

### Changed

* PanelRail loads only its frame before the first paint; the buttons, the panel's header, handle and body and the phone's sheet follow in chunks of their own, and a panel remembered open no longer slides in when the panels arrive after mount. <!-- upstream: 6677 -->

### Fixed

* A failed matcher prints a NodeList, HTMLCollection, Event, window or CSSStyleDeclaration as one line, as it already did for a DOM node, instead of its object graph. <!-- upstream: 6672 -->
* PageBar and BarTitle titles space their words like Section titles: a two-word title no longer reads as one word <!-- upstream: 6675 -->
* BasaltFonts no longer prints an HTML comment into every page's head, bytes that count against a page weight budget; a site that stripped head comments for it can drop that step. <!-- upstream: 6671 6682 -->
* ChartCard top-aligns its empty and error message in a held body, so a tall card no longer centres a line in more than 40 % void <!-- upstream: 6700 -->
## [3.22.0](https://github.com/jkrumm/basalt-ui/compare/v3.21.0...v3.22.0) (2026-12-10)

### Added

* A `StatCell` row takes `part`, the `tone`, `quiet` and `outline` of a `Meter` part (or the part itself), and draws that part's key before its label, so the rows are the meter's legend. <!-- upstream: 6625 -->

### Fixed

* A chart's keyboard and hover readout blanks a y tick its value chip meets by up to a pixel, where both stayed drawn. <!-- upstream: 6645 -->
* Section columns: a column item that links where its parent does is the active one and the pair is one palette row; a column's only group no longer repeats the column title; a collapsible rail section shows its fold chevron; the More badge on a phone no longer covers the dots. <!-- upstream: 6634 -->
* A `StatCell` row with a long value keeps its label; the value is cut with an ellipsis. <!-- upstream: 6625 -->
## [3.21.0](https://github.com/jkrumm/basalt-ui/compare/v3.20.0...v3.21.0) (2026-12-10)

### Added

* EventListItem is exported from basalt-ui/cards, so an app can type the items it builds. <!-- upstream: 5958 -->
* The keyboard-shortcut list shows a useHotkey key that carries meta: { name }, and basalt-ui/shell exports the CommandPaletteProps and Command types. <!-- upstream: 5964 -->
* A Toolbar takes orientation="vertical" and lays its controls out as a column, so it needs no className or wrapper; its separator turns horizontal. <!-- upstream: 5976 -->
* `basalt-ui/page` exports `Heading` (`level`, `size="title"` or `"headline"`) for a heading no frame draws: a record title in a peek, a card title that is its own link, a popover title, a heading row that ends in your own nodes. It replaces the `primitive-bypass` waiver on a raw `h1` to `h4`. <!-- upstream: 5967 -->
* `basalt-ui/page` exports `DividedList` and `DividedItem`: a bare list with a hairline between rows of any nodes, with no card and no title of its own. <!-- upstream: 5967 -->
* `Section` takes `quiet`, which asks for the quiet sub-heading apart from `headingLevel`, such as on an `h2` over cards titled `h3`. <!-- upstream: 5967 -->
* `StepRail` takes `seconds`, which writes each step time with its seconds. <!-- upstream: 5967 -->
* RichTooltip from basalt-ui/ui/tooltip: a title, one line and a shortcut on hover or keyboard focus, around any control, including one that owns its own popover or menu. <!-- upstream: 5994 -->
* `Sheet` takes `defaultSnapPoint`, `snapPoint` and `onSnapPointChange`, a `peek` rest below `third`, `fill` (as tall as its highest rest whatever it holds) and `bottomInset` (a bottom sheet stands on a pinned bar). <!-- upstream: 6027 -->
* basalt/native-title at warn: a native title attribute on a button, link, input, summary or an interactive basalt part (Button, ToolbarButton, Input and the like) is a finding, with Tooltip, RichTooltip and Popover as the instead. title stays a heading prop on Alert, PageBar and the cards. Run basalt-ui sync to take it. <!-- upstream: 6145 -->
* A table column can start hidden: `show: false` on a column option declares it hidden as part of the table, so a first visit and a bare address draw without it, All rows reads clean, and the Display list holds it unchecked and turns it on. <!-- upstream: 6157 -->
* `SiteField` takes `maxLength` and `minLength` and passes them to its input or textarea, so a `SiteForm` can set the length limits its fields enforce. <!-- upstream: 6262 -->
* `CardPhase` takes a `label` that names what failed in its error arm: "Could not load <label>.", as `QueryState` does. Four cards on one page no longer share the same words. <!-- upstream: 6340 -->
* SiteSubmit takes variant: 'primary' (the default) or 'secondary', the look of Button's secondary, so a page can place a second form beside its one primary call to action. <!-- upstream: 6349 -->
* SitePhoneFrame in basalt-ui/static draws a flat phone around a product shot or an island, so a site needs no radius waiver for a device frame. <!-- upstream: 6264 -->
* A chart takes `initialSize` (its box in px), so its server render is drawn at that size instead of 640 wide and scaled down with its labels. <!-- upstream: 6440 -->
* SitePostList draws its posts as picture tiles with layout="cards" (one to three a row, the whole tile one link), from a new image field on SitePost: { light, dark, width, height }. <!-- upstream: 6444 -->
* `SiteArticle` lets a `data-wide` block leave the reading measure where no TOC rail takes the room, and its table of contents marks the section being read in browsers with `:target-current`, with no script. <!-- upstream: 6442 -->
* `CollapsibleTrigger` takes `variant="row"`: a full-width disclosure row with a chevron and a label that wraps inside a narrow card. Pass it instead of a `Button` through `render` or a styled `Pressable`. <!-- upstream: 6473 -->
* Board takes rows: swimlanes with one column header strip and a foldable row header; a card moves between columns inside its own row. <!-- upstream: 6502 -->
* useFreshness returns the source timestamp, and RefreshButton prints the data's age and marks stale data (dataAt, dataStale). <!-- upstream: 6503 -->
* shot detect --verdict appends a round's one-line verdict to the page plan; the basalt-design skill sends a signed-in app to its own shot command; the skill's gaps table names the viewer, the turn list and wikilinks. <!-- upstream: 6504 -->
* DocumentViewer shows a PDF or a picture with page number, jump and zoom; pdf.js loads on first use. <!-- upstream: 6505 -->
* `EntityTitle` takes `wrap`: a title, linked or not, takes as many lines as it needs instead of ending in an ellipsis. <!-- upstream: 6588 -->
* c.entity takes subLines to let its sub line wrap on a phone list row instead of truncating ('all' or a line count, as a bar list detailLines). <!-- upstream: 6592 -->
* Board takes layout="matrix" and axes: four columns drawn as a two by two grid with axis labels. <!-- upstream: 6560 -->
* `PanelRail` from `basalt-ui/page`: the frame of a screen with an icon rail and one panel at a time. The panel is the window less the bar, pushes the screen from a room of 1280 px and floats below it, resizes from 320 to 560 px, and is a bottom sheet on a phone; `useRailLink` lays a `?panel=` link over the remembered panel. <!-- upstream: 5848 -->

### Changed

* An outside web link in an EventList item (an href to https:// or http://) opens in a new tab with rel="noopener noreferrer"; an in-app path or a mailto link stays as it was. <!-- upstream: 5958 -->
* The SortableList drag handle no longer carries a native title; its aria-label and hint name it. <!-- upstream: 6145 -->
* `sync` writes one override for the roots that lint alike in `.oxlintrc.basalt.json` and `.stylelintrc.basalt.json`, listing every root in `files`, instead of repeating the same rules per root; the findings are the same. Run `sync` after upgrading. <!-- upstream: 6259 -->
* `basalt-ui doctor` starts oxlint once for the seeded offenders of check 11 and oxfmt twice for check 9, instead of once per directory and per path: on a monorepo with 35 source directories it takes 2.4 s instead of 10 s. It checks the same things. <!-- upstream: 6261 -->
* Landing blocks keep one type ladder on a phone: block headings take the new site step `text-title` (24 px, 30 px from the wide size), a `SiteFeature` title is 18 px and its description the base size, so it matches the block's standfirst. <!-- upstream: 6345 -->
* cn() caches the merged class string per joined input, bounded at 512 entries with least-recently-used eviction, so a class set a render repeats is merged once: 20000 identical calls take about 3 ms instead of about 70 ms. The result is unchanged. <!-- upstream: 6431 -->
* SiteArticle sets its meta line in the article's sans face at the small size and muted ink, so a byline reads as prose; drop any wrapper that only undid the monospace face. <!-- upstream: 6443 -->
* SiteArticle writes the table of contents and the section nav into the HTML once each, shown as a disclosure on a narrow layout and as a rail on a wide one; a browser without ::details-content keeps the disclosure at every width. SiteNav and the TOC carry no per-entry classes. <!-- upstream: 6441 -->
* Long text reads at about 70 characters a line: `--basalt-measure` is 54ch (was 72ch, about 92 characters) for `Prose`, `SiteArticle` and `ArticleLayout`, and prose table cells and inline code pad on the spacing scale (8 by 12 px, 2 by 6 px). <!-- upstream: 6442 -->

### Fixed

* In a bespoke directory (`manifest.bespoke`) a Button takes a CSS-module class: `require-static-classes` is off there, so a class built at runtime on a design-system component in that directory is no longer checked. Run `basalt-ui sync` to take it.
* The command palette's dialog is anchored near the top, so the search field stays put while the query narrows the list. <!-- upstream: 5964 -->
* A named ScrollArea that fits its content keeps role region, so axe no longer reports aria-prohibited-attr on it. <!-- upstream: 5979 -->
* A failed `StepRail` step (`tone="bad"`) draws its words and its detail line in the bad tone, as its glyph and bar already do. <!-- upstream: 5967 -->
* A list card's scroll region is a named region whether or not it scrolls, as a named ScrollArea is, and the mailbox reader's scroll stop is named by its subtitle. <!-- upstream: 5983 -->
* An error toast no longer fails axe `aria-hidden-focus`: it is no longer `aria-hidden` while focusable (`aria-live="off"` keeps the `role=alert` mirror as the one announcement), and the toast close button is never `aria-hidden`. <!-- upstream: 5992 -->
* A MenuItem starts its icon and label together; a checkbox, radio or submenu indicator stays at the end. <!-- upstream: 5999 -->
* A menu, popover, select or combobox in a sheet draws its content at full opacity when it has an anchor and no trigger. <!-- upstream: 6160 6165 -->
* installDomShims makes a DOM node inspect as one line (`<div id="seats" data-testid="seats">`), so a failed matcher on a mounted element no longer prints the React fibre graph behind it (70 s and 2.7 GiB for one test file). <!-- upstream: 6260 -->
* `basalt-ui shot` anchors a site's pages and reads them by the content rubric when it runs above a site root and an app root: each served page decides, and the run names its choice. <!-- upstream: 6269 -->
* `basalt-ui doctor` skips HTML comments in its app-wiring check: a commented `<html>`, boot script or viewport meta no longer counts as the app's. <!-- upstream: 6346 6350 -->
* SiteQuestionList's focus ring no longer touches the question text: the summary takes an inline inset with a matching negative margin, so the text stays on the column's edge. <!-- upstream: 6343 -->
* `basalt-ui shot` skips an `inert` or `aria-hidden` picture when it looks for a focus target or a keys host: an anchor with no other target reports `no focus target`, not an error. <!-- upstream: 6348 -->
* Two basalt-ui shells in one document no longer log "already registered" warnings for every chord. <!-- upstream: 6351 -->
* The shot's keys state skips a host the page cannot focus, so a card whose chart sits in an idle, inert box no longer fails the shot. <!-- upstream: 6353 -->
* shot detect --lint reads an oxlint file URL (a JetBrains terminal names files so) as the same root-relative path as a plain name, so its anchors and cites match a run outside it. <!-- upstream: 6358 -->
* A `SiteCallToAction` that closes a page no longer draws a doubled rule above the site footer. <!-- upstream: 6391 -->
* The site rubric no longer fails a part's own label sizes as prose, and `basalt-ui shot detect` on a site round no longer reports a nested radius step where the parent's padding is at least its radius. <!-- upstream: 6391 -->
* A `SiteComparison` keeps its card's lit top edge over the pinned row-label column. <!-- upstream: 6412 -->
* Bars and other charts with the y axis off (axes="x") no longer print a stray y value on hover or focus. <!-- upstream: 6424 -->
* A site paints its root: static.css sets the canvas and ink on :where(:root), so dark mode no longer shows the browser's black behind a page. Doctor check 12 flags a site layout whose root no class or installed sheet paints.
* SiteNav marks the current page in neutral ink, not with the brand accent. <!-- upstream: 6441 -->
* `basalt-ui shot` reads a wrapped inline run line by line, so inline code broken across two lines is no longer reported as overlapping text. <!-- upstream: 6442 -->
* A SiteHeader menu closed with Escape right after a click or Enter stays closed: the pending hover delay no longer reopens it. A page without the head script keeps the browser's behaviour. <!-- upstream: 6459 -->
* A linked or pressable StatCell lifts its surface on hover, so its hover frame differs from rest; an inert cell is unchanged. <!-- upstream: 6578 -->
* A StatCell whose figure is its meter's value no longer prints that value twice: the meter's readout drops out. <!-- upstream: 6579 -->
* A title that already ends in a mark keeps that mark alone in a load error ("Could not load Why?"), where it gained a second period. <!-- upstream: 6593 -->
## [3.20.0](https://github.com/jkrumm/basalt-ui/compare/v3.19.0...v3.20.0) (2026-12-08)

### Breaking

* `Section` with `headingLevel={3}`, or the new `4`, draws a quiet sub-heading: small and muted, its body closer, a `summary` count in tabular figures. Before, level 3 looked like level 2: a section that needs the title look takes `headingLevel={2}`. Run `basalt-ui migrate --from 3.19.0 --profile <profile>`. <!-- upstream: 5764 -->

### Added

* `Callout` takes `fold="open"` or `fold="closed"`: the body folds under the title as a native disclosure that the keyboard opens and find in page reaches, with no wrapper of your own. <!-- upstream: 5765 -->
* `RowList` items take `labelLines` to wrap a label onto several lines or show it in full. <!-- upstream: 5791 -->
* `CardGrid` takes `min="list"`, a 20 rem track for cards that each hold a list: four across a 1800 px page and two on a tablet, and a short row keeps its width. <!-- upstream: 5792 -->
* Skeleton height takes a percentage of its parent as well as px: height="100%" fills a parent with a set height, so a placeholder needs no waiver. <!-- upstream: 5804 -->
* Alert takes `floating`: an opaque card over the page, with the card radius and the overlay shadow, so an overlay notice needs no wrapper of its own. <!-- upstream: 5889 -->
* CommandPalette takes groups: the app's own lists ('Recent', 'This page'), drawn before the command groups, each row with an icon, a reference and a kind column. PaletteResult and Command gain reference and kind, and a result's kind is now a right-aligned column instead of a chip. <!-- upstream: 5793 -->
* A `dated-axis` recipe shows how to draw items that wait for a date on a time axis: `chartLabels.axis` with `nice: false` ticks the dates, with no lint waiver. <!-- upstream: 5795 -->
* Button takes variant="link", a text action with no box (Show all, unclamp). <!-- upstream: 5798 -->
* EventList takes text="whole", which prints every title and body in full, wrapped, with no fold. <!-- upstream: 5798 -->
* Facts takes layout="figures" (right-aligned mono figures at a row's end, as wide as the figures) and layout="inline" (one wrapping line). <!-- upstream: 5798 -->
* StatGroup takes variant="tiles", one tinted tile per figure with no base required. <!-- upstream: 5798 -->
* `basalt-ui/page` exports the panel core (`resolveAsideDocking`, `asideDockQuery`, `widthStore`) and `basalt-ui/tokens` exports `SIZE_CLASSES`, so an app can build its own panel presentation on the shipped docking rules (docs/panel-core.md). <!-- upstream: 5809 -->

### Fixed

* A `StepRail` step label wraps to two lines, then clips, where it truncated to one. <!-- upstream: 5790 -->
* `basalt/primitive-bypass` allows `<dialog open aria-modal="false">`, the shape of a non-modal panel in an app with its own shell, so it needs no `role="dialog"` waiver. <!-- upstream: 5794 -->
## [3.19.0](https://github.com/jkrumm/basalt-ui/compare/v3.18.0...v3.19.0) (2026-12-08)

### Added

* `Page fill="last"` gives a padded page's last block the height left over, at least 320 px (`{ last: true, min }` sets the floor); the page scrolls when it does not fit. <!-- upstream: 5697 -->

### Fixed

* A chart given `empty` draws its data once the query has settled with rows, as every other frame does; before, an `empty` whose `when` did not hold, or an unconditional one, still showed the empty state over loaded data. <!-- upstream: 5672 -->
## [3.18.0](https://github.com/jkrumm/basalt-ui/compare/v3.17.0...v3.18.0) (2026-12-08)

### Added

* MailList: selection is optional (without onSelectedChange the list has no checkbox, no x key and no bulk bar), and unreadLabel names the unread mark in each row's accessible name. <!-- upstream: 5603 -->
* An app may import a chart package no chart kind covers (a trading chart on lightweight-charts) in a directory listed under `bespoke` in `.basalt/manifest.json`, then `basalt-ui sync`; the finding there is now `rival-chart`, and the chart libraries a kind replaces stay banned. <!-- upstream: 5607 -->

### Changed

* Button documents coarse-pointer spacing that keeps neighbouring buttons' hit areas apart without making them taller. <!-- upstream: 5567 -->
* CommandPalette loads its dialog and the combobox under it on the first opening, so a closed palette costs an app only its key bindings. <!-- upstream: 5671 -->

### Fixed

* `basalt/import-boundary` accepts TanStack Query's persist client and persisters, so the first-paint cache snapshot recipe lints clean without a waiver. <!-- upstream: 5562 -->
* The spacing lint allows an env(safe-area-inset-*) inset: alone with a 0 fallback, in max() with a ladder calc(), or summed with a ladder step in calc(). A raw length beside it still fails. <!-- upstream: 5569 -->
* shot reads the content rubric and anchors a page by the root it runs under, so a site package beside an app root in one manifest gets its article and sections <!-- upstream: 5595 -->
* BarList and RowList draw their badge beside the title; it was dropped <!-- upstream: 5608 -->
* DataPanel shows the full error or empty message and action of a small table body. <!-- upstream: 5626 -->
* The oxlint peer and the oxfmt formatter move to the pair basalt-config 1.1.2 pins (oxlint 1.96.0, oxfmt 0.81.0), so basalt-ui doctor's peers and budgets checks pass beside it. <!-- upstream: 5635 -->
* BarList: a row with a detail spaces itself apart so its bar reads with its own label, and the loading skeleton reserves the detail lines of the rows it is given (pass placeholder rows while the query is pending). <!-- upstream: 5662 -->
* A DataPanel table in a stretched grid row no longer crashes the page with React error 185 when a row ends exactly on the edge of the box. <!-- upstream: 5628 -->
* The chart legend is set at 12 px, so a ChartCard with its own legend has three text sizes and `shot detect` no longer reports craft-2/font-sizes on it. <!-- upstream: 5656 -->
## [3.17.0](https://github.com/jkrumm/basalt-ui/compare/v3.16.1...v3.17.0) (2026-12-07)

### Added

* basalt-ui/content re-exports the ExtraProps type of react-markdown, so a Markdown component override types its hast node prop without importing react-markdown <!-- upstream: 5531 -->
* basalt() takes app.statusBarStyle ('default', 'black' or 'black-translucent') for the iOS apple-mobile-web-app-status-bar-style meta; the default is unchanged. <!-- upstream: 5532 -->
* A Brazilian Portuguese message pack: `ptBR` from `basalt-ui/messages/pt-br`. `init --locales` reads `pt` and `pt-BR` as it; `pt-PT` gets no pack. <!-- upstream: 5447 -->
* A StatCell row takes points and draws them as a micro trend between its label and value. On a phone a cell with such a row takes a whole line of its StatGroup. <!-- upstream: 5462 -->
* Status takes `truncate`: its word stays on one line and ends in an ellipsis, and the full word is still read by a screen reader. The default still wraps. <!-- upstream: 5561 -->

### Changed

* The default error line keeps the title's own casing: a card titled "Cloudflare" reads "Could not load Cloudflare.", and one titled "Revenue" reads "Could not load Revenue.". <!-- upstream: 5448 -->

### Fixed

* basalt-ui shot finds Playwright installed as @playwright/test, or in another workspace package, instead of asking to add it to the app. <!-- upstream: 5439 -->
* `basalt/router-search` accepts a literal search whose only key is `redirect`, the return target a guard hands the sign-in route. Drop a waiver on that line: `basalt-ui lint --stats` fails on one that suppresses nothing. <!-- upstream: 5511 -->
* A Sparkline's now dot stays inside its plot box, on the line's last point, at every width. <!-- upstream: 5533 -->
* `basalt-ui doctor` and an eject --adopt no longer report a dropped data-slot on an unedited `card` or `info-hint` eject: a slot a core module renders counts as kept when the ejected file imports that module. <!-- upstream: 5442 -->
* data-motion="reduced" now stops every CSS animation, transition and smooth scroll under it, and a bar chart with enterDelay draws at once there, so a calm mode needs no rule of its own; put it on <html> to reach portaled popups. <!-- upstream: 5436 -->
* `shotState` keeps a pending query with no data pending in the empty shot phase, so a query restoring from a persisted cache no longer reads as a loaded empty array. <!-- upstream: 5550 -->
* A `StatGroup` strip with one shared failure or cause draws no column divider through its message and its Retry. <!-- upstream: 5448 -->
* Every `c.meter` track in a column has one length: the readout beside it keeps the width of the scale's end, not of its own value. <!-- upstream: 5448 -->
* A spec on a string field with options and no as now draws a select, and its filter pill prints the picked option's label instead of the raw value. A page bar with a single enum filter puts it behind the Filters button on a narrow page, so the view tabs stay visible on a phone. <!-- upstream: 5451 5503 -->
* MiniBars and Sparkline in a narrow chart box show the whole focused reading and keep the end labels clear of the focus ring; a failed EventList names itself in its error. <!-- upstream: 5468 -->
* The command palette lists Toggle sidebar only where a rail is drawn: not without an AppShell, nor in the top layout. <!-- upstream: 5597 -->
## [3.16.1](https://github.com/jkrumm/basalt-ui/compare/v3.16.0...v3.16.1) (2026-12-07)

### Fixed

* `NativeSelect` is a module of its own (`basalt-ui/ui/native-select`, still exported by `ui/select`), so an entry that draws only the native control no longer loads `Select` when a lazy chunk uses it. An app that ejected `select` to restyle `NativeSelect` ejects `native-select` too: the table pager and `PropertyList` take it from the new module. <!-- upstream: 5415 -->
* `basalt-ui doctor` check 5 (lint-scan) counts a `basalt-ui lint` call reached through a workspace filter or through a package script of an app under a declared root, so a monorepo that runs the lint in its apps no longer fails the check. <!-- upstream: 5410 -->
## [3.16.0](https://github.com/jkrumm/basalt-ui/compare/v3.15.0...v3.16.0) (2026-12-07)

### Added

* Meter draws an outlined part, qualitative bands behind a bar with a target, and a caret for a value past max; MiniBars stacks a second series on each bar and takes max for a shared scale. <!-- upstream: 5357 -->

### Changed

* The phone section bar writes an item slot's `short` under its icon when it has one, in place of the truncated `label`. `short` also still gives the collapsed rail its glyph letters. <!-- upstream: 5358 -->

### Fixed

* The rail search row is named by its visible text: its shortcut keycaps are hidden from assistive technology, so an axe scan no longer reports label-content-name-mismatch on it. <!-- upstream: 5361 -->
* `basalt/app-spacing` no longer reports a data string such as `me-sub` as a margin class: a margin needs a value (a number, `px`, `[…]` or `(…)`). <!-- upstream: 5358 -->
## [3.15.0](https://github.com/jkrumm/basalt-ui/compare/v3.14.0...v3.15.0) (2026-12-06)

### Added

* tokens:css --extra takes a fonts key (sans, head, mono) in the series file, so a Tailwind app keeps its own faces through the generated token sheet with no app theme block, no --font-* or --basalt-font-* declaration and no waiver. <!-- upstream: 5199 -->
* themeScript.file takes a directory under the out dir (file: 'assets/theme'), so a host that serves only /assets/* needs no extra route <!-- upstream: 5210 -->
* DataPanel takes a chart over its body in the panel's own phase (a 72 px box that leaves the body a self-sizing bare table), and footerEnterDelay, which brings the footer in on the rows' clock <!-- upstream: 5213 -->

### Changed

* The dialog docs say how keyboard capture works: the popup stops Arrow, Home and End keydown events, so a viewer key takes useHotkey with capture: true and enabled: open, and a window listener misses it otherwise. <!-- upstream: 5212 -->

### Fixed

* MenuRadioItem closes the menu on click on every pointer, as its docs say; it stayed open under touch emulation because Base UI defaults a radio item to closeOnClick false. <!-- upstream: 5211 -->
* basalt() and basalt-ui lint now scan the workspace libraries an app depends on for basalt-ui imports, so a library's own parts (such as basalt-ui/content) get their Tailwind utilities with no hand-written @source line. <!-- upstream: 5204 -->
* A Bars chart with height fill now follows its parent when the parent shrinks or grows (its root took the engine's 320 px fallback in a parent that set no h-full on it), and the first chart of a page no longer builds the compact number formatter for the counts of its summary. <!-- upstream: 5214 -->
## [3.14.0](https://github.com/jkrumm/basalt-ui/compare/v3.13.0...v3.14.0) (2026-12-06)

### Added

* DataTable takes `rowTone` on `useDataTable`: a tone per row (or `{ tone, label }`, which speaks the label once), drawn as a bar at the row's start edge that runs the row's full height in every tier. A `LegendEntry` takes a `tone` in place of a `color`, so a legend can name the bar's tones. <!-- upstream: 5133 -->
* Pressable takes size="fill" (the whole box of a positioned parent, with its own radius) and a rounded-ctrl or rounded-chip className; className flex-1 and the other flex-grow classes apply layout on every primitive again. vars({ '--x': v }) from basalt-ui/core/cn types a style of custom properties and shadcn/no-inline-styles accepts it at the prop or spread into a literal. no-unknown-classes allows the package radii and utilities at parts and app where a root finds no sheet. DataPanel docs name the 96 px body floor and the narrow strip's two columns. <!-- upstream: 5134 -->
## [3.13.0](https://github.com/jkrumm/basalt-ui/compare/v3.12.1...v3.13.0) (2026-12-05)

### Breaking

* Cards draw no ring: a soft top-lit edge (`--basalt-card-lit`) and a faint drop (`--basalt-shadow-card`) tell a card from its surface, in every frame that carries `shadow-card`, form sections and mail threads included. A card is positioned and its own stacking context. A hand-built card that outlines itself with a border now reads outlined: use `bg-card-face shadow-card` with no border, or `Card`, and regenerate your tokens file with `basalt-ui tokens:css`. Run `basalt-ui migrate --from 3.12.1 --profile <profile>` to list the cards it touches. <!-- upstream: 5070 -->

### Added

* c.entity and c.meter take a width in ch, the column's floor in a narrow card, so a name, a text cell and a meter fit 352 px without a sideways scroll; nested tables take blank, which draws nothing in a continuation row's empty cells. <!-- upstream: 5088 -->
* RowList and BarList items take detailLines, a detail that wraps onto 2 to 6 lines or all of it, so a row of names is read whole; BarList items take a detail line between the label and the bar. <!-- upstream: 5088 -->
* `enterDelay` times when a row or a bar arrives, on the app's own clock: `RowList` and `useDataTable` take `enterDelay: (row) => ms`, `MiniBars` `(point, index) => ms`, and a bar series of `Bars` and `CartesianChart` `enterDelay: (datum) => ms`. A row fades in and rises 4 px, a bar grows from its baseline over the base step; `undefined` draws the item at once, and reduced motion draws every item at once. A chart that sets it loads the engine's motion renderer on first use (a separate chunk, no cost to other charts) and times no other part of the chart. A windowed table (`virtual`) ignores it. <!-- upstream: 5087 -->

### Changed

* In a narrow tier a rowState text is spoken once, wrapped, by the first value cell the tier keeps, without its column label, and the other value cells stay empty; it used to be printed in every value cell. A table wider than the card threshold draws it as before. <!-- upstream: 5088 -->

### Fixed

* `doctor` check 1 gives a file to the most specific declared root: a `parts` or `site` root nested under a `tokens` root no longer fails the parent for the cards, charts and table the nested directory imports. <!-- upstream: 5086 -->
* `buildPaletteCss` no longer declares `--basalt-shadow-card`, so an app that injects its output at runtime no longer gets the 2.x card ring back over the borderless card of `tokens.css`. <!-- upstream: 5093 -->
## [3.12.1](https://github.com/jkrumm/basalt-ui/compare/v3.12.0...v3.12.1) (2026-12-05)

### Fixed

* `Card` takes `fill={false}` to keep its content height where its parent centres it: since 3.12.0 a card that was an only child stretched to the parent's height, and the lint refused a height class. The lint message now names the prop. <!-- upstream: 5081 -->
## [3.12.0](https://github.com/jkrumm/basalt-ui/compare/v3.11.0...v3.12.0) (2026-12-05)

### Changed

* A card that is its parent's only child fills its height and is never shorter than its content, so the cards of one grid row end on one line whatever wraps them (a height in className is kept); CardGrid, except with min="tile", never strands one of 3 to 8 cards under a fuller row: three cards are three across or one per row. <!-- upstream: 5020 -->

### Fixed

* The `basalt-ui shot` command accepts its documented `--cookie` and `--expect-status` flags. <!-- upstream: 5075 -->
## [3.11.0](https://github.com/jkrumm/basalt-ui/compare/v3.10.0...v3.11.0) (2026-12-05)

### Breaking

* A hand-built card that keeps `bg-card` now reads lighter than the kit cards: cards paint `--basalt-card-face`, a step darker than the shell surface, so use `Card` or `bg-card-face` in its place. The shell surface keeps `--basalt-card`, and a selector aimed at it moves from `data-surface="card"` to `data-surface="shell"`. Light `inset`, `brand`, `good`, `warn` and `bad` darken by a hair. Run `basalt-ui migrate --from 3.10.0 --profile <profile>`. <!-- upstream: 5016 -->

### Added

* `Card pane` draws the card fill with no radius and no ring and fills its box: a full-height region of a `ResizablePanelGroup` or a column flush with the page edges, with `CardBand` as its head and a `ScrollArea` as its body. <!-- upstream: 5030 -->
* `EventList` takes `bodyRows: 'fit'`: the body is as tall as its entries, with no fixed height and no inner scroll, so a short note list draws no empty space and a long one reads whole in the page's own scroll. <!-- upstream: 5045 -->
* A `bespoke` directory may mix its own custom properties in `color-mix`, place by `inset`, `top` or `left` lengths and layer a `box-shadow` by lengths without a waiver; literal colors stay rejected. <!-- upstream: 5039 -->

### Changed

* A `RangeNavigator` pane of a `ChartCard` is now a slim 56 px strip and the plot above takes the rest of the box, with no `weight` from the page. Its span presets sit on that plot's legend row where they fit and under the strip where not. <!-- upstream: 5018 -->

### Fixed

* `Lightbox`: the thumbnail strip loads its pictures lazily and decodes them async, so opening a long set no longer requests every full-size picture at once. <!-- upstream: 5047 -->
* ArticleLayout keeps its table of contents visible below a sticky PageBar while scrolling. <!-- upstream: 5044 -->
## [3.10.0](https://github.com/jkrumm/basalt-ui/compare/v3.9.0...v3.10.0) (2026-12-05)

### Changed

* ChoiceCard marks selected cards with a brand-colored border and inset ring. <!-- upstream: 5017 -->
* The phone section bar is 52 px plus its bottom inset less 12 px, never under 8 px: 74 px over a 34 px home indicator and 60 px without, down from 99 px. Its targets stay 44 px and nothing changes from md up. <!-- upstream: 5014 -->

### Fixed

* `SplitPage`: while nothing is selected and `detail` returns nothing (`null`, `false`, `undefined` or an empty string), the list now takes the whole row instead of a narrow column beside an empty one, and the list column without `resize` is 320 px (it was at most 16rem). <!-- upstream: 5019 -->
* `AppShell` colors `html` and `body` with what it shows at the screen edges (the card on a phone, the canvas from `md`), and its phone safe areas with the card, so an installed iOS 26+ app no longer has a black or white status bar. Remove an app's own `html`/`body` background stand-in. <!-- upstream: 5015 -->
## [3.9.0](https://github.com/jkrumm/basalt-ui/compare/v3.8.0...v3.9.0) (2026-12-05)

### Added

* `CardGrid min="tile"` puts two image cards on a phone row and keeps their width on a short row, and `Skeleton ratio` holds a cover at the shape its track gives it. <!-- upstream: 4942 -->
* A form action takes an `icon`, drawn before its label in `FormFooter` and `form.Footer`, so a Save can carry the icon the rules ask for. `Button` takes its icon as a leading child. <!-- upstream: 4953 -->
* SettingsLayout's title is optional. A single-pane settings page under a PageBar no longer invents a second heading: with no title the header renders only its description. <!-- upstream: 4954 -->
* `Lightbox` (`basalt-ui/ui/lightbox`): a full-screen picture viewer with caption, counter, previous and next buttons, thumbnails, arrow-key and swipe paging; the caller holds `open` and `index`. <!-- upstream: 4973 -->
* An `EventList` entry without a `title` is its `body`, printed whole with its line breaks, and an entry takes a `status` (a verdict dot and word). `title` is therefore optional on `EventListItem`: code that reads it from an item handles `undefined`. <!-- upstream: 4960 -->
* The design reviewer takes a page plan's `## Fixed content` section as the source's content: it holds those section names, their order and repeated facts instead of charging them, and lists each as held. <!-- upstream: 4981 -->
* `ArticleLayout body="sections"`: an article of sections, cards and grids beside the on-this-page rail, without the `Prose` measure. <!-- upstream: 4975 -->
* `Card` takes `edge="compact"`: an 8 px edge at every width, so a card around one 56 px key is 72 px high. <!-- upstream: 5004 -->

### Fixed

* `basalt-ui add` installs a block into `src/blocks/` when the root has a `src/` directory, so the app's own typecheck includes it. <!-- upstream: 4952 -->
* A form's first press on Save is no longer lost: a field or form error line that appears or leaves when a field is left now waits for the pointer to be released, and a form-level schema no longer shows an error under a field that was not left yet. <!-- upstream: 4951 -->
* Shipped parts pass the shipped design reviewer: `QueryState` loads as a column of rows instead of a spinner; a `CardLink` that sits in a body row still gives its card the hover fill and a rounded focus ring; on a phone the header draws the parent as a back chevron and wraps the page title onto two lines, and a `ConnectionIndicator` alone at the page bar's end keeps its word; an empty or failed phone list table draws no stray rule. The reviewer rubric no longer charges a held table body, the phone nav's badges or a stat's one-line error. <!-- upstream: 4948 -->
* A StatGroup strip whose cells fail alike draws its one message, when it wraps at a phone width, below the captions instead of over them. <!-- upstream: 4955 -->
* The record header's subtitle wraps onto a second line instead of being cut with an ellipsis, so a facts line reads in full at 390. <!-- upstream: 4962 -->
* The `basalt-ui/page` barrel exports the `FactRow` and `FactsProps` types of `Facts`, so a page that builds its rows in a helper can type them; `docs/facts.md` shows the import. <!-- upstream: 4961 -->
* `Prose measure={false}` fills its container once `basalt-ui/prose.css` is imported: the sheet caps the line length only where the mark does not say `none`, so the measure prop now holds with the sheet on. <!-- upstream: 4972 -->
* Arrow keys inside a `Dialog`: `useHotkey` with the popup as `target` and `capture: true` now has a documented, tested path (Base UI's popup stops those keys before a default listener runs), and `DialogContent`, `AlertDialogContent` and `SheetContent` read as a `dialog` to jsx-a11y, so a key handler on them passes lint with no waiver. <!-- upstream: 4974 -->
* Tailwind no longer scans the placed `.stylelintrc.basalt.json` and `.oxlintrc.basalt.json`: their strings became dead utilities and theme variables in the built CSS. <!-- upstream: 4986 -->
* The sibling-app cutover in `basalt-app` (references/migrate.md) is now a list of exact commands that ends with one install at the repo root. `init` there also ignores the `shot` output at the root when the app sits below it, and a root install whose `design` record sits in a workspace package tells its skills and reviewer where the app is (run `basalt-ui sync`). <!-- upstream: 4985 -->
* A record header's subtitle breaks a word too long for its row at the row's edge instead of running under the tags beside it, so a supplier's city and country stay clear at 390 in German and Spanish. <!-- upstream: 4996 -->
* A focused `DataTable` row draws the kit's 2 px ring instead of the browser's, and a failed table in a short `DataPanel` keeps its Retry whole. <!-- upstream: 4948 -->
* The shipped guidance names the `cn()` import (`basalt-ui/core/cn`) and states one waiver rule for a basalt-ui defect. <!-- upstream: 4975 -->
* In a sibling install the skills name the app directory their paths and bin are relative to, and the AGENTS block says why no edit hook runs there and when to lint. <!-- upstream: 4975 -->
* `Toc` links a `Section` heading to the section's own anchor, not to a generated id. <!-- upstream: 4975 -->
* A phone's `PageBar` keeps its connection word when the indicator is alone in the bar row, also when a search box that shows only on a wide screen shares the row.
* basalt-ui add reports missing peers required by the basalt-ui subpaths a block imports. <!-- upstream: 4995 -->
* A tokens-only install's AGENTS block names only what it places: its profile places no rules or skills, so the block now takes the tokens template, not the full layer. <!-- upstream: 4997 -->
* A `DataPanel` keeps its height when its table is empty on a phone, and its loading bars no longer cut the last one. <!-- upstream: 4948 -->
* A touch device no longer draws the custom 9 px scrollbar: under pointer coarse the base sheet hides the scrollbar, shell main included, and a fine pointer keeps it. ScrollArea and VirtualList keep their own thin bar. <!-- upstream: 5003 -->
* On an iPhone, a tap on the phone section bar no longer rings the whole page. The focus `AppShell` hands to main draws its ring only when a key was used last; drop an app stylesheet that hid it. <!-- upstream: 5002 -->
## [3.8.0](https://github.com/jkrumm/basalt-ui/compare/v3.7.0...v3.8.0) (2026-12-05)

### Added

* `AppShell` takes `documentTitle`: a function that returns the whole document title (`() => 'Acme'` keeps the tab and browser history neutral) or `false` to write none, while the crumb, heading and route announcer keep naming the page. `PageBar` no longer writes `document.title` itself. <!-- upstream: 4916 -->
* `basalt-ui shot` takes `--cookie name=@env:NAME` (a cookie on the browser for the app origin, so a cookie session opens the gate on the document load) and `--expect-status 401` (a proxied call that answers a status the run wants no longer fails the page, so a lock screen can be shot). The `basalt-app` skill gains a gate reference: a sign-in redirect or an in-place lock, the pages-lane spec behind it and the locked and signed-in frames. <!-- upstream: 4913 -->
* A `defineNav` item takes `mobile: 'slot'` to be a phone bar slot: the marked items are then the bar (declared order, at most four, plus More) while the rail keeps its section headings. <!-- upstream: 4908 -->
* `OneTimeCode` takes `autoFocus` to focus its first box on mount; it is off by default. <!-- upstream: 4914 -->
* Two recipes for library home pages: `media-card` (cover or placeholder, title, meta, the whole card one link) and `media-rail` (a sideways rail that holds its height while loading, empty, failed and ready). <!-- upstream: 4926 -->
* A bar series takes `colorOf: (d) => pair`, a series color per datum for one series whose categories each have a hue; its default accessible summary names each category with a non-zero value. <!-- upstream: 4927 -->
* PageBar actions take an href and render an anchor, so a primary navigating action keeps link semantics; onClick still works. <!-- upstream: 4945 -->
* `EventList` items take `href` or `onClick` and open from anywhere on their row, `at` takes a day (`'2026-07-18'`) that draws no clock time, and `actor: { src }` draws an image without a name. <!-- upstream: 4944 -->

### Fixed

* A sibling install saves exact versions where the repo root's bunfig.toml or .npmrc does, and the `init` session note lists only the sibling's own skills and agents; the migration guide names the root lint step. <!-- upstream: 4912 -->
* The `CountBadge` text is on the 12 px step (`text-xs`, as `Badge` is), not 11 px micro, so a shipped count beside the 12, 13 and 15 px text is three text sizes and passes `basalt-ui shot detect`. <!-- upstream: 4925 -->
* A `Bars` stack of two or more series leaves room over its tallest stack, so its total is no longer dropped in a short chart. A `Card` with a `CardLink` shows a hover fill. <!-- upstream: 4932 -->
* StatCard fills a fixed-width flex parent instead of collapsing. <!-- upstream: 4935 -->
* basalt-ui lint no longer reads the board.html and metrics.json that basalt-ui shot writes, so bun run check stays green after a shot round. <!-- upstream: 4924 -->
* `QueryState` reads `empty` by the rule every frame uses: once the query settled, `empty.when(data)` decides, so a `when` that says the rows are not empty renders them, and an unconditional `empty` on array data renders rows. Object data with no `when` and settled `null` data do not hold the empty; a development warning names the frame for object data. <!-- upstream: 4939 -->
* A number filter spec with `options` and no `as` draws a pick of them instead of a number field that ignored them; `as: 'number'` or `'slider'` keeps that form. The docs name `defineControlKind` as the route for a one-off control beside other specs, since `filterSlot.custom` is alone in its slot. <!-- upstream: 4938 -->
* A freshly initialised app mounts `ToastHost` in its `_app` layout, so a `notify` toast shows with no hand edit. Before, the scaffold had no host and an error toast was queued and never shown. <!-- upstream: 4941 -->
* primitive-bypass no longer flags an h2 to h4 among the children of Prose, ArticleLayout or SiteArticle, since long-form text owns its headings; an h1 still reports and so does a heading outside Prose
* basalt() adds the prose sheet to a module that imports Prose, so a Prose page is styled in an app whose stylesheet is the stock index.css
* `QueryState` leads its error line with the error dot, as every frame does. <!-- upstream: 4932 -->
* `basalt-ui shot` crops the first six plain cards of a grid, not every one, and no longer fails a card that a wrapper holding the `data-phase` (`QueryState`) replaces in empty, loading or error: it is `absent`, and the state is shot as the full page. <!-- upstream: 4940 -->
## [3.7.0](https://github.com/jkrumm/basalt-ui/compare/v3.6.0...v3.7.0) (2026-12-04)

### Added

* `c.status` takes `dot: false`: a category written as plain words in the cell, the phone card and the filter list, with the same options, labels, multi filter and URL state. <!-- upstream: 4852 -->
* StatGroup takes states="cell", so every cell says a failure or empty cause the group would otherwise say once over the first line. <!-- upstream: 4891 -->
* Resizable re-exports `useDefaultLayout`, `usePanelRef` and the `PanelSize` and `PanelImperativeHandle` types from `basalt-ui/ui/resizable`, so an app saves pane sizes and folds a panel without importing `react-resizable-panels`. <!-- upstream: 4900 -->
* useDataTable takes errorTitle, the error line printed as written, for a label that keeps its capital (without it "Issues" reads "Could not load issues."). <!-- upstream: 4891 -->
* An untrusted `Markdown` takes `images={{ hosts }}` to load `https:` images from listed hosts, without a referrer; an `img` part in `components` receives a refused image's URL as `data-blocked-src`. Together with `components` and `remarkPlugins` this replaces an app's own `react-markdown` wrapper. <!-- upstream: 4901 -->
* ScrollArea takes `fit="wrap"`: horizontal content lays out at the box width, so text wraps and the region scrolls only past its narrowest layout. <!-- upstream: 4902 -->
* A `pushed` `liveQuery` takes `fallback` and `safety` as functions `(query) => number | false`, so one query can idle (no timer) while frames still invalidate it. <!-- upstream: 4906 -->

### Changed

* The unsaved-changes dot on a saved view tab is neutral ink, All rows never carries one, and unsavedDot={false} (useTableViews, TableToolbar, TableViews) hides it. <!-- upstream: 4891 -->
* Below the regular tier the view row says + View and + Filter in words instead of two bare plus buttons. <!-- upstream: 4891 -->

### Fixed

* A phone card (`phone: 'cards'`) no longer leaves a column that names `card: 'meta'` off without a word when the line under the title is full: the first one left out takes a second line. A table with such a column gets taller rows on a phone. <!-- upstream: 4852 -->
* Doctor recognizes upstream markers written with a factory Issue reference as well as a numeric ID. <!-- upstream: 4888 -->
* Board lanes share the board's width (12 to 18 rem each) from the regular tier, so four lanes fit at 1280x800 and 900x1200; where they do not fit, the clipped edge fades. <!-- upstream: 4891 -->
* A loading table's phone row draws its value bars on one line around the separator, like the loaded row. <!-- upstream: 4891 -->
* A table's identity column with width: 'content' now narrows to 24 ch before another column leaves the table. <!-- upstream: 4891 -->
* `createChannel` no longer drops a `greeting` that repeats an id: a reconnect greeted with its resume cursor goes live again, so `bindInvalidation` stops polling at `fallback`. <!-- upstream: 4906 -->
## [3.6.0](https://github.com/jkrumm/basalt-ui/compare/v3.5.0...v3.6.0) (2026-12-04)

### Added

* Meter parts accept an href, linking their legend entries and track segments to what they count. <!-- upstream: 4846 -->
* `basalt-ui lint --stats --rename <old>=<new>` moves a renamed file's held counts in `.basalt/baseline.json` to its new path, so a `git mv` no longer turns every held finding into a new one. The old path must be gone, the new one must hold no counts, and the moved counts are capped at what the new file has: a rename never raises the total. <!-- upstream: 4859 -->
* A read-only board: `c.status` takes `board: true`, and the `useDataTable` board layout draws its lanes with static cards that open and never move (a record with an address is a card that is its link). `Board` takes `move="static"` in place of `onMove`. <!-- upstream: 4853 -->
* RowList takes `active`, the key of the row open beside it, and fills the whole current row, inline actions included, whether `active` or the router marked it. <!-- upstream: 4864 -->

### Fixed

* The managed `.basalt/hook.mjs` now passes basalt-config's oxlint base: its post-edit hook sorts with `toSorted`, so `unicorn/no-array-sort` no longer fails a consumer that lints the whole tree with `--deny-warnings`. <!-- upstream: 4838 -->
* ChainView narrow list names only the open blockers a node waits on; a done blocker is left out of "Waits on" and "Also waits on". <!-- upstream: 4857 -->
* A KanbanCard title now wraps to a second line and clips after two, as its doc says, instead of cutting to one line on a narrow card, and a table's windowed board rows are tall enough for it with two meta lines and chips (134 px, was 112). A windowed Board of your own with a cardHeight measured for a one-line title may need up to 20 px more (12 px where the card has a menu on a fine pointer). <!-- upstream: 4851 -->
* RowList, BarList, EventList and MailList show their rows instead of an empty state when given a ready or absent phase. <!-- upstream: 4863 -->
* A chart's hover and keyboard readout chips blank only the axis tick they land on: a neighbouring tick the chip stands clear of is drawn. <!-- upstream: 4860 -->
* A click on a StatCard's chart now presses the card when the card is a button or a link, the chart keeping its hover reading. <!-- upstream: 4876 -->
## [3.5.0](https://github.com/jkrumm/basalt-ui/compare/v3.4.0...v3.5.0) (2026-12-04)

### Added

* `data-motion="reduced"` on any element zeroes the motion tokens for its subtree, allowing an app to honor a reduced-motion setting independently of the system setting. <!-- upstream: 4835 -->
* AppShell takes an optional `titleCount`, written ahead of the document title as `(3) Needs you · Factory`, so a page's live count needs no second writer and no document-wide observer. <!-- upstream: 4840 -->

### Fixed

* The `emoji-chrome` lint rule reports glyph labels through TypeScript casts, including `as const` tab lists; the rule remains a warning. <!-- upstream: 4818 -->
* `RowList` hairline rows use a smaller radius inside the card inset, avoiding a nested-radius finding in `basalt-ui shot detect`. <!-- upstream: 4847 -->
## [3.4.0](https://github.com/jkrumm/basalt-ui/compare/v3.3.0...v3.4.0) (2026-12-04)

### Breaking

* A waiver whose reason blames basalt-ui (`filed upstream`, `basalt-ui has no …`) must name the Issue that reports the gap as `upstream:<id>`, and a template waiver that suppresses nothing is a lint finding: fix the reason or delete the waiver, then run `basalt-ui migrate --from 3.3.0 --profile <profile>`. <!-- upstream: 4792 -->

### Added

* `basalt-ui doctor` check 15 names every `upstream:<id>` waiver an installed release has fixed (a failure from the release after the fixing one) and every waiver that suppresses nothing, and the release notes mark the Issues each change answers. <!-- upstream: 4792 -->
* `doctor` fails a root `AGENTS.md` that does not link the AGENTS.md and DESIGN.md of an app below it (link both), and a DESIGN.md Series table out of step with `basalt.tokens.ts` (one row per key), and warns on a doc that names another basalt-ui version as the current one. <!-- upstream: 4791 -->
* Three lint rules at warn: gradient-text (text filled with a gradient), emoji-chrome (an emoji as the words of a button, heading, nav item or tab) and inert-control (a placeholder href or an empty onClick or onSelect). basalt-ui lint prints their findings without failing and the edit hook ignores them; a later release may make them errors. Run basalt-ui sync to take them.
* `SiteDataTable` takes `rowHeader` and `wrap` on a column, and a cell that links its value or names a dated source (`SiteCell`). <!-- upstream: 4802 -->
* The edit hook names the basalt skills on a session's first UI edit and tells the model when the guard is off (no install, unreadable manifest, lint did not run), in Claude Code, Codex, OpenCode and Pi; doctor check 8 fails without the note. Run `basalt-ui sync`. <!-- upstream: 4790 -->
* A dot nav badge takes a `label` that says what it means (`{ dot: true, label: 'Connection lost' }`): the phone bar, the rail and `InnerNav` say it instead of the default words, and nothing visible changes. <!-- upstream: 4807 -->

### Changed

* A sibling install's reviewer subagent is placed at the repo root beside its skills as `basalt-v3-design-reviewer`, no longer in the app; run `basalt-ui sync`. <!-- upstream: 4791 -->
* The assistant, notes-list, record-page and mailbox blocks no longer ship stub handlers: an updated copy takes onAdd, onNew, onEmail and onEdit, and attachmentHref from the page that mounts it.
* The basalt-design and basalt-site skills and the reviewer rubric name generic AI tells (gradient text, glass, eyebrows, offset shadows, nested cards) as defects, cap shot-and-review rounds at three, and leave keyboard-initiated and high-frequency motion unanimated. Run `basalt-ui sync`. <!-- upstream: 4793 -->

### Fixed

* The phone section bar's labels sit on the home indicator's line. The row's 17 px of slack moves above the labels, so the inset is counted once: an iPhone in standalone mode no longer shows a second band under the labels. <!-- upstream: 4806 -->
* RemotePad key-sized arrows keep an equal gap around the select key at any container width. <!-- upstream: 4804 -->
* `basalt-ui lint` and the editor hook write the generated sources stylesheet when the stylesheet entry imports it, and keep a stylesheet the app wrote itself, so a fresh checkout and a built app report the same findings (`z-overlay` and the other named layers are no longer flagged as unknown classes before a build). <!-- upstream: 4810 -->
* A post-edit hook that cannot start tells the agent why as context, and the hook's own output reaches the agent. <!-- upstream: 4813 -->
* A collapsed-rail custom block (`blocks: [{ kind: 'custom', collapsed }]`) now shows its icon button in an app build: its collapsed-rail classes were assembled by interpolation, which Tailwind's scanner never sees, so `@max-[120px]:grid`, `:inline-grid` and `:justify-center` were missing from the app CSS. A custom `RailBlock` also takes `placement: 'bottom'` to sit at the rail foot, a nav of one unnamed section draws no empty breadcrumb part, a `mobile: false` page lights More while it is the open page, and a string `spec` with `options` draws a pick under `as: 'select'` or `'segmented'` instead of a text box. <!-- upstream: 4819 -->
## [3.3.0](https://github.com/jkrumm/basalt-ui/compare/v3.2.0...v3.3.0) (2026-12-04)

### Added

* RemotePad takes `size="key"`, the phone remote - arrows 64 px square, a round 80 px select, row keys 56 px high with an iconed key's word under its icon - built on the Button `pad` and `key` sizes. <!-- upstream: 4757 -->
## [3.2.0](https://github.com/jkrumm/basalt-ui/compare/v3.1.0...v3.2.0) (2026-12-04)

### Added

* `basalt({ themeScript: { file: true } })` emits the scheme script as `basalt-theme.<hash>.js` and loads it with a blocking `<script src>` in the head instead of inline, so a page under `script-src 'self'` runs it with no hash and no `'unsafe-inline'`; `themeScript.key` already sets the storage key it reads. <!-- upstream: 4690 -->
* A notification takes `details`, a short list of lines that the toast shows behind a Details disclosure (a failed command's step list); it never moves focus and an error stays until dismissed. <!-- upstream: 4707 -->
* `QueryState` takes an optional `label` that names the failed thing in its default error line: with `label="revenue"` it reads "Could not load revenue." <!-- upstream: 4715 -->
* Button takes the remote sizes `key` (icon over the word, 56 px, fills its cell) and `pad` (64 px, 80 px as the round OK) and the `round` shape, so a phone remote no longer ejects Button. <!-- upstream: 4708 -->
* `RowList` takes `inlineActions` (1 to 3): the first actions that carry an icon also draw as icon buttons at a row's end, so pin and remove are one tap away on a touch screen; the context menu keeps every action. <!-- upstream: 4698 -->

### Changed

* `basalt-config` moves from `dependencies` to an optional peer at `^1.1.1`: an app installs the one copy it pins beside `basalt-ui`, and `doctor` holds that copy to the range, so a `basalt-config` 1.1.x install no longer fails `doctor` with two copies. <!-- upstream: 4764 -->

### Fixed

* A footer fact's info or reason glyph opens its definition over a linked card's stretched link. <!-- upstream: 4691 -->
* The accent `Badge` passes axe `color-contrast` in the light scheme on the page and in a card: the brand ink is now solved against the `selected` wash it is painted on as well as the surfaces, so `--basalt-brand` is a little darker in light (default `#3d6fa1` to `#326698`) and a contrast test holds it. <!-- upstream: 4689 -->
* A Status word wider than its box now wraps onto the next line with its dot on the first line, instead of ending in an ellipsis. <!-- upstream: 4699 -->
* `ToastViewport` stacks toasts by transform on a zero-height anchor, so adding, replacing or closing a toast no longer records a layout shift. A `Toast`'s margin-top no longer has an effect: the stack spaces the toasts, and a margin-bottom still moves its toast. The stack order changed to Base UI's: the newest toast sits nearest the corner and older toasts sit above it (it was newest on top). <!-- upstream: 4709 -->
* The phone section bar draws More only when the rail behind it holds something the bar does not: rows past the slots, a starred record, a destination the phone leaves out (`mobile: false`), blocks, settings, account, workspace, search or a `mobile: 'more'` action. An app with three destinations and nothing else no longer gets a second copy of its nav behind More. <!-- upstream: 4706 -->
* Lines draws its marker and extreme dots whole at either end of a numeric or date x axis and keeps the first dot clear of a y label standing inside a narrow plot; tied Bars value labels are placed alike, so neither draws a leader line the other lacks. <!-- upstream: 4754 -->
* On a phone, toasts now sit above AppShell's section bar instead of covering its destinations. <!-- upstream: 4736 -->
* A section column's items draw on the phone as rows under their item in the More rail, so a column item in a section past the bar's slots is reachable again, from More. A `mobile: false` item inside a column keeps More again. <!-- upstream: 4760 -->
## [3.1.0](https://github.com/jkrumm/basalt-ui/compare/v3.0.0...v3.1.0) (2026-12-03)

### Added

* `pushed` queries take `safety: false`: while the stream is live they issue no timed request, so a stream that sends whole snapshots needs no polling loop. <!-- upstream: 4447 -->
* A monorepo app keeps its AGENTS block and DESIGN.md beside it: the manifest keys `agents` and `design` (`init --agents`, `init --design`) say where each lives, and `doctor` reads them there. The managed AGENTS block shrinks from 4.3 kB to under 1.5 kB: it names where the rules, skills and reviewer are and no longer repeats them, and the manifest key `report` replaces its one sentence on where a defect in basalt-ui goes. <!-- upstream: 4404 -->
* `basalt-ui tokens:css --pick <token,…>` emits only those tokens and the ones they reference, in every scheme block, so a standalone HTML document keeps its token block current with `--check` instead of a copy script. <!-- upstream: 4414 -->
* `.basalt/manifest.json` takes `partialLocales`: languages of `locales` still being translated, whose catalogues `basalt-ui doctor` requires but does not require to be complete. <!-- upstream: 4416 -->
* `basalt-ui lint --baseline` records an app's existing findings per file and rule in `.basalt/baseline.json`, so screens written before basalt are adopted one at a time without a waiver per element: lint reports only what goes above a count, and `lint --stats` lowers it. A `bespoke` directory's stylesheets may also paint surfaces with status, chart and brand tokens and size grid tracks by a length (run `basalt-ui sync`). <!-- upstream: 4417 -->
* `basalt-ui migrate` maps each shadcn copy under `components/ui/<name>.tsx` to its shipped import, with the prop, variant and size map, at any `--from`; `basalt-ui doctor` says to delete and import a `components/ui` copy of a shipped part instead of offering to adopt it. <!-- upstream: 4412 -->
* `RemotePad` (`basalt-ui/ui/remote-pad`): a remote control with a D-pad, rows of keys, one `onKey` handler and press-and-hold repeat. <!-- upstream: 4445 -->
* `basalt-ui/page` has `createRunQueue`, `RunButton`, `RunList` and `useRuns` for a command that takes seconds: waiting, running with its elapsed time, done, or failed with the failing step's text. <!-- upstream: 4444 -->
* `ControlHome home="command"` homes a control that sends a request instead of storing a value, such as a volume slider sent on release: `basalt/control-home` passes it without a waiver and it adds no "Filters" group name. <!-- upstream: 4446 -->
* `basalt({ app: { serviceWorker: 'shell' } })` emits and registers a worker with no dependency: the page and the built assets work offline, and `/api` is never touched. <!-- upstream: 4448 -->
* The manifest key `wordModules` names the `.ts` words modules of a `site` root in a multi-locale repo, where `basalt/label-literal` and `react/jsx-no-literals` stand down; run `basalt-ui sync` after adding it. <!-- upstream: 4457 -->
* `basalt-ui/bridge.css`, an opt-in sheet for an app with its own components: import it after `tailwind.css` to get back `sm:`, `lg:`, `2xl:`, the Tailwind radius, shadow and large text names and the shadcn color names. `basalt-ui migrate` now lists every class that no longer emits, with its count and whether the sheet restores it. <!-- upstream: 4411 -->
* `StatCard` takes `subLines` (1 to 3) so a server-written sentence under the figure wraps instead of losing its figures, and a footer fact (`Fact`, on every card footer) takes `value: null` with a `reason` and an `info` glyph. A quantity of a total is `value: 39.7` with `unit: 'of 64 GB'`: a unit counts for less width in the step-down rule, so the figure keeps its display size in a narrow card. <!-- upstream: 4560 -->
* `CardBand` takes `wrap`, so a title that is a sentence wraps instead of ending in an ellipsis, and `BarTitle` from `basalt-ui/page` is the `h1` of a screen that draws its own top bar outside `Page`. A `PageBar` title outside a shell now breaks a long unbroken token instead of overflowing the band. <!-- upstream: 4586 -->
* `BasaltProvider` takes `persist={false}` to stamp `data-theme` without storing the scheme under `basalt:scheme`, for an app that keeps its own preference. `setScheme(value, { persist: false })` does the same and skips the cookie mirror too. <!-- upstream: 4585 -->
* Sparkline takes `tone` (any status tone, default `neutral`) that paints its line, its area and the now dot. <!-- upstream: 4559 -->
* `Meter` takes `bare`: a scale drawn as the track alone (no readout, no zones, no ticks) for a table cell or a status strip, whose value above the minimum keeps a 4 px stub of fill; a `MeterPart` takes `quiet` to draw its tone at the quiet strength (two parts of one hue read apart) or, as `false`, at full strength. <!-- upstream: 4561 -->
* A frame takes `headingLevel` (2, 3 or 4; 3 by default) for the level of its title heading, and `info` takes an array that draws one paragraph per entry; a footer label is never cut, and facts that do not fit one row stack. <!-- upstream: 4592 -->
* `useLocalControl(initial, { key, kind, options })` returns a widget-scoped `ControlHandle` over component state, so `filterSlot([spec(handle, 'Window')])` fits a card's `controls` slot with no `externalField` wrapper and no `scope: 'widget'` added by hand. <!-- upstream: 4531 -->
* ChainView nodes can show linked record cards with an icon, metadata chips, a reason and age, planned and selected states, and a viewport fit request for revealed nodes. <!-- upstream: 4518 -->
* `Section` takes `headingLevel`, `info` and `divided`, `Facts` a `stacked` layout in up to four columns, `Skeleton` a `height` in px, `EmptyState` a `bare` section tier, and `ui/card` has a `CardLink` that makes a hand-built card one link. <!-- upstream: 4532 -->
* `basalt-ui/testing` has `quality.textOverflow`, which fails on a cut or overflowing label, and a pseudo-locale (`pseudoMessages` for compiled Lingui catalogues, `pseudoBasaltMessages` for the package's own labels); `docs/testing.md` wires named states and baselines on Playwright Test. <!-- upstream: 4498 -->
* A frame's `info` entry may be `{ text, href, label }`: the paragraph ends with a link (`Read more`) drawn through the provider's link, inside the glyph's panel. <!-- upstream: 4607 -->

### Changed

* `EmptyState` draws its `title` on the `section` tier too; it was accepted and dropped before. <!-- upstream: 4532 -->
* MiniBars draws a counted zero as a 2 px mark in a firmer ink, so it no longer reads as a dropped run, and a `ticks` item tells its state by height as well as hue (neutral shortest, the common tone next, exceptions taller, `bad` the full strip). <!-- upstream: 4617 -->

### Fixed

* init refuses to run in a package below the git root that no workspace lists and that does not declare "basalt": { "sibling": true }, and writes nothing; it used to install at the git root. The setup guide and init --help name the sibling declaration. <!-- upstream: 4438 -->
* The generated token sheet header no longer records the `--out` path as typed, so `tokens:css --check` agrees from any working directory. <!-- upstream: 4408 -->
* `init` writes no second `.oxfmtrc.json` beside `oxfmt.config.ts` or `.oxfmtrc.jsonc` (oxfmt rejects both) and prints the ignore lines instead, and adds no root `lint` or `format` script where a Makefile or a `check` script is the gate. <!-- upstream: 4410 -->
* `init` and `sync` name a file of yours that shadows a shipped rule, and doctor check 4 says to rename it, then run `sync --force`. <!-- upstream: 4409 -->
* init refuses a --root that holds a Vite config or index.html, and doctor names the directories it searched for one <!-- upstream: 4418 -->
* The generated `.oxlintrc.basalt.json` covers the declared roots only: the top level turns every basalt rule off and each root switches its profile on, so server, CLI and test code in a monorepo stays on the base. In an isolated workspace its `extends` goes through the link in the app that depends on the package, with no install hash in the path. <!-- upstream: 4405 -->
* A file's own `tv` or `cva` function is no longer read as the class libraries: the shipped oxlint presets load the `@shadcn/lint` rules through `basalt-ui/lint/shadcn`, so a local `tv(room, 'on')` no longer reports "on is no class or variant". Run `basalt-ui sync` to refresh the preset. <!-- upstream: 4449 -->
* `basalt-ui lint` exits 1 and says why when the `.oxlintrc.json` in use does not extend the preset, the preset is missing, or a jsPlugin (`basalt-ui`, `@shadcn/lint`) does not resolve from the install root, where it used to report no findings. <!-- upstream: 4405 -->
* basaltShiki type-checks as Astro's markdown.shikiConfig: its themes are Shiki theme names, so `shikiConfig: basaltShiki` needs no cast. <!-- upstream: 4470 -->
* doctor's budget ratchet names the fetch that gives a shallow CI checkout its base ref, and the setup guide's CI step shows it <!-- upstream: 4426 -->
* `init` finds `vite.config.cjs` and `vite.config.cts`, and `init` and `eject` pick the config Vite itself loads when an app has several (`vite.config.js` before `vite.config.ts`). <!-- upstream: 4471 -->
* `init` no longer writes a catalogue scaffold or router seeds into an app whose manifest `catalogs` points elsewhere (`--catalogs <pattern>` records it), and a Chinese tag in the simplified script (`zh`, `zh-CN`) takes the `zh-hans` words. <!-- upstream: 4407 -->
* One install can mix profiles: `init` keeps the highest profile in the manifest and floors each root at the one it was added with, `doctor` reads app wiring and peers per root, a second workspace package that takes only the tokens no longer stops `init`, a refused run writes nothing, `init` never lowers a major that is above a supported range (`doctor` names TypeScript 7 beside a site), and `init --help` prints init's own flags. <!-- upstream: 4413 -->
* A chart's first category label on the x axis no longer covers the y axis' lowest label, and a screen reader hears the tooltip as a sentence (`Dec 15, Rounds: 537`), values included. <!-- upstream: 4489 -->
* The `init` route seeds no longer put `basalt-ui/page` (about 80 kB gzip) into an app's first load: the pending screen imports nothing from the package, the entry loads the error and not-found screens through `lazyRouteComponent`, and the error screen ships the crash copy only (no 401 or 403 strings). The seeds are yours, so an existing app copies the new shapes from `agent/templates/`. <!-- upstream: 4415 -->
* `init` installs the peers into the workspace package that holds the declared root, not the workspace root, and where the repo saves exact versions (`bunfig.toml` `exact = true` or `.npmrc` `save-exact=true`) a ranged peer is written as the version it resolved. <!-- upstream: 4406 -->
* Dense category x labels keep whole names where a cut would make two of them read alike; the engine thins them instead. <!-- upstream: 4492 -->
* doctor check 3 names the workspace package each peer fix line runs in, the same one init installs into, instead of a bare command that lands in the workspace root. <!-- upstream: 4482 -->
* init finds the app of a pnpm workspace: the packages list of pnpm-workspace.yaml is read beside the workspaces field <!-- upstream: 4491 -->
* `cn()` keeps a text color beside `text-xl` and up, and merges `shadow-sm` as a shadow instead of a shadow color. <!-- upstream: 4411 -->
* Vite and Astro retain Tailwind styles for sibling primitives used by components such as CopyButton and PasswordInput. <!-- upstream: 4500 -->
* basalt/motion-off-scale passes a data id such as 'duration-bands'; a duration or delay is a finding only with a number, an arbitrary or interpolated value or initial behind it <!-- upstream: 4497 -->
* init in a workspace names the root devDependencies (basalt-ui and the lint tools) the root lint config needs, so doctor's hook and budget checks pass after the add <!-- upstream: 4540 -->
* ChainView outlines nodes waiting on an open blocker in the warn tone. <!-- upstream: 4543 -->
* A "./"-prefixed workspace glob (`./apps/*`) in pnpm-workspace.yaml or package.json workspaces now finds its packages; init no longer places peers at the root. <!-- upstream: 4521 -->
* MiniBars draws a counted zero as a baseline tick and shrinks its gaps so a dense strip stays inside its box. <!-- upstream: 4558 -->
* ArrowLeft from rest on a chart with a `focus` enters at the oldest point, as the same chart without one does (the engine's keyboard); it entered at the newest. <!-- upstream: 4531 -->
* A frame's title (`ChartCard`, `StatCard`, `DataPanel` and the hand-built card head) is an `h3` heading, so a screen reader lists it and `getByRole('heading')` finds it; it was a paragraph. <!-- upstream: 4531 -->
* An open `CollapsibleContent` or `AccordionContent` no longer clips a focus ring, a shadow or a tooltip that reaches past its edge; it clips only while closed or moving. <!-- upstream: 4532 -->
* The command palette's list popup is no longer an unnamed second dialog, so axe reports no aria-dialog-name violation. <!-- upstream: 4625 -->
* An inline Autocomplete popup is no longer an unnamed dialog and carries role presentation, so axe reports no aria-dialog-name violation. <!-- upstream: 4659 -->
* Segmented now passes its data-* attributes, such as data-testid, to its root element. <!-- upstream: 4634 -->
* The command palette focuses its search field on every opening, also when it is reopened while the dialog is still fading out. <!-- upstream: 4658 -->
## [3.0.0](https://github.com/jkrumm/basalt-ui/compare/v2.29.0...v3.0.0) (2026-12-02) — Rebuilt from scratch for rich, data-dense apps

basalt-ui 3 is a new framework under the old name. Install it and your app starts with a shell, tables, charts and forms that already look finished, in light and dark — and your coding agent is held to the same bar.

### What you build with it

* **Consoles and dashboards:** one nav declaration drives the rail, the phone bar and the command palette, and every page ships its loading, empty and error state.
* **Tables:** sorting, filtering, saved views and bulk actions, typed from your data.
* **Charts:** lines, bars, heatmaps and sparklines that share one hover with their table.
* **Records, trees and flows:** a record docks beside its table, and right-click opens the same menu everywhere.
* **Forms and chat:** a wizard that keeps its draft, and parts for streamed model output.
* **Sites:** the same look on Astro, where a static page ships 0.5 kB of script.
* **Five languages:** English, German, Spanish, French and Simplified Chinese, built in.

### Built for coding agents

* `init` installs rules, skills, a design reviewer and an editor hook for Claude Code, Codex, OpenCode and Pi.
* Lint flags a hand-picked color, an off-scale spacing value or a raw table while the agent writes it.
* `add` drops in a whole page, and `shot` screenshots every route for the reviewer to score.

### Start

```bash
bun add basalt-ui
./node_modules/.bin/basalt-ui init --profile app
```

* Pick a profile, from tokens-only CSS to the whole app frame: `tokens`, `site`, `bridge`, `parts` or `app`.
* Floors: React 19.3, Tailwind 4.3, Vite 8, TypeScript 5.9 and Node 22.18.

### Coming from 2.x

* 2.x stays on npm, and a pin keeps working.
* `basalt-ui migrate --from <your version> --profile <profile>` lists the work, [MIGRATING.md](https://github.com/jkrumm/basalt-ui/blob/v3.0.0/packages/basalt-ui/MIGRATING.md) has every renamed or removed name, and the `basalt-app` skill walks your agent through it.

### Still moving

* 3.x keeps changing with the apps built on it: a rename or removal ships with a migration row, and `migrate --from` lists it.

2815 commits to packages/basalt-ui: [full comparison](https://github.com/jkrumm/basalt-ui/compare/v2.29.0...v3.0.0)

# [2.29.0](https://github.com/jkrumm/basalt-ui/compare/v2.28.0...v2.29.0) (2026-10-24)


### Bug Fixes

* a control for earlier events, and a timeline that opens on a row boundary ([1878030](https://github.com/jkrumm/basalt-ui/commit/1878030d7ef321b9fa0c478eede7614b1884dfbb))
* a section title names its nested QueryState error ([958a4a4](https://github.com/jkrumm/basalt-ui/commit/958a4a4f3fefec215da8a2341c336ceef64adedf))
* align BarList delta with the value and name the failed table ([e3ee2c5](https://github.com/jkrumm/basalt-ui/commit/e3ee2c53fe423fd1416b36bfa73af4284bdc2b76))
* chart card header anatomy and focus tooltip placement ([650552c](https://github.com/jkrumm/basalt-ui/commit/650552cd315c99fd8e8952ed78a0cd3f107f52fd))
* derive legacy contrast thresholds, keep first content hash per route ([62c405b](https://github.com/jkrumm/basalt-ui/commit/62c405b34aaea52fc4918fde6109e9bdff2f0724))
* derive the S2 verdict, share the S7 range and the table cap ([6c07912](https://github.com/jkrumm/basalt-ui/commit/6c07912c148d7ce9c9085d7cdc4ca57ff27c6478))
* doctor --from keeps bullets whole, rejects a future version, takes --from= ([8a544ba](https://github.com/jkrumm/basalt-ui/commit/8a544ba2428548892e66fd275f5e8a80ad56f3c5))
* draw a legacy chart hero without an empty value and cover it ([0597758](https://github.com/jkrumm/basalt-ui/commit/0597758057cb3790496460248a2f6769297c653e))
* drop the next step from the default chart empty copy ([2c44ac0](https://github.com/jkrumm/basalt-ui/commit/2c44ac0cc6a07e87d9e2f42362efe1a49ba49291))
* explain the fold header, close the table focus ring ([d607efd](https://github.com/jkrumm/basalt-ui/commit/d607efd7113115df0e12a9c97537208daf9b2728))
* fade a Board column that clips its cards ([8f86b08](https://github.com/jkrumm/basalt-ui/commit/8f86b0827e75c517cc5ff1647d308e4d98ff9f4d))
* fields select their value in the accent, not the UA colour ([3b340f8](https://github.com/jkrumm/basalt-ui/commit/3b340f84a568374232b37dfa821f9fa8f2e593f2))
* flow EventList chips after the note instead of clamping it ([5ecb153](https://github.com/jkrumm/basalt-ui/commit/5ecb1534a73018d785d716c2ff671ca18e7c144a))
* forward data attributes on every composite, name a table's host ([d61814b](https://github.com/jkrumm/basalt-ui/commit/d61814b4baeb4f345f9c9e58e9fce14b7c755e2c))
* give the sparkline key a rem of air from its window caption ([2774c3f](https://github.com/jkrumm/basalt-ui/commit/2774c3fa79a9bacd1ce7c11c91b6d316163a2d4f))
* harden w52 states after review ([d820b0f](https://github.com/jkrumm/basalt-ui/commit/d820b0f35dee5c1569e092cedb8f09061667f2b6))
* ignore agent worktrees in lint wiring, diff root templates in sync ([a947d31](https://github.com/jkrumm/basalt-ui/commit/a947d31d8f5a49e2c27fefbc950de218923d4689))
* init decides install and build from artifacts, pins the plugin ([5795ffa](https://github.com/jkrumm/basalt-ui/commit/5795ffa071f19c0d1954b5790be2a51fcd5a20dc))
* init reuses an existing router import and finishes after a kill ([727d652](https://github.com/jkrumm/basalt-ui/commit/727d6524fb84a41a2c05cf9477b3e849729bb7b1))
* init tolerates a repo without package.json ([d3c7c69](https://github.com/jkrumm/basalt-ui/commit/d3c7c695fe16d35d71462b551acb4fdcb95a4322))
* init wires the router plugin, installs and builds the route tree ([0cd01cc](https://github.com/jkrumm/basalt-ui/commit/0cd01cc4c83b37b2de27dde9dc7c3915ee2954b0))
* keep a chart tooltip inside the plot, clear of the axis tick labels ([1081112](https://github.com/jkrumm/basalt-ui/commit/10811126eb7c2fec814a3221837080863f899a2c))
* keep EventList chips on the note's last line and measure the rest in layout ([c8473bb](https://github.com/jkrumm/basalt-ui/commit/c8473bb577508b959bc38efb53cc4ffb62a475c4))
* keep EventList feed rows to two lines and cue a clipped feed ([bc7155e](https://github.com/jkrumm/basalt-ui/commit/bc7155e3f58ade2bcaf013333b5376dc921fd090))
* keep the end-tick unit, score the no-fit caption, fix autofill depth ([6360b05](https://github.com/jkrumm/basalt-ui/commit/6360b05348ecab7b9a746f3751209382c5c85f68))
* keep the first-point cursor dot clear of the chart tooltip ([46d7a1e](https://github.com/jkrumm/basalt-ui/commit/46d7a1e8012fe96f12fda6198498fdf097be78bd))
* layout tests tab to the chart and keep fold cases off the metric edge ([27280f4](https://github.com/jkrumm/basalt-ui/commit/27280f40ac86b4cab13fce3b7cc034915ea5825e))
* let the focus readout tab past every control before the chart ([486bf29](https://github.com/jkrumm/basalt-ui/commit/486bf297b1af9c787ecad16a8681ab6b5eb126c3))
* let the stat delta-column test follow the start-aligned track ([98fdcdc](https://github.com/jkrumm/basalt-ui/commit/98fdcdc8e5421467bb7e75ddf34edbe98700c44c))
* llms.txt expands the option types a signature names ([0f01846](https://github.com/jkrumm/basalt-ui/commit/0f01846481630481796bc6142f0fe044d3abab96))
* make shot and detect say what they measured ([3800d55](https://github.com/jkrumm/basalt-ui/commit/3800d55707a48685f8f9618a4b5e7163ba6d5e31))
* mask a clipped Board column instead of fading to the page colour ([c613bcf](https://github.com/jkrumm/basalt-ui/commit/c613bcf9c3c3839048e9a3fb19d4a8bffcd9cd99))
* meter fills its host, sparkline window at rest, strip labels ([f00294a](https://github.com/jkrumm/basalt-ui/commit/f00294a3282bbb801984cb6cc4684da25007b549))
* mute other anchors' tooltips in a hover crop ([850db0d](https://github.com/jkrumm/basalt-ui/commit/850db0d75c5ea7077207779af3ec1bd2328881d6))
* name the nearest spacing token in raw-spacing and card-inset messages ([31d34f1](https://github.com/jkrumm/basalt-ui/commit/31d34f1a1bba27653374084d970237f3103a29eb))
* name the thing in error titles, reason the chart empty, inset strip cells ([995b9ad](https://github.com/jkrumm/basalt-ui/commit/995b9ad88ff65bfb09a96d5043fb53687bc343f9))
* name the timeline cue above and below, inside the box ([68d7d9e](https://github.com/jkrumm/basalt-ui/commit/68d7d9ee1ae9f7146fdbf330eaf769511c230144))
* no window caption in a row or right-placed sparkline slot ([7c6db84](https://github.com/jkrumm/basalt-ui/commit/7c6db8406f6b018c7314b610d89497ee2d44377f))
* one place for EventList chips, sized list skeletons, fixed delta track ([b60804a](https://github.com/jkrumm/basalt-ui/commit/b60804add5b5f45cb1fe5c663bf3fa0b31b7f760))
* one short month form, the strip caption inset, table width ([7f07e02](https://github.com/jkrumm/basalt-ui/commit/7f07e0266539e45bd32f378fe159c33f77bfb9a0))
* pin the last two date expectations to Sep instead of this runtime's Intl ([a62ec17](https://github.com/jkrumm/basalt-ui/commit/a62ec17395be49fe238949f3056fcb52472d8f2c))
* pin the Sep date expectations in chart tests ([e10f6d5](https://github.com/jkrumm/basalt-ui/commit/e10f6d584cd772cc9431c1b9adc07e749bb2e83e))
* playground copy and layout from the Wave 49 audit ([b1bec72](https://github.com/jkrumm/basalt-ui/commit/b1bec724285e5408c7dc37bdff9403f7f2bc02af))
* playground copy and layout from the Wave 50 audit ([e0a5970](https://github.com/jkrumm/basalt-ui/commit/e0a59706d939875f7fe09ab27cfdab86822ff612))
* playground copy and layout from the wave 51 audit ([15206db](https://github.com/jkrumm/basalt-ui/commit/15206db29c19240f38b1c81abd9c4c4023418412))
* poll for the prepend anchor in the virtual-oldest layout test ([524b3b4](https://github.com/jkrumm/basalt-ui/commit/524b3b41fbdba5061b7f54c637ac27218fbcec64))
* reference label clear of its line, whole focus ring, on-step ticks ([a33f96b](https://github.com/jkrumm/basalt-ui/commit/a33f96b92d15c2afb3a45f9283aad1a7c946ebf3))
* report root templates read-only in sync, drop --root ([ecc481e](https://github.com/jkrumm/basalt-ui/commit/ecc481e4c028d99bce676aed5953c232389616f6))
* restore the forecast caption fallback and the caption gap step ([90d5a33](https://github.com/jkrumm/basalt-ui/commit/90d5a33094b5450e0801b81042e4e50de00d526d))
* section loading shape, one empty state, retry as a control ([017b980](https://github.com/jkrumm/basalt-ui/commit/017b980daaf621147f58dbffabd1a17580c5d4c2))
* self-naming hosts keep their own error title ([66aff08](https://github.com/jkrumm/basalt-ui/commit/66aff083f1e4d3b62e499a85938eaba512f74b8c))
* separate Meter parts with a gap and mark the forecast end ([9757357](https://github.com/jkrumm/basalt-ui/commit/97573574ba481ec515746668e381d0feb842fa8c))
* settle the row-boundary trim before paint and test it ([f4e6b27](https://github.com/jkrumm/basalt-ui/commit/f4e6b275c18d45b32bb182912b529f3b2e9b7264))
* shape the chips-only layout probe like a real chips-only row ([a46d560](https://github.com/jkrumm/basalt-ui/commit/a46d5605f7780920abdb0f64f70bd847514a35db))
* share one couldNotLoad builder across charts and dashboard ([a4b795f](https://github.com/jkrumm/basalt-ui/commit/a4b795fc55e2435fbe2d0489adfd34978db3d0fb))
* share one glyph x in the BarList delta column and tone only a plain delta ([f4993d5](https://github.com/jkrumm/basalt-ui/commit/f4993d5c91431519ec65db77c8b978805c4366c9))
* share stat-card slot objects, reserve the sparkline window line ([e485f06](https://github.com/jkrumm/basalt-ui/commit/e485f0632998fcf89287163a0c47b81d3c0c4f25))
* share the skeleton row rule, pin chip size, ignore empty chips ([46e8205](https://github.com/jkrumm/basalt-ui/commit/46e8205547bb0c5a371bdba042008455cbe7cee4))
* shot claims the tooltip inside the hovered trigger ([67841e2](https://github.com/jkrumm/basalt-ui/commit/67841e216371950d4cac1eeb7fa598ab0e17697b))
* shot detect flags each state surface without its own states ([023aacd](https://github.com/jkrumm/basalt-ui/commit/023aacdea32fdd5d826a69a440f8d624253af8a7))
* shot hover crops clear the previous anchor's tooltip ([7e839ee](https://github.com/jkrumm/basalt-ui/commit/7e839ee9ddc6ac21d030513d18c1edfd7f71eb13))
* slider ink in CSS, native-digit unit check, caption comparator ([ad0b5a9](https://github.com/jkrumm/basalt-ui/commit/ad0b5a9accc5e355dc82695f537a2afca30a1b9d))
* start-align the BarList delta, space the sparkline caption and PR label ([093253b](https://github.com/jkrumm/basalt-ui/commit/093253b6a7cc18f2df94ceff31ac346046e61d5e))
* tighten Meter part separators and dev warning ([f154958](https://github.com/jkrumm/basalt-ui/commit/f154958da5edd8a921765e9667e23b7eab54652f))
* timeline cue, fold label, table slack, feed rhythm ([f6cbb40](https://github.com/jkrumm/basalt-ui/commit/f6cbb400a38cd67b17c4787f43138a5e6d418174))
* tone a chart fact's delta only, and let ChartCard fill its grid cell ([4bae635](https://github.com/jkrumm/basalt-ui/commit/4bae635a3e83ef5ea812299c85907dd5e8b2a654))
* type the NODE_ENV restore in the Meter parts test ([5c5a2f3](https://github.com/jkrumm/basalt-ui/commit/5c5a2f3c889e4fb0434ca84583da2ddda28db0a1))
* wrap only the host bodies that can nest a QueryState ([8f6b15b](https://github.com/jkrumm/basalt-ui/commit/8f6b15b44b68f517b827b5a5e11616f5a0bbd6eb))


### Features

* doctor --from prints the consumer-visible changes since a version ([cac5b7d](https://github.com/jkrumm/basalt-ui/commit/cac5b7de8cc036505f8e32ad7e69cfb521df9e52))
* expand slot and composite types in llms.txt ([431baf9](https://github.com/jkrumm/basalt-ui/commit/431baf96873daee513b395286dc57505f9963fc8))


### Reverts

* Revert "ci: temporary layout diagnostics for the Linux fold and focus failures" ([59f0346](https://github.com/jkrumm/basalt-ui/commit/59f0346718ae5575ccc79571d98cc902a0614b95))
* Revert "ci: temporary roomy-chart focus diagnostics" ([10f25d4](https://github.com/jkrumm/basalt-ui/commit/10f25d4b0f464d13283c338d80419edf8c217107))

# [2.28.0](https://github.com/jkrumm/basalt-ui/compare/v2.27.2...v2.28.0) (2026-10-23)

### Bug Fixes

- a danger row action is red only on hover or focus ([e904f08](https://github.com/jkrumm/basalt-ui/commit/e904f0866cdf0c2051350ec08e611226c7cb300a))
- a pinned text cell keeps one line ([e1ded8e](https://github.com/jkrumm/basalt-ui/commit/e1ded8e164a1be8eedf53cf3287d494bac5e2c42))
- a Sparkline band covers the whole plot in the neutral wash ([b3e94ea](https://github.com/jkrumm/basalt-ui/commit/b3e94ea6ed4305ad4563dc0b8bd45d335e1b2374))
- a thin reference glyph and end labels that straddle their lines ([448e690](https://github.com/jkrumm/basalt-ui/commit/448e6904cca40a604edfdd15bff41771fd031b45))
- add rest-absent records after every URL state ran ([56e738d](https://github.com/jkrumm/basalt-ui/commit/56e738d02313b308ac745bbe2b9de60275dda046))
- add the body Weight meter scenario to the playground ([038e98d](https://github.com/jkrumm/basalt-ui/commit/038e98d2c9d1af93d0204c53c6168daa2111e96f))
- address review on the EmptyState alignment ([8426e0b](https://github.com/jkrumm/basalt-ui/commit/8426e0ba6604ca7f59fc8e73b5de0d373d8c8f21))
- an empty table's title takes the table title's tier ([8cef1cb](https://github.com/jkrumm/basalt-ui/commit/8cef1cb50d8c2cc6b0b87cb4371faacd2902e04c))
- an under-cell strip footer takes the caption step ([3b9beeb](https://github.com/jkrumm/basalt-ui/commit/3b9beeb62486889706be116ec190e52edaa13ac5))
- band ghost, sm empty title, visible primary hover step ([200fd0d](https://github.com/jkrumm/basalt-ui/commit/200fd0d44418148a00e277f54cb7b7fd55d2a980))
- chart empty tile, line ghost by kind and StatCard states ([7d30229](https://github.com/jkrumm/basalt-ui/commit/7d30229efc4ec5e33f793817fd425c9a34ba006e))
- clear the last label touches and show the whole Sparkline band ([bc7aed1](https://github.com/jkrumm/basalt-ui/commit/bc7aed19c83775f3ba4f753a64ca8da5d2f7a81b))
- declare the S2 summary's omitted empty at rest ([e0b0590](https://github.com/jkrumm/basalt-ui/commit/e0b0590f2657ebe258564a68ca478b91ed807364))
- derive the lift log from the month-to-date predicate ([ed0fc7b](https://github.com/jkrumm/basalt-ui/commit/ed0fc7b65b9b3857872af4694b12da7e01064dcd))
- divide FormGroup section rows like SettingsSection rows ([184a0b6](https://github.com/jkrumm/basalt-ui/commit/184a0b6f3ae9fab071d9e1c689224591021e6e08))
- draw the attribution glyph on ::after ([e9359dc](https://github.com/jkrumm/basalt-ui/commit/e9359dc51a93166a44a2cde7a76f15b6c72a5f09))
- draw the folded table's chevron column in the loading skeleton ([2ab102e](https://github.com/jkrumm/basalt-ui/commit/2ab102e48f2804d94185f10a460bff64152e3ba1))
- draw the S5 aside skeleton with five rows ([55c2a26](https://github.com/jkrumm/basalt-ui/commit/55c2a26686b325f8db4622395fa8314315f1fe9b))
- drop the compact board column's repeated title and count ([e36e90c](https://github.com/jkrumm/basalt-ui/commit/e36e90c5ffa03f2f7482a4eb2d236a916e8be5e5))
- drop the retired state-title-size seam from chart and stat empties ([1d197a5](https://github.com/jkrumm/basalt-ui/commit/1d197a551056997373a7a2d77632c65f11db4c76))
- end label sides follow each line's direction, a layout guard ([ce13e37](https://github.com/jkrumm/basalt-ui/commit/ce13e37e5f92d3a51cec928d38ef81f0d39253fd))
- equal-height toolbar controls, one home per facet, split range pill ([f2f8ae8](https://github.com/jkrumm/basalt-ui/commit/f2f8ae840a932d44178cf701cf59aafda36086ae))
- error titles take sm in a card, one board column switcher ([fdd9237](https://github.com/jkrumm/basalt-ui/commit/fdd9237d8b529ab9d6b6c7df64badede994e3f01))
- fix the Wave 42 r2 playground items on S1, S2 and /data ([eb2f9a2](https://github.com/jkrumm/basalt-ui/commit/eb2f9a2cef3368bfa6ea750de68acd9281246df3))
- full-row cells wrap, one pager owner, the date is read in the time ([9869d75](https://github.com/jkrumm/basalt-ui/commit/9869d754ae466aa757679c754fd2c2cde23415ce))
- gate the danger row action hover on hover-capable pointers ([e338175](https://github.com/jkrumm/basalt-ui/commit/e33817594824ea490cf481de1b78e550a2a7b379))
- grow a full-page shot only by the page scrollport's hidden height ([a932caf](https://github.com/jkrumm/basalt-ui/commit/a932caf6864df1ff3cd3e9a7dfa2611858df38c6))
- harden the map attribution and overlay radius rules ([f188938](https://github.com/jkrumm/basalt-ui/commit/f188938131c502ce467c571e0f598c5beb50a0c0))
- hide the sparkline reference label under its readout ([6b57de7](https://github.com/jkrumm/basalt-ui/commit/6b57de78bf362d57eb2cd79845abfe1b0f121e7a))
- judge MultiSelectFilter by set equality, share one width hook ([67183ef](https://github.com/jkrumm/basalt-ui/commit/67183efed4acf6bb1a9f23d51accb2a133efc8eb))
- keep a ChartCard subtitle readable at compact ([8d1725e](https://github.com/jkrumm/basalt-ui/commit/8d1725ed85381eac3620ee1311137bcf333a1616))
- keep a start-side Meter caption whole and on one line ([641eca0](https://github.com/jkrumm/basalt-ui/commit/641eca089f43008fc28ca4c0c7391ed91d76b2f9))
- keep end labels and the goal caption clear of each other ([f8657a3](https://github.com/jkrumm/basalt-ui/commit/f8657a32240b311af0c06b477d754380d9a2b41d))
- keep one tab stop in the rendered board column and harden record hrefs ([ed07c53](https://github.com/jkrumm/basalt-ui/commit/ed07c5356ee6c33b7ee8fb0e540cf07f8dd0da48))
- keep Pagination registered for the border gate ([a6973d1](https://github.com/jkrumm/basalt-ui/commit/a6973d178290cd38b85cb38eb1e5ff98df5f8b30))
- keep S1 latency delta while loading, read the S2 gap in two parts ([60c05f3](https://github.com/jkrumm/basalt-ui/commit/60c05f3ca4aef0180d419e46364d373d0b513f08))
- keep the EventList chip beside a long note at 390 ([6d596db](https://github.com/jkrumm/basalt-ui/commit/6d596dbd950375d67be8009871a32f2a02b9fab0))
- keep the footer for a filtered table, bound the range ([08d4832](https://github.com/jkrumm/basalt-ui/commit/08d48322f0ceaddc9215917e8dd6a9c37db0e858))
- keep the S1 breakdown rows while a card loads ([0c74154](https://github.com/jkrumm/basalt-ui/commit/0c741545c159e1454ec70475d2ea4eb6b821035c))
- keep the stacked label-to-control gap and measure the row rule ([25a9f45](https://github.com/jkrumm/basalt-ui/commit/25a9f453e918dc14e89ee835e9447728285c5059))
- keep the strip height under an explicit ghost ([dfdba6b](https://github.com/jkrumm/basalt-ui/commit/dfdba6b0093eb1b6254ce0b9b50c47f021739ead))
- key the entry form by state and shape each skeleton row ([bef786d](https://github.com/jkrumm/basalt-ui/commit/bef786d50cfc60f0b25528567ee436819d379eed))
- kindless columns fit beside an entity column ([0cef903](https://github.com/jkrumm/basalt-ui/commit/0cef903b924bbb28932fbce427b636919a718a0f))
- make the entry error state a validation failure ([de2446b](https://github.com/jkrumm/basalt-ui/commit/de2446bb15ef30fade26b32dfae8b64f24a4238f))
- name the S6 account actions and drop the dead skeleton child ([91b722c](https://github.com/jkrumm/basalt-ui/commit/91b722cf95a32097bb2b01f982c6496e5817886c))
- one row rule for FormRow and SettingsRow, tighter descriptions ([815943a](https://github.com/jkrumm/basalt-ui/commit/815943a4427d881c14d56d9337aec4df9f914e9d))
- order-proof section rhythm, always-mounted form error region ([5428873](https://github.com/jkrumm/basalt-ui/commit/54288734c5491810d5fe9a76fca7b45a0169b5bb))
- pin only unpinned columns, plan the checkbox width, ghost the fold toggle ([ca0cf63](https://github.com/jkrumm/basalt-ui/commit/ca0cf63b0a6a711d232e3eab4404d9541d4c36f8))
- pin the Meter reading row structure and assert the fit ([570102e](https://github.com/jkrumm/basalt-ui/commit/570102ef481f494cae23f498d8b4dd9b50243cbf))
- pin the S6 entry actions by container, not by size class ([a51a3dd](https://github.com/jkrumm/basalt-ui/commit/a51a3ddba7c4d82365e46be2d52877e9d4c7cc4a))
- pin the strip footer slots to the sm step in a unit test ([e7ada06](https://github.com/jkrumm/basalt-ui/commit/e7ada06f82ec429dc189a73ae5c1aaac15e2eb27))
- put the settings states in their surfaces, one form system ([3988cf9](https://github.com/jkrumm/basalt-ui/commit/3988cf98b5a3aba2204741d48d6ebed3451e6b40))
- record rest absent for an anchor first seen in a URL state ([37d340f](https://github.com/jkrumm/basalt-ui/commit/37d340f57e3e88a3f215ed0de882795aca0944aa))
- reset the pin, key header-only on rendered rows, calm the scheme watch ([7d03ae9](https://github.com/jkrumm/basalt-ui/commit/7d03ae9d977df700af77897ba0d429b16a65d727))
- route folded kind cells, keep fractions, dot every status chip ([96d799f](https://github.com/jkrumm/basalt-ui/commit/96d799fc36860aa5c36228c1f2d26c9fa5574553))
- satisfy the theme guard in the S8 scenario ([231b41b](https://github.com/jkrumm/basalt-ui/commit/231b41b8c95ba97a1b7e3e302678e163e2ba27bf))
- scan PasswordInput and Textarea in the ctl tier gate ([572e4b4](https://github.com/jkrumm/basalt-ui/commit/572e4b41e991fca61c684486111d36fead05b515))
- scope the ChartCard subtitle rule to its own header ([e4ea807](https://github.com/jkrumm/basalt-ui/commit/e4ea8074456592854646bd8ad7724a2e31b4b655))
- scope the readout caption hide and widen its guards ([b00fe32](https://github.com/jkrumm/basalt-ui/commit/b00fe32cbcf3ae42da8e1f5a00b5debe255d2e24))
- set the three gzip ceilings to what CI measures ([e1af87b](https://github.com/jkrumm/basalt-ui/commit/e1af87b18b2c7821db53c78a3b73423eea5d9ab5))
- show the empty-state ring on both schemes and left-align table errors ([ff36cff](https://github.com/jkrumm/basalt-ui/commit/ff36cff543f67d5e4d66e8e9e2cff1d1cf40aac2))
- size section empty titles to sm, keep the loading board switcher ([e321094](https://github.com/jkrumm/basalt-ui/commit/e321094b3ba62157c4b69d322f084471d11dbb5d))
- split the chart empty tile's live region from its action ([41f2745](https://github.com/jkrumm/basalt-ui/commit/41f27459826a83b4d0c1bf106e2914f83e122412))
- start the ring-contrast probe from the page background ([6765081](https://github.com/jkrumm/basalt-ui/commit/676508188a24602ba33df2c116a84a6165cedb9a))
- table slack beside the figures, one pager type size ([8e0c2fc](https://github.com/jkrumm/basalt-ui/commit/8e0c2fc6d6cf64c1f91be5b869d1df5c93aec3c7))
- take the row-hover fill from the table's own module ([b3d4827](https://github.com/jkrumm/basalt-ui/commit/b3d4827d95566fd5e64461dd623ac28143bdc3d5))
- test end labels against argo's weight fixture and hoist ranges ([dc5373b](https://github.com/jkrumm/basalt-ui/commit/dc5373b4d378e45b76127113edb5d27479f12c54))
- the fold toggle cell adds no block padding to the row ([9abb21a](https://github.com/jkrumm/basalt-ui/commit/9abb21a9ed88f1cd862298523f5f13fbf624ad60))
- the pager's ink label wins over Mantine's inline on-colour ([0237d35](https://github.com/jkrumm/basalt-ui/commit/0237d358b3dfe5d6a2cac1efa3aeef8ca208716d))
- treat empty form errors as clean, tier the form fields ([d558b80](https://github.com/jkrumm/basalt-ui/commit/d558b80610fb3c4dc1f936de4bc85704919d2700))
- write the Weight cell value literally ([0aa16c3](https://github.com/jkrumm/basalt-ui/commit/0aa16c3d57bf03eb2ec9b2baf1506f5dcee25e47))

### Features

- a Sparkline band and a reference label clear of the line ([60b08f2](https://github.com/jkrumm/basalt-ui/commit/60b08f230a953f7fad89c208d71a4281be440c25))
- add a day-grouped event list with feed and timeline densities ([404d050](https://github.com/jkrumm/basalt-ui/commit/404d0501e559f1c82378e466cfe7ee583f006faa))
- add a status board with roving-focus columns and a compact switcher ([ca9f206](https://github.com/jkrumm/basalt-ui/commit/ca9f206a7797326756c68070b87d9dd7f28fd9e1))
- add record page, decision card and list-row recipes to basalt-design ([55132be](https://github.com/jkrumm/basalt-ui/commit/55132bee8efc89e6739f3f59af6ff6cdbc4348ea))
- add the S6 settings and entry scenario ([43e8f4f](https://github.com/jkrumm/basalt-ui/commit/43e8f4fe178f42a0ffadfde0ccc674503f0094e5))
- add the S8 sky map scenario with a flush map card ([c4036e2](https://github.com/jkrumm/basalt-ui/commit/c4036e26f06a85c13acad9e8d1aa2be2dff49dcb))
- align empty, loading and error states on the EmptyState anatomy ([12602f5](https://github.com/jkrumm/basalt-ui/commit/12602f5fa78852685f0e3aea13b9ebeea7eb40bd))
- bind the board's compact column to a store field ([614aa36](https://github.com/jkrumm/basalt-ui/commit/614aa36ab99130d93777c6b258e42b9b1f2a4897))
- guard the excellent status fill out of text positions ([92228ce](https://github.com/jkrumm/basalt-ui/commit/92228cece838097509b2dd7edc9bf391e5b6d5a3))
- hold form fields at 32 and centre the label on its field ([7ddb4ac](https://github.com/jkrumm/basalt-ui/commit/7ddb4ac65492ae3943b5a2c40f581db24bc49fdf))
- map catalogue form, flush-card overlay radius, main content height ([890caac](https://github.com/jkrumm/basalt-ui/commit/890caac183eff5ecbf006295741769a42b93e2ca))
- one-row table toolbar and filter chips with a bright value ([565ae1e](https://github.com/jkrumm/basalt-ui/commit/565ae1ee059470b80b43e2920fc6df64a2adce6d))
- register status-fill-as-text and state it in the tokens rule ([2920b42](https://github.com/jkrumm/basalt-ui/commit/2920b42c2c700f8a0176cbb9f30261d286d8eaff))
- table cell kinds and a header on the body fill ([a0accb8](https://github.com/jkrumm/basalt-ui/commit/a0accb840ac5e30799fc7d2fbc6769f61f2092f3))
- table rows hold one line, hover, and read the same pinned ([05f95df](https://github.com/jkrumm/basalt-ui/commit/05f95df2635de08ec9214d549e2d1dd4c09ec4cf))
- tables pin the first column and scroll at compact ([df0c10d](https://github.com/jkrumm/basalt-ui/commit/df0c10dbe50aa8766319f47b4bcae15c3a8f5b81))
- tables size columns to content and keep honest state chrome ([f912884](https://github.com/jkrumm/basalt-ui/commit/f912884e320df6c331297ac432fb9d7cffad92ee))
- tune form rows and sections to the S6 settings pass ([dff30c4](https://github.com/jkrumm/basalt-ui/commit/dff30c4dffa10815d619b67b8186243fc073af95))
## [2.27.2](https://github.com/jkrumm/basalt-ui/compare/v2.27.1...v2.27.2) (2026-10-19)

### Bug Fixes

- clear the whole header block when the bubble slides ([11269b5](https://github.com/jkrumm/basalt-ui/commit/11269b5f896e89455d315726d6e11184ec1fc6fc))
- keep the info bubble off StatCard and strip-cell headlines ([73f0670](https://github.com/jkrumm/basalt-ui/commit/73f0670fa69580a8b9341cf2ae54b29232329037))
- measure the marked header block and exact headline text ([04546f2](https://github.com/jkrumm/basalt-ui/commit/04546f27caa7a7befe1d6801837f3ae0721fb66d))
- one home for the chart ring, tidy the w41 chip test ([b9938a7](https://github.com/jkrumm/basalt-ui/commit/b9938a713f793ae575bda448a3c6797ec96d37ec))
- open the info bubble below the card's header block ([a5d57cd](https://github.com/jkrumm/basalt-ui/commit/a5d57cd4c4416aa8e95512238560acaf9e659fd9))
- slotted bars chip clears the plot's focus ring and swatch ([d456c08](https://github.com/jkrumm/basalt-ui/commit/d456c0856f7bb7d270f4263795f42f2fc768ae83))
## [2.27.1](https://github.com/jkrumm/basalt-ui/compare/v2.27.0...v2.27.1) (2026-10-19)

### Bug Fixes

- a hosted row sparkline readout stays one line inside its own row at 390 ([1fd8231](https://github.com/jkrumm/basalt-ui/commit/1fd8231e89a5dbc4944214677ddf261e8fa9cfa8))
- meter label rows stand a stack step apart ([2df16eb](https://github.com/jkrumm/basalt-ui/commit/2df16eb55ae1c52406f947755784e1c1e95e2eed))
- slotted bars chip clears the focus ring ([3a31e5f](https://github.com/jkrumm/basalt-ui/commit/3a31e5fd48f57a485c200ae6bea7d3aa7059f997))
- tooltips stay off the card headline facts ([73cec28](https://github.com/jkrumm/basalt-ui/commit/73cec283570a76b96fdd92aac185bb393825fb0e))

# [2.27.0](https://github.com/jkrumm/basalt-ui/compare/v2.26.0...v2.27.0) (2026-10-19)

### Bug Fixes

- card facts gate by state, line and counted pending ghosts ([dcf6a5b](https://github.com/jkrumm/basalt-ui/commit/dcf6a5bcf77a9b10d530205ecbccd9755b726f93))
- ghost the S2 and S4 charts; cover the goal card ([955f1ab](https://github.com/jkrumm/basalt-ui/commit/955f1ab821d4935f6ab0765c1cf3b08b9d61941f))
- keep chart tooltips and slotted readouts inside their card ([0346925](https://github.com/jkrumm/basalt-ui/commit/0346925c0989dfbb386d1bc9c34ddab2876417f2))
- list and Meter cards take loading and empty state ([0296c2d](https://github.com/jkrumm/basalt-ui/commit/0296c2d4086acf33c4cef6c1db37604e60cc3e9e))
- load the meter and composition cards in their own shape ([112c07c](https://github.com/jkrumm/basalt-ui/commit/112c07ca99f700878350c999696a09d5c14a276f))
- meter captions drop at 390 instead of taking a second row ([10c1e48](https://github.com/jkrumm/basalt-ui/commit/10c1e48370e2fc471e59d6b90baa7122f319f2f5))
- pin the facts misuse, inline ghost union, before/now note ([2ea2af8](https://github.com/jkrumm/basalt-ui/commit/2ea2af8d42b7645e19d5dc4e365ca9d8606a2d0d))
- shot re-measures a crop and fails loud when it is empty ([74b6508](https://github.com/jkrumm/basalt-ui/commit/74b6508ad06731ccab8317481559edf71ecb677a))
- state each r3 figure and remedy once in S2–S4 ([f5f05d6](https://github.com/jkrumm/basalt-ui/commit/f5f05d6b78641c07585a3cda29d28f8a5f44cd19))
- strip visuals level on the drawn mark ([99f3ffc](https://github.com/jkrumm/basalt-ui/commit/99f3ffcfd65b585f483d187d865cb83cf9075b8d))
- the components table card ends at its error body ([3b40b3b](https://github.com/jkrumm/basalt-ui/commit/3b40b3b4e465cfaa81799e7ef1135b35a99dcef0))

### Features

- compact legends never leave a key told apart by hue alone ([c314b43](https://github.com/jkrumm/basalt-ui/commit/c314b43584c7aa5526f258829ccd44da5d024ef7))
- meter labels never lost at 390, a gap between zone names ([afad8fb](https://github.com/jkrumm/basalt-ui/commit/afad8fbb794d4446586079b59cf6ea5134032b5c))
- one strip cell anatomy, visuals on a shared line ([8037453](https://github.com/jkrumm/basalt-ui/commit/803745335e527bdb1d37f4fab97fa55c58b8755c))

# [2.26.0](https://github.com/jkrumm/basalt-ui/compare/v2.25.0...v2.26.0) (2026-10-19)

### Bug Fixes

- a rows-only strip cell loads its Meter, one-column groups keep their clamp ([02dcecf](https://github.com/jkrumm/basalt-ui/commit/02dcecf9c66a9a3ea7b62f23c8cd35af28027ad9))
- cap a Section summary Text only when it carries a size ([e5b4261](https://github.com/jkrumm/basalt-ui/commit/e5b42610ab05440c0d91019103382d2fe77fd430))
- cap legend entries, fold only for a freed line ([d212cc0](https://github.com/jkrumm/basalt-ui/commit/d212cc0d7441826f7dfba39ce58af73b14e9c31d))
- chart loading in the loaded shape, facts kept while pending ([529f6d1](https://github.com/jkrumm/basalt-ui/commit/529f6d1b1edd900b0e4af79e94158e7df8ab9f72))
- compact legends keep every series named ([6777c9f](https://github.com/jkrumm/basalt-ui/commit/6777c9fe671827834fdc5417d1b1bd799894af4c))
- count legend lines by centre, undo a fold that frees none ([93ed0f1](https://github.com/jkrumm/basalt-ui/commit/93ed0f17eec27136537adc2bb6c4ea9e73e90175))
- day footer states the cap share, facts stay in every state ([7d37d1e](https://github.com/jkrumm/basalt-ui/commit/7d37d1e649728450d448af0dccbcf4d00195b644))
- end list and Meter card states at their content ([1b7d279](https://github.com/jkrumm/basalt-ui/commit/1b7d2799e388f4c96d811e1c4e9fc10da2e56686))
- footer entries declare absent states, the Caution zone fits ([24e6197](https://github.com/jkrumm/basalt-ui/commit/24e6197aabae90161a05cfdf73030c874f7d441e))
- forecast caption falls back to the boundary before it drops ([33e7ec0](https://github.com/jkrumm/basalt-ui/commit/33e7ec0b4bdd9ff8d062668967b5c8c536b58c52))
- hold Section summary and ChartCard actions text at 11 ([35953f8](https://github.com/jkrumm/basalt-ui/commit/35953f87b01fcf4149e82acfd2c696d2708a4cfe))
- hosted readouts keep their separator and their line ([01ab899](https://github.com/jkrumm/basalt-ui/commit/01ab89942c832facf542ac6115abc3ab29d22b7a))
- layer the tooltip tint over the opaque surface ([981b506](https://github.com/jkrumm/basalt-ui/commit/981b50636ca048041b79df262cde25adceee350d))
- match the load card's conditional fill in its source test ([6cf6fed](https://github.com/jkrumm/basalt-ui/commit/6cf6fed5e6e9e03e76c1903e525a240d64a6e252))
- one probe outage wording, guard the table card against a width cap ([8d15b3d](https://github.com/jkrumm/basalt-ui/commit/8d15b3d0935f34fbba93e67e1aa52d9bba9a304b))
- one wording per gap and real causes in S2–S4 states ([eee772c](https://github.com/jkrumm/basalt-ui/commit/eee772c11344b087ddba4d9c6d46f70d52d2d313))
- pin the actions cap against a control and the Mantine contract ([f05ac74](https://github.com/jkrumm/basalt-ui/commit/f05ac7464fc704d0fdd0b83cab45ec91f2869f7a))
- size list skeletons to the loaded rows, end empty load card ([1a3e30d](https://github.com/jkrumm/basalt-ui/commit/1a3e30d433d4306c54fbd5759df978eceab68461))
- strip and Meter loading in the loaded shape ([45afdd8](https://github.com/jkrumm/basalt-ui/commit/45afdd879627e59ccbd4e743d8206cd003f3c40a))
- strip cells paint visual, footer and delta while loading ([0a88ef6](https://github.com/jkrumm/basalt-ui/commit/0a88ef61656d6a13f702faed977507d362b585a6))
- the borrow pass runs again in the one register ([9d7f079](https://github.com/jkrumm/basalt-ui/commit/9d7f079aa11821d4be71192381f98d58024be0ae))
- type the short-fallback layout cases ([ab5259e](https://github.com/jkrumm/basalt-ui/commit/ab5259ea56fe14132f5a8580d5a7c870dd6eee32))

### Features

- promote card-inset to error ([f95068d](https://github.com/jkrumm/basalt-ui/commit/f95068de197a0c35a813e028752cdfcc2d432bb7))

# [2.25.0](https://github.com/jkrumm/basalt-ui/compare/v2.24.0...v2.25.0) (2026-10-18)

### Bug Fixes

- a slotted bars chart keeps y2 and sits like a sparkline ([3685696](https://github.com/jkrumm/basalt-ui/commit/368569645f531416b22acc0b26cabb593af3262c))
- join the distribution facts with the house separator ([23da2d0](https://github.com/jkrumm/basalt-ui/commit/23da2d0c7b0a242cb697d2b18635794c8792bec1))
- keep the anchor radius text, flag nested items explicitly ([ae40487](https://github.com/jkrumm/basalt-ui/commit/ae40487cd3cb994e2dc87d07cfdf604495f27a54))
- list and Meter card states end at their content ([20e03c1](https://github.com/jkrumm/basalt-ui/commit/20e03c1d9002b855a62e21a582bce5821e1c189f))
- match the capitalised median fact in the distribution test ([153914f](https://github.com/jkrumm/basalt-ui/commit/153914fd4145a34721d50812a493a77c2e0ca356))
- set the distribution fact apart from its headline value ([acfca2f](https://github.com/jkrumm/basalt-ui/commit/acfca2ff916f74848fb1ddb5900710b2a3e11c5c))
- shorten the distribution fact so it holds one line at 390 ([e55c828](https://github.com/jkrumm/basalt-ui/commit/e55c82848a0f26df674b151268ec3486ec206a99))
- state a figure in every S2 sentence and shorten the components table ([7258623](https://github.com/jkrumm/basalt-ui/commit/7258623f3ec50bf5b4360656e065c0f7a63d53f7))
- the slot parity test guards the strip reserve, comments say slotted chart ([3c3633c](https://github.com/jkrumm/basalt-ui/commit/3c3633ccf32b46d428ad4760797bb8c2e1857d3c))

### Features

- a nested off-scale radius is always P1 ([70f0175](https://github.com/jkrumm/basalt-ui/commit/70f017556fd3c9dbf713a6f58ed84418c987cc2b))
- an axis-less bars mode for a visual slot ([08496bf](https://github.com/jkrumm/basalt-ui/commit/08496bfd55bf9f24c2d55ad4edc2071ff78c0fd3))
- shot detect flags an off-scale nested radius ([5c15283](https://github.com/jkrumm/basalt-ui/commit/5c15283d61b2721e015f9aa644d31a6730b4c198))

# [2.24.0](https://github.com/jkrumm/basalt-ui/compare/v2.23.0...v2.24.0) (2026-10-18)

### Bug Fixes

- a bleed sparkline reserves its readout line ([0fa1154](https://github.com/jkrumm/basalt-ui/commit/0fa11545974ed75e02bd864ec7e582e24c179153))
- a compact legend folds to one row, an explicit false stays ([3f7614a](https://github.com/jkrumm/basalt-ui/commit/3f7614a8fee7cf5a41e72dcc172fe55981da6325))
- a Section summary line joins the chart text step ([e73ea84](https://github.com/jkrumm/basalt-ui/commit/e73ea84504b80eb340942244a855fd534cb688e7))
- announce a null Meter, name the dropped strip hook ([98a6a8c](https://github.com/jkrumm/basalt-ui/commit/98a6a8c6f0820e4e90566d2351ab9254cb629935))
- cap the hosted readout chip to its box ([36edd7d](https://github.com/jkrumm/basalt-ui/commit/36edd7d7bcdbb41a137f8bf81d6f7260bcdd85d2))
- empty strip cells and Meters state the gap once ([1054fb2](https://github.com/jkrumm/basalt-ui/commit/1054fb22cf0d8a355f31091ec4078345beecca14))
- footer Meter captions never wrap, card qualifiers agree ([a35374d](https://github.com/jkrumm/basalt-ui/commit/a35374dcfdf4a5996a6df06261496f1b2ba56128))
- hoist nested-radius test helpers ([57463d3](https://github.com/jkrumm/basalt-ui/commit/57463d38333aa26512defb95d42cbede9a0ea029))
- hover the Filled sizes, drop the error glyph ([2c7f098](https://github.com/jkrumm/basalt-ui/commit/2c7f0987026a68fc601cf12547df31a4b883f863))
- keep the info bubble on screen and off its glyph ([3d2eab4](https://github.com/jkrumm/basalt-ui/commit/3d2eab4ab86018b032787b90e82acc57596c8ccc))
- keep the state guidance to public props ([a680a42](https://github.com/jkrumm/basalt-ui/commit/a680a4299462818e063af68a70c6672504100e01))
- name the +N chip, put the zones first in the legend DOM ([b8cd318](https://github.com/jkrumm/basalt-ui/commit/b8cd31891f0edc8f5dbf628ddcc962f50849072c))
- name the public state props and label the skeleton ([412d9c0](https://github.com/jkrumm/basalt-ui/commit/412d9c08a0fe0c3dbfcad3d4f6fd7e364c490af8))
- nested indicator radii on the radius scale ([0d7225f](https://github.com/jkrumm/basalt-ui/commit/0d7225f4df9bd4d55e7aae81138a0a03196aeb12))
- shot counts a pseudo fill only when it covers its host ([1620645](https://github.com/jkrumm/basalt-ui/commit/1620645fd9d2255aea8c2812e3b0da8a8511bcf2))
- shot measures skeleton bars as content ([42ca986](https://github.com/jkrumm/basalt-ui/commit/42ca986bc071d8a4059de63d41e7adc54fbb524f))
- sparkline readout lift is opt-in by host ([1672af5](https://github.com/jkrumm/basalt-ui/commit/1672af5e7bba568ffcac38c2c0c87d91992eabc4))
- state the Section summary size, pin the exact size set ([0a367b5](https://github.com/jkrumm/basalt-ui/commit/0a367b51b6acaa0d8bbba71018ca9598cf47729f))
- trim the nested-radius expression under the gzip budgets ([be36e52](https://github.com/jkrumm/basalt-ui/commit/be36e52c362ccda465a96e6b92dae83f7b5fd4af))
- update the legend order expectations, state the order change ([930b0fe](https://github.com/jkrumm/basalt-ui/commit/930b0fe5a5aea8545718fb00981c4971ae77987d))

### Features

- a legend survives 390 and a readout keeps its date ([06ae4d8](https://github.com/jkrumm/basalt-ui/commit/06ae4d8c9ef6bfe72a07d73a6f47c25b268f38a4))
- a qualifier wraps beside or under its caption, never truncates ([d7ee522](https://github.com/jkrumm/basalt-ui/commit/d7ee522d7bac00b51a07f4bb7aef0d6409624971))
- apply review on the state copy guidance ([bc466e0](https://github.com/jkrumm/basalt-ui/commit/bc466e0e9a61c450e6d58ba0a418ae3c7774a5e7))
- chart readouts off the line, units kept at 390 ([28066b0](https://github.com/jkrumm/basalt-ui/commit/28066b0884b0b019afad053d1250b4028e59db9e))
- one title size per section, bubbles stay in their card ([fe457d2](https://github.com/jkrumm/basalt-ui/commit/fe457d2d9d418a54542ca774af4b90d3e6e5cd7f))
- promote raw-spacing and inline-spacing to error ([7e21ed1](https://github.com/jkrumm/basalt-ui/commit/7e21ed1f76a5c50dc127ba78606cba94c8e32c02))
- state copy that says why and what to do next ([a292ac7](https://github.com/jkrumm/basalt-ui/commit/a292ac77fbecbc5b27a5140d44abce558bb57e40))
- state each S2–S4 playground figure once ([d9e1604](https://github.com/jkrumm/basalt-ui/commit/d9e1604ec1a12d8a6d3038555b13a5b56b969c2f))
- strip footers that follow their cell, a steady delta column ([3d26c7a](https://github.com/jkrumm/basalt-ui/commit/3d26c7a00e12f39e3e41ef73d774320a7225b8b1))
- the Meter reading at its fill end, captions that never wrap ([0255c45](https://github.com/jkrumm/basalt-ui/commit/0255c459a790b716cd8f46f726827f2ef67cfa0d))
- zoned end figures above the track, undroppable captions stay put ([99bd204](https://github.com/jkrumm/basalt-ui/commit/99bd20401c1920a487bcc093c847220622d7d606))

# [2.23.0](https://github.com/jkrumm/basalt-ui/compare/v2.22.0...v2.23.0) (2026-10-18)

### Bug Fixes

- compact strip cells, stat caption at 390, footer under a cell ([986fda0](https://github.com/jkrumm/basalt-ui/commit/986fda0460450dcf6070823a2dd65d4e096b7b0c))
- heading numerals use the sans digits, no slashed zero ([6121256](https://github.com/jkrumm/basalt-ui/commit/612125609f433ee363cd6b8852e37c8bd3cc86b7))
- indicator radius follows the track; em dash in the ring reading ([f83dba1](https://github.com/jkrumm/basalt-ui/commit/f83dba1555b80b823eaff142ae1ba7fd6002f4df))
- muted Meter zones share one flat fill ([b1e878a](https://github.com/jkrumm/basalt-ui/commit/b1e878ab6633be9ef4fc1efd224cb155003bed60))
- pin head digits against font-stretch, document the axis ([fc6f2f1](https://github.com/jkrumm/basalt-ui/commit/fc6f2f189d034f706c2cf3d8ebb0f618b98283f8))
- regenerate llms.txt ([551bc96](https://github.com/jkrumm/basalt-ui/commit/551bc9674e84bd90bfb9b43c008cc862f1ebc2cc))
- shot detect names the anchors that lack data-shot-states ([1dc358e](https://github.com/jkrumm/basalt-ui/commit/1dc358e1dc0097882e082b9746ca21f086dea9f2))
- shot's desktop context reports a fine pointer that hovers ([0523fda](https://github.com/jkrumm/basalt-ui/commit/0523fdab1650d0dea8fde7d4b45095d2d75f7855))
- strip error body reads Could not load; custom-radius indicator probe ([78498d1](https://github.com/jkrumm/basalt-ui/commit/78498d19522074b70b7450974c3cd12c2b3f33ed))

### Features

- aligned list status columns and sentence-case status ([4709a55](https://github.com/jkrumm/basalt-ui/commit/4709a55bd4914282307c8bf4daa11f13c895c0c7))
- chart readouts name their point and bars hover as bars ([d3ccf1a](https://github.com/jkrumm/basalt-ui/commit/d3ccf1a10caae62b35d325825c3764579efce76a))
- daily tooltip headers keep weekday and year; labels clear lines ([8986c19](https://github.com/jkrumm/basalt-ui/commit/8986c1941e5e6b5fa43d54075f9a68fee0b80022))
- keep a meter's end figures and captions at their marks ([66af971](https://github.com/jkrumm/basalt-ui/commit/66af971185d63a03c4945beed6bca1e78e9fb9f0))
- one error title word, no point marker on a bar sparkline hover ([c758ecd](https://github.com/jkrumm/basalt-ui/commit/c758ecdbd2f97c07bfe9411cef6ae2aec463fa5c))
- pin the ErrorState default title and the line sparkline marker ([f1ea769](https://github.com/jkrumm/basalt-ui/commit/f1ea769b4fe7264d2fc13b597aeb8b9bc96899ab))
- promote series-palette to error ([fe021b8](https://github.com/jkrumm/basalt-ui/commit/fe021b8a97e4c9855ccd96d683daa4354ad31712))
- strip cells declare shot absence; no bare No data defaults ([bf8df89](https://github.com/jkrumm/basalt-ui/commit/bf8df898f3bc10c87faa1abaec6f025b20a7fcdd))

# [2.22.0](https://github.com/jkrumm/basalt-ui/compare/v2.21.0...v2.22.0) (2026-10-18)

### Bug Fixes

- address review round 1 on PageSummary and Section ([13f92e8](https://github.com/jkrumm/basalt-ui/commit/13f92e8fda655720f1a25718c42a3346853593ec))
- apply the Meter gap step only between a tick and a label ([4503cfe](https://github.com/jkrumm/basalt-ui/commit/4503cfeec62d8a738ada9c7b1a3476eba9c0ecd8))
- cap the BarList label column and frame every state ([43f7dc6](https://github.com/jkrumm/basalt-ui/commit/43f7dc66bfd9826a7ed9d9084f045c725c5114ef))
- chart chrome review round 1 ([3b3b869](https://github.com/jkrumm/basalt-ui/commit/3b3b869fa121185d654f41c43bbb28b04fc061e1))
- frame restores the chrome when it throws after hiding it ([c825c35](https://github.com/jkrumm/basalt-ui/commit/c825c3596c55e57eed17719e2fec9d6502575267))
- hidden rest anchors fail, chrome hiding spares only open popups ([b497af1](https://github.com/jkrumm/basalt-ui/commit/b497af1331e90516b9a093fe15382879afdf9511))
- let a Meter end tick yield to a zone name and re-measure captions ([8c40451](https://github.com/jkrumm/basalt-ui/commit/8c4045130eef1bf78f423f1e6e5692493fcf0d52))
- pin tooltip header tests to the runtime's own Intl output ([6b44e7e](https://github.com/jkrumm/basalt-ui/commit/6b44e7ec17582f9e56145027a53b5854d4bb955a))
- reset the zero feature at the root instead of per head-face selector ([e0ef952](https://github.com/jkrumm/basalt-ui/commit/e0ef952080d0996008e4fa90a796b1ef688887a9))
- restore MIGRATING's tail and follow the head-face rule list ([f3fe9c0](https://github.com/jkrumm/basalt-ui/commit/f3fe9c0e35fe0fbb9a810fed3f0b888acbb69c4a))
- reviewer note limits absent to pointer states and declared absence ([c923661](https://github.com/jkrumm/basalt-ui/commit/c923661fa743985008b9c060e2bba5bc96332117))
- scope the badge dot, solve row-surface contrast, narrow the zero reset ([6a1843a](https://github.com/jkrumm/basalt-ui/commit/6a1843a2fa089640c4290c67a443f63996808009))

### Features

- a strip cell's tone colours the Meter in its visual ([fa1ff95](https://github.com/jkrumm/basalt-ui/commit/fa1ff95645dae2633aa3d6e88d1c66981fa12ecf))
- add Meter reading switch, muted zones, stops and ring ticks ([a1cd367](https://github.com/jkrumm/basalt-ui/commit/a1cd367e3d51383dc5052b65c1d7f40b7b94ffa2))
- chart facts, sparklines and strips gain tone, glyph and focus ([9b41136](https://github.com/jkrumm/basalt-ui/commit/9b41136c9d5e4ea72943647be56888bc351d5dec))
- chart tooltips, ticks and reference labels read cleanly ([d7c6b49](https://github.com/jkrumm/basalt-ui/commit/d7c6b4904900aef679daab3dc9b89f28fd4f876e))
- export PageSummary, untitled Section and page-bar fixes ([1cf8719](https://github.com/jkrumm/basalt-ui/commit/1cf8719fa180d4e1254e6a1a41c99ec89e1f53ef))
- glyph defaults, panel ink and one readout layer on chart cards ([3b49967](https://github.com/jkrumm/basalt-ui/commit/3b499677a47282dc154a694f10851e2810afea81))
- keep a BarList name beside its value in a wide card ([d25833b](https://github.com/jkrumm/basalt-ui/commit/d25833b9838fabfaa1ca6569ea15dfcbd4db9d2c))
- neutral tab pill, row surfaces and data-text numerals ([67e2994](https://github.com/jkrumm/basalt-ui/commit/67e299437801399618c921e9747c2cd874e09085))
- pin strip footer kinds and the qualifier guarantee ([97462b2](https://github.com/jkrumm/basalt-ui/commit/97462b2c2b147efe93728e1f98336119a2a832d6))
- shot captures tall anchors and init wires a stock Vite app ([e2d8d23](https://github.com/jkrumm/basalt-ui/commit/e2d8d2382a453f7a69b8a53c1b915ba09cb0f733))
- strip cells stay compact; stat cards keep their states tidy ([f7d78e3](https://github.com/jkrumm/basalt-ui/commit/f7d78e3f9c6ea877ad39e47c431d2956cd76dcdd))

# [2.21.0](https://github.com/jkrumm/basalt-ui/compare/v2.20.0...v2.21.0) (2026-10-18)

### Bug Fixes

- clip the Meter label row so a hidden name cannot overflow ([48c1174](https://github.com/jkrumm/basalt-ui/commit/48c117452412d4e5f870e5d964512ab65ff062e7))
- correct basalt-design import paths and resolve only public entries ([4901a14](https://github.com/jkrumm/basalt-ui/commit/4901a148cb5ecaa15704fcd7f9856278d6ac225d))
- cover strip states and footer, align the first cell, drop the opt-out ([eaa6dbe](https://github.com/jkrumm/basalt-ui/commit/eaa6dbe2f17af0a3d876d5935125dc0c1e330b89))
- derive the tracked skill files from the shipped skills tree ([ea4b3db](https://github.com/jkrumm/basalt-ui/commit/ea4b3dbdaaa813e19e52bbb12c0e3ed85ecd3cf8))
- draw strip dividers as borders in forced colors ([5842e63](https://github.com/jkrumm/basalt-ui/commit/5842e6347226037659ff2ca299cb786926d1ffc4))
- harden shot detect history, I/O errors and severity exit ([f85a10e](https://github.com/jkrumm/basalt-ui/commit/f85a10e35165907e13ec41c2b9220bf82c882b83))
- keep series-palette off the guard hook path and test its routing ([c2d10aa](https://github.com/jkrumm/basalt-ui/commit/c2d10aa1ed130f8693c1f3f28bdbb13846d73310))
- keep the blocked reason and one-line titles on the S3 stuck list ([fd5da9f](https://github.com/jkrumm/basalt-ui/commit/fd5da9ffd30253631dafc8d3fd9efac69e59b75f))
- keep the holding Meter zone name and pin label sets per width ([5fef7ff](https://github.com/jkrumm/basalt-ui/commit/5fef7ffd68230e42cf1087e01512189217b4b0d8))
- level the first strip cell with padding, keep the divider rule ([9a5049f](https://github.com/jkrumm/basalt-ui/commit/9a5049f847351c49807f46bbacffcfc188d3dc77))
- name the button section var like Mantine's own ([cd9f821](https://github.com/jkrumm/basalt-ui/commit/cd9f821736126d1e9f794bc38d691f31b3c407dd))
- put button section insets on the spacing scale ([a67e246](https://github.com/jkrumm/basalt-ui/commit/a67e2461263c7949350020feaa939bdcd57c940a))
- review round 1 on strip state, Retry paint and the hosted marker ([8b42a9e](https://github.com/jkrumm/basalt-ui/commit/8b42a9e3d02a70a09b9f2866f03d205238a5a42c))
- scope the muted Meter default to plain value bars ([e49b713](https://github.com/jkrumm/basalt-ui/commit/e49b7139c3e934d1165a64ae1613e0cf3466adf0))
- skip disabled controls in the shot contrast measure ([ab28344](https://github.com/jkrumm/basalt-ui/commit/ab2834459280a2357d27d3731667b5dc773412ba))
- split the buttons specimen into one anchor per size row ([c8a15d0](https://github.com/jkrumm/basalt-ui/commit/c8a15d0082d3144d9db0d1be7fa804dd4aa9a49d))
- strip cells align their rows instead of stretching to a void ([dd30822](https://github.com/jkrumm/basalt-ui/commit/dd30822c7363bcdb099b4ac844ee49228248472b))
- strip cells keep on-scale insets and no stretched void ([6a7e7fe](https://github.com/jkrumm/basalt-ui/commit/6a7e7fe86bdbfd92771d33b5b4450c3affe2393b))
- update zone name layout tests for the holding-name priority ([b0b5043](https://github.com/jkrumm/basalt-ui/commit/b0b504368248e094c01ff9fc8ca85064b427627f))

### Features

- basalt-design as a router with concept and decision references ([5699f58](https://github.com/jkrumm/basalt-ui/commit/5699f588cb3322d5e38c2ffa66e95a686c33e8e4))
- center Meter zone labels under their spans with inline end ticks ([136af57](https://github.com/jkrumm/basalt-ui/commit/136af57a22f1444fbe914ef8d69ab1a4db783b69))
- harden skill reference placement and cover it end to end ([9e5ab89](https://github.com/jkrumm/basalt-ui/commit/9e5ab89d8ae925d355bc0f58d3de5df26caf1c88))
- let Meter zones take a short label before a name hides ([faa67b6](https://github.com/jkrumm/basalt-ui/commit/faa67b6ad1298ca8cd0eff417d8474207e720d9c))
- muted Meter fill and thin BarList rows by default ([428a015](https://github.com/jkrumm/basalt-ui/commit/428a0154978f5ab1792343faf1fd4bdff3f95ee6))
- register the shared Retry in the shadow-surface registry ([80fefe2](https://github.com/jkrumm/basalt-ui/commit/80fefe260b036a64b516771684f23d414be1440b))
- series-palette guard computes the series file's palette ([b508eaa](https://github.com/jkrumm/basalt-ui/commit/b508eaabddec8ec1623b4f0022eb3dd18b1a13c7))
- ship skill reference files through init and sync ([2b012c5](https://github.com/jkrumm/basalt-ui/commit/2b012c551ccfdafba28b68715aba70de10ffbb4d))
- shot detect, the deterministic second review pass ([716f74b](https://github.com/jkrumm/basalt-ui/commit/716f74bce59dd7cff7dc3ee5d02ecfa2bdf0141f))
- strip cell state and one Retry in the shared error anatomy ([f5eb252](https://github.com/jkrumm/basalt-ui/commit/f5eb252641fbb6e4a32b20e73c0c69a10ebe10ef))

# [2.20.0](https://github.com/jkrumm/basalt-ui/compare/v2.19.0...v2.20.0) (2026-10-17)

### Bug Fixes

- address review on chart font, Meter glue and slot hover test ([8027c08](https://github.com/jkrumm/basalt-ui/commit/8027c087f8c88f3f1188d69de316079489fb6adf))
- address review on round-2 fixtures ([ec9d619](https://github.com/jkrumm/basalt-ui/commit/ec9d619d1f7c1428815bf1709e2aeafe573e447c))
- drop the last redundant card inset pair and its stale guard hint ([8bc0500](https://github.com/jkrumm/basalt-ui/commit/8bc05005e41e31c672b205620500a55bc488b940))
- gate card facts by state and settle review round 1 ([22b4a49](https://github.com/jkrumm/basalt-ui/commit/22b4a49e6476eb5d3d78283ad923a539fb0f04f8))
- gate the item-flow facts by state ([34abefb](https://github.com/jkrumm/basalt-ui/commit/34abefb29507659b6dcef0a6677659bf63bd216e))
- keep the meter marker centred and pin the muted fill below line ([9da586d](https://github.com/jkrumm/basalt-ui/commit/9da586d789ae0d9049b6a92897f68e76888b3cab))
- match the vs prefix loosely and space the period ([1723364](https://github.com/jkrumm/basalt-ui/commit/172336484ba1acfa8dd26db8df0d070f6e225993))
- render the S3 day note as a meter and drop the budget legend ([3aec049](https://github.com/jkrumm/basalt-ui/commit/3aec0496568639faa8dd50c6dc48aa6df3680957))
- round-1 board fixes for facts, strip, meter and chart faces ([88d9e76](https://github.com/jkrumm/basalt-ui/commit/88d9e765d0894263c8e2fceb99ab5f3d5f4a68d0))
- round-1 fixture fixes on S3, S4 and the components page ([f48da52](https://github.com/jkrumm/basalt-ui/commit/f48da5298546140959e56e0dc641fd7ea1c262e0))
- round-2 fixture fixes on S2, S3, S4 and components ([e7d4076](https://github.com/jkrumm/basalt-ui/commit/e7d40765ed6646f928867c7d80ed51fbb5aac1ec))
- sparkline readout review round 1 ([ebef74f](https://github.com/jkrumm/basalt-ui/commit/ebef74f63a03a6199ab0f57239301e7cc0e5ebe0))
- split the bar list format part and keep tick text in the track ([c6efab8](https://github.com/jkrumm/basalt-ui/commit/c6efab8a4d93720c6df236e23dbde5f248190f84))
- stub Intl.RelativeTimeFormat through defineProperty in tests ([eac88ab](https://github.com/jkrumm/basalt-ui/commit/eac88ab70bbf605e22e7dd251015479282f6991e))
- tint the budget line by verdict and dedupe the forecast row ([fe964b8](https://github.com/jkrumm/basalt-ui/commit/fe964b8883253662a1e5440a0b7649aacfd4db4a))
- type the ref label mark generically and cover the flip band ([d0b1198](https://github.com/jkrumm/basalt-ui/commit/d0b1198de82efeed00ded4357bbfb663ce275e07))

### Features

- add a facts slot to the chart card for the headline figure ([f93c793](https://github.com/jkrumm/basalt-ui/commit/f93c7936e9d14bd9bda2c4d08759a96be41bbfd5))
- add a strip variant with typed cells and a footer row to StatGroup ([1dfcab8](https://github.com/jkrumm/basalt-ui/commit/1dfcab8f01a18c72761a69fe3fe6fc00e265cbe1))
- add BarList per-row max, thin rows and per-row ticks ([e79e503](https://github.com/jkrumm/basalt-ui/commit/e79e5034da1aa59a7ef72bf828583662d5edef03))
- add meter ticks, muted tone, row size and root part types ([a58c48d](https://github.com/jkrumm/basalt-ui/commit/a58c48d0c3767d7569a54f08f3c5b6f015d93971))
- add the agent-work scenario and a strip on training and spend ([f4ef65b](https://github.com/jkrumm/basalt-ui/commit/f4ef65bb6156e90e84f714b6e70a9d7934d2d5b8))
- chart error body uses the dot idiom, pin tab hover and padding ([41d7296](https://github.com/jkrumm/basalt-ui/commit/41d72962a239634a40faf6635cfda86611ce911d))
- compose the comparison period in DeltaBadge ([c903195](https://github.com/jkrumm/basalt-ui/commit/c90319555408abfa6e88ffa7646cc81687253abd))
- export StatusDot and StatusVerdict from the root ([eb835c6](https://github.com/jkrumm/basalt-ui/commit/eb835c6a6219d984765b20885840d5bc3e27fdd7))
- heatmap ticks keep the caption size at every width ([87e947f](https://github.com/jkrumm/basalt-ui/commit/87e947faad6dd00bd338f1c6ef01d2d6a9b32eda))
- keep the subtitle and gate chart card facts by state ([9c87401](https://github.com/jkrumm/basalt-ui/commit/9c87401e8cff18140fdb0b387cafcc618cd2c744))
- ledger the strip hairlines and draw its row rule between cells ([2d65e2e](https://github.com/jkrumm/basalt-ui/commit/2d65e2e6b59e7413b377eae5529cf56f4852b176))
- let strip cells carry hero and rows, stale state and derived anchors ([781e57e](https://github.com/jkrumm/basalt-ui/commit/781e57e97de0b7d3fd0f2bbba7099974fe62a2c1))
- let the status mark take className and style ([054d466](https://github.com/jkrumm/basalt-ui/commit/054d466b774066da757e965d1dcb49b476b36f37))
- measure the card inset in Chrome and let consumer classes win ([9a93f4c](https://github.com/jkrumm/basalt-ui/commit/9a93f4cdc84dfed95ad76d2e0f55d452e91044a1))
- on-plot labels for chart reference lines ([220663b](https://github.com/jkrumm/basalt-ui/commit/220663b869b5406f07609e81982a44fc617f9979))
- on-scale button padding, dark tab hover, neutral active row ([60b9abe](https://github.com/jkrumm/basalt-ui/commit/60b9abed5aa9a295df3e80bff4f4560154fcaeff))
- proportional hero numerals, mono only for captions and times ([9da4c3f](https://github.com/jkrumm/basalt-ui/commit/9da4c3fa1fbcf4141285e64eccd6acda43bb93fd))
- re-encode spend distribution and spend over time on s4 ([6048d83](https://github.com/jkrumm/basalt-ui/commit/6048d833f8d13a1b2fdc5718f85ff57cc2bf173f))
- relativeTime and SyncButton honour the format locale ([dea7750](https://github.com/jkrumm/basalt-ui/commit/dea7750960b4787acec078de4c624411636ebccb))
- reserve the sparkline readout line and set verdicts in the sans ([311c216](https://github.com/jkrumm/basalt-ui/commit/311c216261a487a65d4612b3d0c9545850e64e9a))
- round-2 board fixes for readout, chart error, ticks and rows ([ab632fb](https://github.com/jkrumm/basalt-ui/commit/ab632fbddb8dbc8be86f9b86c65740c01e70fc26))
- share one locale resolver across the format builders ([7431ae4](https://github.com/jkrumm/basalt-ui/commit/7431ae455f10ea6a26c20e007686ac8b36229428))
- sparkline reference line and a hover/focus readout ([aff4fb7](https://github.com/jkrumm/basalt-ui/commit/aff4fb7b76008164effee7c4db27918165491705))
- the theme owns the card inset; card-inset flags the pair ([a936467](https://github.com/jkrumm/basalt-ui/commit/a9364676a09ef9bd6048fa2fe3acb9c3ef5aee34))

# [2.19.0](https://github.com/jkrumm/basalt-ui/compare/v2.18.0...v2.19.0) (2026-10-17)

### Bug Fixes

- address round 1 on the S2 and S4 scenarios ([8ebc318](https://github.com/jkrumm/basalt-ui/commit/8ebc318b93c4ef1971705752c31378b943842667))
- address round 2 on the S2 and S4 scenarios ([48e992c](https://github.com/jkrumm/basalt-ui/commit/48e992cc8c65304ae87080b477a40974915185d2))
- anchor the zone reading at its marker and inset skeletons ([0f734ae](https://github.com/jkrumm/basalt-ui/commit/0f734ae56fabc5600d0c9e1e45330b650e983b63))
- caption Meter segments, wrap captions, size Meter in StatCard ([8125541](https://github.com/jkrumm/basalt-ui/commit/81255416395fbb01062a830a87114b5f1e6c9592))
- centre the zone reading logically and pin it in RTL ([6176606](https://github.com/jkrumm/basalt-ui/commit/61766066b3bd6f0c8ab58cc4e2720d9007908d8b))
- close review round 2 on Meter captions and the StatCard slot ([421ac71](https://github.com/jkrumm/basalt-ui/commit/421ac7144518a80b11e0f7f0a846d19be798500d))
- draw the info focus ring on a glyph-sized pseudo-element ([f11bf1c](https://github.com/jkrumm/basalt-ui/commit/f11bf1cc1a6ed03e28b7987d61be06839510a657))
- drop the shot hover from sparkline wrappers ([a2e2f5c](https://github.com/jkrumm/basalt-ui/commit/a2e2f5cf914ec6b08fb16afbf010b6562d85fd02))
- harden Meter caption modes and pin the layout in a browser ([0ab822d](https://github.com/jkrumm/basalt-ui/commit/0ab822ddc38ea62085dd2664edcc0fdcf28ec78c))
- keep the BarList bar inside the label column ([a227c53](https://github.com/jkrumm/basalt-ui/commit/a227c53be55e7692f1312367f63dfe3d0d1b406a))
- keep the fixture month labels independent of ICU data ([a226543](https://github.com/jkrumm/basalt-ui/commit/a226543d6f5b5bb1b3d91b582bfee77e6f356180))
- keep the info glyph focus ring off the caption text ([d66d178](https://github.com/jkrumm/basalt-ui/commit/d66d1782d479520edd1b6cd1267189f5f516368a))
- keep the loading skeleton inset in the narrow right slot ([cda6c98](https://github.com/jkrumm/basalt-ui/commit/cda6c98da806f61a88259783d81d1a1b1cc65579))
- key the Meter zone fit on the holding zone and test fonts ([7854b74](https://github.com/jkrumm/basalt-ui/commit/7854b74aa6eed8a9034d3f9fa7f41bd6686f2336))
- name the info glyph ring knobs and harden its layout test ([c7fb542](https://github.com/jkrumm/basalt-ui/commit/c7fb5428b68fa1805d1ae03eab497b937074d0d1))
- name the Meter zones on the band ([b321399](https://github.com/jkrumm/basalt-ui/commit/b321399230b86f6f4ae5160fc5bed401606374c1))
- name the S2 pace unit and hover specimens on /components ([d0a014d](https://github.com/jkrumm/basalt-ui/commit/d0a014d056c782a2ba5349629c116a3b6ab02136))
- name the status in words and share one StatusDot ([d3a16b8](https://github.com/jkrumm/basalt-ui/commit/d3a16b867037468296d07e435f638ec8c913f8c5))
- name the window under the S4 month-to-date sparkline ([67b59d0](https://github.com/jkrumm/basalt-ui/commit/67b59d0b981aa36b56155dbaace61bb2513a82d6))
- put the Meter ring padding on a spacing token ([ed28b4a](https://github.com/jkrumm/basalt-ui/commit/ed28b4a106170fa2179bfe56721b4d6fe9e82c36))
- re-measure Meter zone names on font load and prove the fit ([2390900](https://github.com/jkrumm/basalt-ui/commit/23909008a1aa6536d18a6314d46c37607225ca85))
- render the sparkline directly in the StatCard slot ([1c56983](https://github.com/jkrumm/basalt-ui/commit/1c56983f62d2c15e31a175efa0a7ca2c729a6fc4))
- show the notification intent word and share StatusVerdict ([64bb580](https://github.com/jkrumm/basalt-ui/commit/64bb5809a7ddef74afcf26c6e4f009ed8c6ade2d))
- treat an empty or null color as unnamed for ink vars ([4930bda](https://github.com/jkrumm/basalt-ui/commit/4930bdaff6f05d94aa359f5b174bbc05ab30390d))

### Features

- build the S2 training-log scenario ([94a7f91](https://github.com/jkrumm/basalt-ui/commit/94a7f9122ef47d5272889c6f7acd484ade06c69b))
- ink the light button on the subtle surface and add edge tests ([6fe99fa](https://github.com/jkrumm/basalt-ui/commit/6fe99fa2194337d4a7bb36993c5d59ea0c8c31f1))
- name the Callout and notification-center edges in MIGRATING ([2da8c8d](https://github.com/jkrumm/basalt-ui/commit/2da8c8d9ba2836ba3094efe497c02c3cc61c0813))
- paint light and outline buttons in ink by default ([47d566b](https://github.com/jkrumm/basalt-ui/commit/47d566b9b8b79351a0218a9f14ac53a2196a6090))
- put the S4 spend scenario on Meter and BarList ([37530a9](https://github.com/jkrumm/basalt-ui/commit/37530a9a54f6ed353c8e2a3faf0fcdbb1de22875))
- state a StatCard verdict as a dot and a word, not a rail ([1a4085d](https://github.com/jkrumm/basalt-ui/commit/1a4085db453aa05fd3195adf9436c7b3edecb0cc))

# [2.18.0](https://github.com/jkrumm/basalt-ui/compare/v2.17.0...v2.18.0) (2026-10-17)

### Bug Fixes

- clamp surface levels and extract the status text solver ([94c2dea](https://github.com/jkrumm/basalt-ui/commit/94c2dea643c4a8d332bdf227d5b4e94f1fb311f4))
- harden Meter and BarList against negative and non-finite input ([ecbd177](https://github.com/jkrumm/basalt-ui/commit/ecbd177ba0272f7147d89587841e9be27cf2a7f7))
- scope shot's data checks to one page visit ([918129c](https://github.com/jkrumm/basalt-ui/commit/918129cf0a5f062e897eb8d4cf601e27ab49a003))
- validate surface levels and tighten the status text walk ([865e4a2](https://github.com/jkrumm/basalt-ui/commit/865e4a2c7c410810124576b4b4b48233395ddb5b))

### Features

- add Meter and BarList to the dashboard layer ([499ffd6](https://github.com/jkrumm/basalt-ui/commit/499ffd6a269c0de0e29a1352eeebeccf551b88ef))
- add Meter zones and state the overage past a target ([d429496](https://github.com/jkrumm/basalt-ui/commit/d429496e0572743bc24ae2e91aeffcae9d1eb149))
- derive the status text stops per surface ([aceea2a](https://github.com/jkrumm/basalt-ui/commit/aceea2a62cbbdfb1f0fe408334b4f1368675648f))
- shot captures a real, authenticated app ([027a905](https://github.com/jkrumm/basalt-ui/commit/027a9050a315cc72882ff5ef2571c73e25000fa4))

# [2.17.0](https://github.com/jkrumm/basalt-ui/compare/v2.16.0...v2.17.0) (2026-10-17)

### Bug Fixes

- address review of the metric card ([68711e0](https://github.com/jkrumm/basalt-ui/commit/68711e06a000b2f1eaa08c996095fa6b512f61cc))
- calibrate the design reviewer on deltas and verdict rails ([da6cefa](https://github.com/jkrumm/basalt-ui/commit/da6cefa3ec13f23b3a45adb47bd91aa166bae61b))
- close the review round 2 gaps in the metric card ([4798400](https://github.com/jkrumm/basalt-ui/commit/479840069a396b7c750dc5ebf6255ab46b33fe90))
- close the review round-1 gaps in the stat card and Badge ([6064357](https://github.com/jkrumm/basalt-ui/commit/6064357eafaec6e03adfcda6753208912ebed59f))
- close the round-2 playground fixture items ([3e0f2fe](https://github.com/jkrumm/basalt-ui/commit/3e0f2fe8f282d7883bd0eeb508823019958b7855))
- default Badge to the neutral colour ([b14c7c0](https://github.com/jkrumm/basalt-ui/commit/b14c7c014c5758578a14d13be8781d1fd280b213))
- drop the stat card qualifier under the caption, left-aligned ([dae196b](https://github.com/jkrumm/basalt-ui/commit/dae196ba97b39c157942200193216dd0741894c6))
- give the components page real tab copy and a badges group ([424797d](https://github.com/jkrumm/basalt-ui/commit/424797dc3f2cbac8531219ddd9b0fc5bb8c4b76d))
- hover the donut at mid-band on the 12 o'clock slice ([7d11ba4](https://github.com/jkrumm/basalt-ui/commit/7d11ba4fe9b1136dee0c1d546d0eb94ecb2814ec))
- key the subtle ink opt-out on an unnamed colour ([4333c2f](https://github.com/jkrumm/basalt-ui/commit/4333c2fc746ea4e414a983a155fa54accc3a52e3))
- label the donut hover readout as a tooltip ([6f36e86](https://github.com/jkrumm/basalt-ui/commit/6f36e8649aa8e4f272f1a822bcfea5d6786ccc4d))
- move the chrome vars into chrome-vars and harden the badge glyph ([5bbc263](https://github.com/jkrumm/basalt-ui/commit/5bbc263b638e36eaf4625d0a1a556941a8a115d8))
- pick a rendered tooltip in shot, hover at a declared point ([13a2a65](https://github.com/jkrumm/basalt-ui/commit/13a2a65c8a1a5c996fbbd3002f2f46bc82cb2d90))
- refresh the plain-theme snapshot for the final tabsVars shape ([84b3728](https://github.com/jkrumm/basalt-ui/commit/84b3728e2a550ce1889fefac0c67f4ca52450586))
- reject a malformed data-shot-at in shot ([451dea6](https://github.com/jkrumm/basalt-ui/commit/451dea62a791331f1863f5658ab7a967ef35d08e))
- share one stamped engine tooltip across the readouts ([806115d](https://github.com/jkrumm/basalt-ui/commit/806115dc44c65e8cae4541dce8f138a50fa7b975))
- shorten the download breakdown label to fit a half-width card ([9677a92](https://github.com/jkrumm/basalt-ui/commit/9677a928c806e3145291776afab15180686af2f4))
- show the info bubble as a popover instead of a portal ([059b01e](https://github.com/jkrumm/basalt-ui/commit/059b01e5dd798526a5f2192fe0c6ff6e8cb8924f))
- show the retry action only in the error state ([4db2fa2](https://github.com/jkrumm/basalt-ui/commit/4db2fa2b0d6e6ebfaacbfeaddbf71e3c4e81fbc4))
- stamp the tooltip role in every readout through one seam ([7abb72a](https://github.com/jkrumm/basalt-ui/commit/7abb72adf328de1beff2b043ea8239b71aa66fb3))
- take the half-open box for a data-shot-at point ([8e0f4a3](https://github.com/jkrumm/basalt-ui/commit/8e0f4a321c1ccd629ad516d8cf90e7de13456395))
- tidy the round-1 playground fixtures ([026533a](https://github.com/jkrumm/basalt-ui/commit/026533a65a8a2a9247e782124add6e1d20e5f713))
- type the shared retry action ([17ad66e](https://github.com/jkrumm/basalt-ui/commit/17ad66ee2a7b448a97644cf8f918e55467f9e0b2))
- type the withTooltipRole test host ([a4ad85d](https://github.com/jkrumm/basalt-ui/commit/a4ad85d31c6f4dcf43b91445062662ca449d2f06))
- wrap a long stat card qualifier instead of cutting it ([181f7f5](https://github.com/jkrumm/basalt-ui/commit/181f7f5995deed6244715a634990c52f0e130605))

### Features

- guarantee unique date tick labels in their own module ([8511602](https://github.com/jkrumm/basalt-ui/commit/8511602b637487d2be91c8091f21385b4a9d3630))
- let a recurring clock tick sit behind its day marker ([9267c7f](https://github.com/jkrumm/basalt-ui/commit/9267c7f736d98bf507890f9e9ee6c013741b72e4))
- light status badges and ink for subtle buttons and tabs ([1a174aa](https://github.com/jkrumm/basalt-ui/commit/1a174aab5f01c73472fd38fe88910376ca7445ad))
- restyle the metric card and flip the sparkline defaults ([d299bc6](https://github.com/jkrumm/basalt-ui/commit/d299bc62855dd8d9de96f564f1d201a14802ac2f))
- route every panel kind through the span-aware date ticks ([4cf813e](https://github.com/jkrumm/basalt-ui/commit/4cf813e8d2a50827fde7dcadf19d30fb48bcc577))
- span-aware date ticks and a labelled chart tooltip ([d95fabc](https://github.com/jkrumm/basalt-ui/commit/d95fabc88872fa905f2f125524fe5f53eaf48d65))

# [2.16.0](https://github.com/jkrumm/basalt-ui/compare/v2.15.0...v2.16.0) (2026-10-17)

### Bug Fixes

- derive the guard's spacing steps and micro ceiling from the scale ([233530a](https://github.com/jkrumm/basalt-ui/commit/233530a1e8af571920846fd6692311380f0f3a52))
- derive the latency histogram copy from the measured hours ([b706787](https://github.com/jkrumm/basalt-ui/commit/b706787e1d6420b3eddf1e0246c56788eabae81b))
- derive the nav row from the sm step and drop the stale 13.5px notes ([3d17c7d](https://github.com/jkrumm/basalt-ui/commit/3d17c7d46073a0f6520a1b543faefd2d6fefedf0))
- drop restated token fallbacks, round line heights and settle comments ([69980e7](https://github.com/jkrumm/basalt-ui/commit/69980e734c30d78fc300fe2c68a833bf786ef340))
- emit the dense tier from the palette CSS builder, typed over one var list ([ce2b60c](https://github.com/jkrumm/basalt-ui/commit/ce2b60c03281364e96cdba52950bb6ef8a946a38))
- keep the card-inset consistency test where the plugin is typed ([374a25d](https://github.com/jkrumm/basalt-ui/commit/374a25dcff14ba3949ef83f305886f1ba867806e))
- keep the card-inset fallbacks on the chart and stat cards ([0e9d08f](https://github.com/jkrumm/basalt-ui/commit/0e9d08f51d1de7db8763b12f998d23a224d71598))
- keep the pack-test fixtures off the new spacing grid ([65247f4](https://github.com/jkrumm/basalt-ui/commit/65247f4711cfcdec1c3318e5dea23db9a345d4ca))
- make basalt/card-inset accept only the sm/md pair ([c0b5526](https://github.com/jkrumm/basalt-ui/commit/c0b55266fb072f6c62731974085d2e0ab016a9e5))
- mobile menu and child rows follow the sm step; reflow two comments ([be1e462](https://github.com/jkrumm/basalt-ui/commit/be1e462ac79090b121271a582b9939b3450bb1e3))
- null every reading in an outage hour and share the scenario fixture helpers ([7a523ce](https://github.com/jkrumm/basalt-ui/commit/7a523ce09c70fcad37a2a59f4e9108aa15dc075c))
- one card-inset fallback rule, pinned against the scale ([fa68c1c](https://github.com/jkrumm/basalt-ui/commit/fa68c1ca4f248c6bbe70968584aeed21c69342b0))
- report a fully rounded radius as full in shot ([a19d93f](https://github.com/jkrumm/basalt-ui/commit/a19d93f3c8b298eebc7af7658f8c02c06ee2a79c))
- scope the dense control tier to the hosting row and generate its overrides ([b604b07](https://github.com/jkrumm/basalt-ui/commit/b604b0722e2e6ae983919f177a0920938b0a596b))
- shot reads a zero-size box as 0 and a percentage radius by its percentage ([421ab83](https://github.com/jkrumm/basalt-ui/commit/421ab83b0933306f8296097671ece1e5ef04ed93))
- sort the guard's default steps and state what the guard may import ([ad4a407](https://github.com/jkrumm/basalt-ui/commit/ad4a4070862225ef751b0e2019f57fa4817d061b))
- tighten card-inset to the whole pair and ship it through a grace minor ([3968892](https://github.com/jkrumm/basalt-ui/commit/3968892ebdd38b7e0c20b6f240063fc8232fdaba))

### Features

- add the S1 ops-monitor scenario fixture to the playground ([429457e](https://github.com/jkrumm/basalt-ui/commit/429457e29f5e41e8e0bbb6ecba15a9b09ec49bc5))
- move spacing, inset, radius and type scales onto an even-pixel grid ([b13526b](https://github.com/jkrumm/basalt-ui/commit/b13526b4ab93086309b593e3283e4915d75a066a))

# [2.15.0](https://github.com/jkrumm/basalt-ui/compare/v2.14.0...v2.15.0) (2026-10-16)

### Bug Fixes

- address review of the scenario route and seeds ([10c6abd](https://github.com/jkrumm/basalt-ui/commit/10c6abdaae7aa7b97bf31c66f88dac6f5ecff1a2))
- align the reviewer's Craft numbering with SPEC and name accent leaks ([9213182](https://github.com/jkrumm/basalt-ui/commit/921318228048bf01198c11889d7edbc26174fec2))
- crop the tooltip at its settled size, not mid-animation ([0aa00e8](https://github.com/jkrumm/basalt-ui/commit/0aa00e8c26346c6a2003a133a6a31064885aa9b8))
- expect the reviewer's seven Craft items from SPEC 8.1 ([24cea30](https://github.com/jkrumm/basalt-ui/commit/24cea30b2c40b2add5b9dcd2eaf62de9d6c87a48))
- give the calibration seeds neutral route ids ([d8b4b3f](https://github.com/jkrumm/basalt-ui/commit/d8b4b3fe3375134b419e71bb2b9028bbb0d72387))
- give the good seed a focusable table and no dead tooltip target ([91767d5](https://github.com/jkrumm/basalt-ui/commit/91767d59f4aa97e7fe8247d73ad4ef9b0f9f28ca))
- give the good seed a stated share denominator and no row wrap ([fde2537](https://github.com/jkrumm/basalt-ui/commit/fde253707d2aae020e9f6deba11bc883a532774c))
- harden shot's out-dir swap, file names and metrics ([c5f17e6](https://github.com/jkrumm/basalt-ui/commit/c5f17e6274fb33ab43bd707fab4b1a08ea088a0e))
- harden the stale-board walk and move doctor's design section ([310f3bb](https://github.com/jkrumm/basalt-ui/commit/310f3bbad21e74b652026a14091af6680b9071e8))
- hold an opened tooltip in the hover and focus crops ([33c31df](https://github.com/jkrumm/basalt-ui/commit/33c31dfebc55d5bcbd62d6530acfd3bbfdff9775))
- keep primary buttons and focus rings out of the reviewer's accent leaks ([d85456e](https://github.com/jkrumm/basalt-ui/commit/d85456ed134317a89819335e2941e34973cb64df))
- make shot safe to re-run, and record the theme scale ([0630f36](https://github.com/jkrumm/basalt-ui/commit/0630f3675a7dbda1c2e807df99ed91d2a053e31b))
- make the good calibration seed sum to its whole, drop its info glyph ([41ee04f](https://github.com/jkrumm/basalt-ui/commit/41ee04f518e730c45abf38999551f2a75173882b))
- move the data-stress query tabs into Section.tabs ([d0d26d1](https://github.com/jkrumm/basalt-ui/commit/d0d26d1cd35cb02ec915473719659632d3d4b1c3))
- pick only the tooltip an action opened and sweep stale tmp safely ([0b6208a](https://github.com/jkrumm/basalt-ui/commit/0b6208a8d2e3d1f75a9c476e5cdb3a4b0e8057e5))
- pin the seed's ticks and tidy S4 copy after review round 2 ([de90bd5](https://github.com/jkrumm/basalt-ui/commit/de90bd5431559558a9e0c9956fc63fb9a506eac7))
- read basalt's own scale in shot and drop the grid from the reviewer ([637c519](https://github.com/jkrumm/basalt-ui/commit/637c5196eda8a6cc469e33147bd588e04a6bb7d3))
- reduce the good calibration board to its single metric card ([d1f97b3](https://github.com/jkrumm/basalt-ui/commit/d1f97b3e6c489c47450578cc0945e9c7470b9830))
- state the reviewer's accent sites exactly as the design law lists them ([4fd0e66](https://github.com/jkrumm/basalt-ui/commit/4fd0e66a35688cf73ee3cb01e242defe7eba9546))
- treat unreadable roots as unknown and require three design rounds ([27f6f24](https://github.com/jkrumm/basalt-ui/commit/27f6f248a46b65b1fbc2bca9fffc8e72a7f1343e))
- use a recent-days table on the good calibration board ([a3107de](https://github.com/jkrumm/basalt-ui/commit/a3107de4bb3d649f0ef4cbef4b5422a5e722465b))
- write a contact sheet per anchor and read component-scoped scale tokens ([951b832](https://github.com/jkrumm/basalt-ui/commit/951b83273b441baa40b1775327a5cb3227ac454c))

### Features

- add basalt-ui shot, a route renderer for design rounds ([1d4d520](https://github.com/jkrumm/basalt-ui/commit/1d4d520f784db6e7f6ee71c3f4f36f00103f3b4e))
- add the scenario route with the S4 spend fixture ([7550408](https://github.com/jkrumm/basalt-ui/commit/755040835f76bf3a087c8ab43371847bb721b53c))
- drop the untaggable design-procedure rule line, fix the placement test ([37b34aa](https://github.com/jkrumm/basalt-ui/commit/37b34aa0c3c7acba6d98d1cfda65e5710f5edb50))
- harden rule path rendering, the ViewTabs guard and the reviewer ([6eda9f8](https://github.com/jkrumm/basalt-ui/commit/6eda9f89d707871d5b20984fdf90f72b5cee9365))
- install the design reviewer and render rule paths from roots ([0044759](https://github.com/jkrumm/basalt-ui/commit/0044759f9be827d1d7cdfb993b4690c9ca88ae1a))
- map the design table to the shipped chart kinds ([147cb88](https://github.com/jkrumm/basalt-ui/commit/147cb88e651b4fbf17a64d5abfd031765a7ec8e3))
- render rule paths from the roots a sync would use, harden the edges ([47611ca](https://github.com/jkrumm/basalt-ui/commit/47611ca68226ba4086decc30c27000247e54d20a))
- ship the design-round procedure and the stale-board notice ([2a7205b](https://github.com/jkrumm/basalt-ui/commit/2a7205b267b1aeb857030ab1a42448289726dae5))

# [2.14.0](https://github.com/jkrumm/basalt-ui/compare/v2.13.3...v2.14.0) (2026-10-16)

### Bug Fixes

- a follower draws no cursor outside its x-domain ([133e045](https://github.com/jkrumm/basalt-ui/commit/133e04516f94ca3e97cbae6a7d17019ab20a9e41))
- address review on search clear, unmount flush and shared types ([8719b11](https://github.com/jkrumm/basalt-ui/commit/8719b11dce65324d66e007e8a45c447417a892c1))
- flush search on Enter/blur/unmount, share FilterBase and Option ([5e04b4d](https://github.com/jkrumm/basalt-ui/commit/5e04b4de3e94c6ce6118e79f4d3e42c463fdf2c8))
- keep the format module doc free of non-export names ([161f787](https://github.com/jkrumm/basalt-ui/commit/161f787f22f19e66c55680c8125abf56b2c7f7b8))
- make clear reachable, reset-safe on unmount, and disabled end to end ([5140dc2](https://github.com/jkrumm/basalt-ui/commit/5140dc29d82f29e649b42c1fd9e55bb902e6de04))
- pack-test money expectation, static provider format props, tidy cache key ([c53ec4b](https://github.com/jkrumm/basalt-ui/commit/c53ec4b18261eaac98aba4ef2cebd71d088c7f7a))
- pass the panel extent, take cursor view options as an object ([a554f25](https://github.com/jkrumm/basalt-ui/commit/a554f251ad2cbe42c219470c63c7647096aaa42e))
- remove sed backup files ([92ab245](https://github.com/jkrumm/basalt-ui/commit/92ab2459db411e6e30a6643f8166e098e6acb403))
- round before promoting units, merge format defaults, drop SSR claims ([1c27bd6](https://github.com/jkrumm/basalt-ui/commit/1c27bd6a0175bcc3002ea15baf0b72618460382c))
- round relative time symmetrically and tighten duration and date tests ([ef84fda](https://github.com/jkrumm/basalt-ui/commit/ef84fda2dc3a9f99679e63294f329416c3f84d82))
- snap a followed cursor only onto keys inside the rendered extent ([cf283d0](https://github.com/jkrumm/basalt-ui/commit/cf283d02f0aaf98857cde5f5692507d72a796b43))
- the line legend key reads as a dash at every size ([e21a6f8](https://github.com/jkrumm/basalt-ui/commit/e21a6f872c8d86fbf750cb9225aec4a809eaeafc))
- validate calendar dates and pick relative units largest-first ([f95050a](https://github.com/jkrumm/basalt-ui/commit/f95050a7394960f4406a759cce8af2c309b36f29))

### Features

- export date, time, dateTime and duration from the format subpath ([b66c5bb](https://github.com/jkrumm/basalt-ui/commit/b66c5bb61f7c47401e0b74be050bc020d5023746))
- money keeps cents, locale-aware km/kcal, provider locale and timeZone ([8332275](https://github.com/jkrumm/basalt-ui/commit/8332275b102849e65f4a3c84d8b8a5c86e179cab))
- one relative-time formatter, plus date, time, dateTime and duration ([c5f3312](https://github.com/jkrumm/basalt-ui/commit/c5f33125c4d06331ecda374d7e3ed40d21d82a60))
## [2.13.3](https://github.com/jkrumm/basalt-ui/compare/v2.13.2...v2.13.3) (2026-10-16)

### Bug Fixes

- router default screens render without a provider ([8391f36](https://github.com/jkrumm/basalt-ui/commit/8391f36d81ca53e7f7bc4a4912b59e98bc7c833f))
- share the fallback styling, move the router defaults to their own module ([9efda55](https://github.com/jkrumm/basalt-ui/commit/9efda55175531a3f4f3b39c9c77bab350bd82a1f))
## [2.13.2](https://github.com/jkrumm/basalt-ui/compare/v2.13.1...v2.13.2) (2026-10-16)

### Bug Fixes

- a line series keeps its dashed legend swatch below 480px ([d711f78](https://github.com/jkrumm/basalt-ui/commit/d711f78b4e0451719ccd87bb9e983479e77abbbf))
- butt-capped dashed swatches, a paint before update hides, validate options ([c861eb4](https://github.com/jkrumm/basalt-ui/commit/c861eb4ef086c2b95d1a65ea622568bfb111e290))
- followers draw the cursor dots, one cursor-dot mark per getMarker series ([5a1a70f](https://github.com/jkrumm/basalt-ui/commit/5a1a70fe6d1f7a6d67e144f04f233503cc173c41))
- give the Modal close button an accessible name ([8e9527f](https://github.com/jkrumm/basalt-ui/commit/8e9527fc6b91431ecd4692d906e465fd2adcb6f7))
- type the follower contract and narrow the compact line swatch ([45e08e6](https://github.com/jkrumm/basalt-ui/commit/45e08e6537593419cf92a47805d614cb3a393aa3))
## [2.13.1](https://github.com/jkrumm/basalt-ui/compare/v2.13.0...v2.13.1) (2026-10-16)

### Bug Fixes

- give the layout ShellFixture a real breadcrumb ([2d24459](https://github.com/jkrumm/basalt-ui/commit/2d244599d0f6c904d39082f9b6d2f911ef3e2a5e))
- own-key badge compare, flat anchor cache and breadcrumb tests ([a53f295](https://github.com/jkrumm/basalt-ui/commit/a53f295caff8831fc1a68b6dbbe3db5b3902635b))
- require ShellFrame activeCrumb and harden nav and aside tests ([f3ede67](https://github.com/jkrumm/basalt-ui/commit/f3ede67dbb8401919e9d0998d3299bd35ebf89f9))
- restore matchMedia after the PageAside ownership tests ([861c1fe](https://github.com/jkrumm/basalt-ui/commit/861c1fe73780c7485e90a20df78c2e225d94961d))
- stable nav anchors, narrow shell contexts and single-claimant PageAside ([8dbff8a](https://github.com/jkrumm/basalt-ui/commit/8dbff8a38d789d81e3853df298532e0d97d7bfb2))
- stop naming the removed useNav in shell comments ([f874df4](https://github.com/jkrumm/basalt-ui/commit/f874df4331fbfa9b14d4f1fbe055154bd18dee0a))

# [2.13.0](https://github.com/jkrumm/basalt-ui/compare/v2.12.0...v2.13.0) (2026-10-16)

### Bug Fixes

- adopt the mirror after hydration, gate linkSearch, report failed navigates ([0ca439b](https://github.com/jkrumm/basalt-ui/commit/0ca439b523f8733f0fcf2032dce2587fc0591e25))
- break the sync/doctor import cycle and harden the provider hop ([418496e](https://github.com/jkrumm/basalt-ui/commit/418496ec72314c656addbcf41715ba175819ae96))
- count the provider per render edge and make doctor a true leaf ([ad439c1](https://github.com/jkrumm/basalt-ui/commit/ad439c158395fa76e87b099787ebe186b53b6e64))
- doctor follows the provider one hop, sync judges a Start root by content ([f87d285](https://github.com/jkrumm/basalt-ui/commit/f87d285b3e586514a7dbfd523acfbed087ed6913))
- fold the SSR rule into the validateSearch line to hold the rule budget ([0e97e50](https://github.com/jkrumm/basalt-ui/commit/0e97e507bea0a7b4a1db8d81ad3d942dd5953892))
- hydration-safe validateSearch, per-route foreign-param warning ([a734fb6](https://github.com/jkrumm/basalt-ui/commit/a734fb66b3cd3be71d59e6200f5546f45dc3a113))
- pin resolver output in the theme snapshot ([14c0728](https://github.com/jkrumm/basalt-ui/commit/14c07286da1e4d99eaa83dbca74a38d49455d7c9))
- prove the theme refactor against the pre-change code and harden its guard ([317eb3e](https://github.com/jkrumm/basalt-ui/commit/317eb3ede5ed058750ab74d419bf7efade2435d1))
- pure validateSearch and search-store hygiene ([4481f55](https://github.com/jkrumm/basalt-ui/commit/4481f558fdc951f548f337cb0886481e4a447818))
- review round 1 on basaltRouterOptions ([b5bddb3](https://github.com/jkrumm/basalt-ui/commit/b5bddb379f986059f6a2c0c50ba90f8db79ad745))
- review round 2 on basaltRouterOptions ([251fa58](https://github.com/jkrumm/basalt-ui/commit/251fa5835a0d908ef23d2bafc08a769bf531d658))

### Features

- basaltRouterOptions factory, BasaltProviderProps, telemetry fixes ([6af03d4](https://github.com/jkrumm/basalt-ui/commit/6af03d496b0da63280f80a56700b66264b2db52d))
- the theme reaches no Mantine component it configures ([1b9c314](https://github.com/jkrumm/basalt-ui/commit/1b9c314fea9c961f15c72783f642cdcb20a71414))

# [2.12.0](https://github.com/jkrumm/basalt-ui/compare/v2.11.1...v2.12.0) (2026-10-16)

### Bug Fixes

- accept a pathless-layout provider and read the router context from types ([a57f4f5](https://github.com/jkrumm/basalt-ui/commit/a57f4f549b82bad0981155baac0d6544d507fc56))
- close cancels pending overlays, live counters share one helper ([474712e](https://github.com/jkrumm/basalt-ui/commit/474712e71d8fb877cdb415163df0ad4e5725c1cd))
- count provider tags, not files, and share the Start provider hint ([2293494](https://github.com/jkrumm/basalt-ui/commit/2293494b46086f1142bcaa9e9e6918ee694089a4))
- slot review — nav stash leaf, shared notifier, late overlay open ([5ad739d](https://github.com/jkrumm/basalt-ui/commit/5ad739db8ff06e71eb3a66a49b6fc29e300ba051))
- tie the Start root-context check to the exported root route ([aefc446](https://github.com/jkrumm/basalt-ui/commit/aefc4465fbb2bee72f4d2ef4cd643d1e6c71dc5e))

### Features

- provider bundles Spotlight, modals, hotkeys only when defined ([37c3477](https://github.com/jkrumm/basalt-ui/commit/37c347743a83db4b291173cf0238f37d6aa2fb42))
## [2.11.1](https://github.com/jkrumm/basalt-ui/compare/v2.11.0...v2.11.1) (2026-10-15)

### Bug Fixes

- end labels read the plot's own x model and plot height ([81780be](https://github.com/jkrumm/basalt-ui/commit/81780be14d37875c445f6f432439b8bb93302f03))
- end-label room, bucket ticks and lone dots per review ([6011eb6](https://github.com/jkrumm/basalt-ui/commit/6011eb65f304e0de6e6893c5a68a30af69e513ca))
- lone points, end labels and axis ticks render cleanly ([95f898f](https://github.com/jkrumm/basalt-ui/commit/95f898f16927e209daa11ee2e587267103031b27))
- mirrored bars reach both plot edges ([d8d6d4a](https://github.com/jkrumm/basalt-ui/commit/d8d6d4a8ddd3a3689b50b8f2213fee9683cf56a4))

# [2.11.0](https://github.com/jkrumm/basalt-ui/compare/v2.10.0...v2.11.0) (2026-10-15)

### Bug Fixes

- keep stated heatmap cells out of the domain and the state legend stable ([4f95cc7](https://github.com/jkrumm/basalt-ui/commit/4f95cc74ed7695b256c82644708fc9cc32173778))
- never close a sparkline gap when pooling, and harden the x domain ([c92e37b](https://github.com/jkrumm/basalt-ui/commit/c92e37b0b1372e8d7e8f615e84e54664fb8f82a9))

### Features

- align charts on a shared x domain ([b0e037a](https://github.com/jkrumm/basalt-ui/commit/b0e037a10b8d8c79dbb9f9fa86fe90c683e50daf))
- give chart marks the plot area, the rows and per-datum cursor dots ([fb2b68b](https://github.com/jkrumm/basalt-ui/commit/fb2b68b2b68820f763546a2cb2f032f433079213))
- report the measured plot area from one builder for every chart kind ([ca26afe](https://github.com/jkrumm/basalt-ui/commit/ca26afea1837ed650e790388793f08e0ffc544d3))

# [2.10.0](https://github.com/jkrumm/basalt-ui/compare/v2.9.1...v2.10.0) (2026-10-15)

### Bug Fixes

- name the unset state of a preset number filter ([ed43eeb](https://github.com/jkrumm/basalt-ui/commit/ed43eeb0cde5a1ff1bc42ae118ab637d08007d64))

### Features

- band charts hide a pending legend and mirror their fills ([22a491e](https://github.com/jkrumm/basalt-ui/commit/22a491ef5cfdbcd9bfac1c5284c8566f453b50af))
## [2.9.1](https://github.com/jkrumm/basalt-ui/compare/v2.9.0...v2.9.1) (2026-10-15)

### Bug Fixes

- declare shell-less apps with basalt.shell, scope the route override ([0ea148d](https://github.com/jkrumm/basalt-ui/commit/0ea148d8949a37a65e91b5d0cf9ffaa04c6f98c7))
- route files lint clean under the shipped preset ([a51c1ee](https://github.com/jkrumm/basalt-ui/commit/a51c1ee4e9f6c1b9d81902e74d87340be73caaaa))
- shell-less apps get no nav seed ([9944893](https://github.com/jkrumm/basalt-ui/commit/994489391b46ee944acb57032de99746aae35019))

# [2.9.0](https://github.com/jkrumm/basalt-ui/compare/v2.8.1...v2.9.0) (2026-10-15)

### Bug Fixes

- activate the last toc entry at the end of the scroll ([797f41d](https://github.com/jkrumm/basalt-ui/commit/797f41df602cd8835629f430ae26fc03a3c14909))
- address review of the 1.x compat removal ([8c7918f](https://github.com/jkrumm/basalt-ui/commit/8c7918f08fa66ef1712111ab2ef15a47ea41014e))
- clear a shell-less page bar from section anchors ([9df0585](https://github.com/jkrumm/basalt-ui/commit/9df0585ccd493fc65372fdc8d4a933db32ea5666)), closes [#anchor](https://github.com/jkrumm/basalt-ui/issues/anchor)
- guide a settings-row selection to a bound filter ([e1136b7](https://github.com/jkrumm/basalt-ui/commit/e1136b7d4ab362bf094209d0f8752d8a5f9106f4))
- home a settings-row control prop in the raw-selection-control scan ([d2b955c](https://github.com/jkrumm/basalt-ui/commit/d2b955ca7a38c9982705be285df6db91fac40dca))
- let sync run from a workspace app and name its bin ([5cf854f](https://github.com/jkrumm/basalt-ui/commit/5cf854f2a0613b3b1a8503d33b94ec95487a7a10))
- print unions in an llms.txt glossary instead of rewriting signatures ([6b8d917](https://github.com/jkrumm/basalt-ui/commit/6b8d91792781266581c11a4b7dddd39b9ca8e2ab))
- re-aim a cold hash load once the page bar is measured ([a218a89](https://github.com/jkrumm/basalt-ui/commit/a218a8948a316933b360e98a3b5b39caf0e48a4b))
- settle a toc click on a quiet scroller, not a fixed deadline ([e14cb8d](https://github.com/jkrumm/basalt-ui/commit/e14cb8d53726d9f18082b7bf28883e93344ee1ae))
- share one install-root predicate between sync and doctor ([9d85846](https://github.com/jkrumm/basalt-ui/commit/9d858467bd4d71f55b62d0404b0607cc201d3f9f))
- spell out unions, token maps and constants in llms.txt ([ec1a4e1](https://github.com/jkrumm/basalt-ui/commit/ec1a4e14e328a5caaa513485438e6fe23a2b8156))

### Features

- export foldBands for testing a band merge ([8343f19](https://github.com/jkrumm/basalt-ui/commit/8343f1985fffef07447ce202f512b17ebbf3ce7c))
- name the unset state of a number filter ([02ed3ba](https://github.com/jkrumm/basalt-ui/commit/02ed3bacc5094fca61401795a6440513754150aa))
- remove the 1.x compatibility layer from 2.x ([66f4517](https://github.com/jkrumm/basalt-ui/commit/66f4517df998f5a304a90d2cd9824654772de31d))
## [2.8.1](https://github.com/jkrumm/basalt-ui/compare/v2.8.0...v2.8.1) (2026-10-15)

### Bug Fixes

- anchor code-routed detection to real imports and calls ([115f8b4](https://github.com/jkrumm/basalt-ui/commit/115f8b40b2013b5dc613c83c6ec112b4e8b7e111))
- bound the mermaid import matcher and widen sanitizer tests ([4f6f39a](https://github.com/jkrumm/basalt-ui/commit/4f6f39a4469527277b5f0d3ec476d5f7c597858f))
- classify code-routed apps by wiring, keep seeds self-healing ([e07d38b](https://github.com/jkrumm/basalt-ui/commit/e07d38b13436485d13f07ceb4e5f6029e77aa5b9))
- keep dev-only chunks out of production builds ([fab9b09](https://github.com/jkrumm/basalt-ui/commit/fab9b0927aadbc0bbf93d88466ed15dd2dbadba4))
- keep the code block copy button clear of the first line ([c02498a](https://github.com/jkrumm/basalt-ui/commit/c02498aab9c1c38f5fb1f195a2aa02d10cabd09c))
- let sync and doctor accept a code-defined route tree ([9bb8571](https://github.com/jkrumm/basalt-ui/commit/9bb857153a2a441293dec3271fa3db45f11ed561))
- move router detection into a leaf module and require calls ([fb147a7](https://github.com/jkrumm/basalt-ui/commit/fb147a7ff571afe9a47c6f4f237cd2a937c98d9c))
- one code-routed predicate for init, sync and doctor ([9611d34](https://github.com/jkrumm/basalt-ui/commit/9611d34ecee1bcdf1c8e9c9260d52037403efd0c))
- paint the stored color scheme before the app boots ([14dd4ff](https://github.com/jkrumm/basalt-ui/commit/14dd4ff1dac2fbd8feaf8258594c60e349afd0b1))
- reset the fallback pre margin and pin the copy button reserve ([4955f4f](https://github.com/jkrumm/basalt-ui/commit/4955f4f1e30a88c7f64bb02c4b0259f4390c974d))
- run dropped-subpaths for tokens-only consumers in doctor ([2da07a7](https://github.com/jkrumm/basalt-ui/commit/2da07a7497e1c1c2bcdb72f8c9cd8ad6858118d9))
- scope the boot script, move the boot subsystem to vite-boot.ts ([b37a44e](https://github.com/jkrumm/basalt-ui/commit/b37a44e1dd9acdd6243ad1cdd592597cd40f4d12))
- scope the mermaid font sanitizer to style blocks ([e0dacfe](https://github.com/jkrumm/basalt-ui/commit/e0dacfefc3e6afa40794d27b58494c20e9f9c1f2))
- stop calling a code-defined route tree generated in doctor output ([838e3f3](https://github.com/jkrumm/basalt-ui/commit/838e3f3cee83ceaa3f5ad1b3b05fdd3ebf7d2e47))
- strip the remote font import from mermaid diagrams ([5e5fc8f](https://github.com/jkrumm/basalt-ui/commit/5e5fc8f3c346c58aadc5640ad87e429379a92bc7))
- tighten the boot subsystem types and share the plugin test fixtures ([d3f828a](https://github.com/jkrumm/basalt-ui/commit/d3f828a5598e9c0a98e9cff597ce5caf76ea2761))
- tighten the dev-chunk gate and the provider ceiling ([0b280b0](https://github.com/jkrumm/basalt-ui/commit/0b280b0bf15034d7edfebab567a5877afdea99fb))
- unquote the font-family var in mermaid diagrams ([9c2e485](https://github.com/jkrumm/basalt-ui/commit/9c2e485c415d6c3df4eefd4e3d5406e415c71d47))

# [2.8.0](https://github.com/jkrumm/basalt-ui/compare/v2.7.3...v2.8.0) (2026-10-15)

### Bug Fixes

- close the BandStrip absent-state review gaps ([72ebf19](https://github.com/jkrumm/basalt-ui/commit/72ebf192f30df36c00525f8dd76b3a9b452a24f3))
- close the doctor gaps from the fleet probes ([16fcf0c](https://github.com/jkrumm/basalt-ui/commit/16fcf0cbcb16d85fd6861e9f3be310d5e0c0ddb1))
- fail any router= provider in a Start root route, warn on stale seeds ([9e27b35](https://github.com/jkrumm/basalt-ui/commit/9e27b35141dec4c3e395e295955a7c55147f9a51))
- fold the argo loop's remaining learnings into the shipped rules and skills ([9d19009](https://github.com/jkrumm/basalt-ui/commit/9d19009e9cdb0e9d2e9c5832d7c92e2c637d710f))
- harden the oxlint floor and the dropped-subpaths scan ([73ecbaf](https://github.com/jkrumm/basalt-ui/commit/73ecbaff2bb9a7caa144f0514228a6bbb1302569))
- honor a state's tooltip opt-out on the re-added BandStrip row ([6091201](https://github.com/jkrumm/basalt-ui/commit/6091201f617a9fa19f771af57e244e3a846247d0))
- ignore a literal provider, match any-width spreads, split stale seeds ([88e8e9e](https://github.com/jkrumm/basalt-ui/commit/88e8e9e7718dcfad7924c00f472e20966a551cb5))
- reject a router= provider in a Start root route, name llms modes by literal ([d16db36](https://github.com/jkrumm/basalt-ui/commit/d16db36e76fd2928214abd67d9ea12a7e3ee2074))
- render union-typed props in llms.txt signatures ([7b6d347](https://github.com/jkrumm/basalt-ui/commit/7b6d347d74b742b4a7170c11103f7a1770edabd1))
- resolve BandStrip absent visibility per portion ([ffe853e](https://github.com/jkrumm/basalt-ui/commit/ffe853eaefe8e707ffeb9c5f7f5308570c08fbe5))
- share the Start seed skip and resolve the router without a cast ([5f128d8](https://github.com/jkrumm/basalt-ui/commit/5f128d87df6c272944eef5bfcbb67461eddec373))
- strip build metadata in the oxlint floor and blank CSS strings ([6915fb7](https://github.com/jkrumm/basalt-ui/commit/6915fb7b02dbbba333da3eee3a7ce1a529c46f73))
- unify BandStrip absent resolution across paint, hits and tooltip ([311e0cf](https://github.com/jkrumm/basalt-ui/commit/311e0cfc1dcb88b02ed8817769575881871684d1))
- wire doctor and the provider for Start apps, merge union props in llms ([102d213](https://github.com/jkrumm/basalt-ui/commit/102d213eb1c5bf8c74d26fa2e5fad77ca71d8e6c))

### Features

- give BandStrip an absent state ([6ed20bd](https://github.com/jkrumm/basalt-ui/commit/6ed20bdb01df2b4105bfb7936ae4296c6da674bc))
- let BasaltProvider live inside a router it does not own ([d108547](https://github.com/jkrumm/basalt-ui/commit/d108547b2c4e57adf66f5abbbc79e07ef7da7b3e))
## [2.7.3](https://github.com/jkrumm/basalt-ui/compare/v2.7.2...v2.7.3) (2026-10-15)

### Bug Fixes

- state the TableOfContents ⇄ Markdown heading-id contract where agents read ([01ff90e](https://github.com/jkrumm/basalt-ui/commit/01ff90ea6999d5615aba9be73079a05bb8962c5f))
## [2.7.2](https://github.com/jkrumm/basalt-ui/compare/v2.7.1...v2.7.2) (2026-10-15)

### Bug Fixes

- llms.txt lists component props for every subpath, one legend swatch shape ([80b1e91](https://github.com/jkrumm/basalt-ui/commit/80b1e91d372fdc063290776807bb38964cea22ea))
## [2.7.1](https://github.com/jkrumm/basalt-ui/compare/v2.7.0...v2.7.1) (2026-10-15)

### Bug Fixes

- document the form dialog and notification seams in the shipped layer ([5836d52](https://github.com/jkrumm/basalt-ui/commit/5836d52579f6d20781823fffd74e6d444084ff73))
- name the form dialog and notification seams in the commands description ([8ec0ef0](https://github.com/jkrumm/basalt-ui/commit/8ec0ef043019271f8379e72edec47209e3bff0f1))
- scope the signed swatch to the DualPanel bar and harden its tests ([c840048](https://github.com/jkrumm/basalt-ui/commit/c840048e2f6b2a125650b9bc49b8b35f40421041))
- signed bar legends get a split swatch and DataTableRowAction is exported ([6602b3c](https://github.com/jkrumm/basalt-ui/commit/6602b3c86f4d5229f98c834ea4c68e42f8a70a5d))

# [2.7.0](https://github.com/jkrumm/basalt-ui/compare/v2.6.1...v2.7.0) (2026-10-15)

### Bug Fixes

- every export named in llms.txt and d.ts headers exists, with props ([7bc783f](https://github.com/jkrumm/basalt-ui/commit/7bc783f0c19330a3e2d22ae3eec5cbbfd8e75ec6))
- make the doc-name check fail closed and test the props block ([44c0f00](https://github.com/jkrumm/basalt-ui/commit/44c0f00f08efce122bca079358ad396dc5bbc976))

### Features

- a typed per-row action seam on BasaltDataTable ([23cc77b](https://github.com/jkrumm/basalt-ui/commit/23cc77be8b2581a8142dd1325912be7568d0b89e))
- checkbox and switch bindings and typed field errors in basalt-ui/forms ([0041e51](https://github.com/jkrumm/basalt-ui/commit/0041e511d8895fb6f14c856c772aad06240e8964))
- rowActions loading, per-row names and a sharper row-action lint ([1e0fa59](https://github.com/jkrumm/basalt-ui/commit/1e0fa59f7779dd6b58185bf7cf4451c2704d47fe))
- type the checkbox binding strictly and export InputProps ([a3538ab](https://github.com/jkrumm/basalt-ui/commit/a3538abeb028f8585c93c01c1d9aa50350a6eeaf))
## [2.6.1](https://github.com/jkrumm/basalt-ui/compare/v2.6.0...v2.6.1) (2026-10-15)

### Bug Fixes

- answer DX trial 2 in the shipped layer and the trace docs ([2f6bd57](https://github.com/jkrumm/basalt-ui/commit/2f6bd5791a4023b82453b3a6cbe51140de4d9601))
- give per-bar shades their own legend swatches ([9840cd4](https://github.com/jkrumm/basalt-ui/commit/9840cd4d5ed48e9f5b11e06cbf2b34470093ffc9))

# [2.6.0](https://github.com/jkrumm/basalt-ui/compare/v2.5.0...v2.6.0) (2026-10-14)

### Bug Fixes

- answer the DX trial's page-shape and queryFn questions in the shipped layer ([a84293a](https://github.com/jkrumm/basalt-ui/commit/a84293a2c7b2e0549f86cca4e4eb0ce38d56e3de))

### Features

- bind a basalt control to a field backed by an external store ([d5f0674](https://github.com/jkrumm/basalt-ui/commit/d5f06740aeec4841da83980b49f50c05e24dbca5))
- write an externalField from its store, not a render ([5853413](https://github.com/jkrumm/basalt-ui/commit/5853413973d8e83c08567933d40a340e676d09d0))

# [2.5.0](https://github.com/jkrumm/basalt-ui/compare/v2.4.0...v2.5.0) (2026-10-14)

### Bug Fixes

- keep short-chart y labels inside only and lift ref swatch contrast ([480ca90](https://github.com/jkrumm/basalt-ui/commit/480ca90ae9ed3d7c4b9d057051bbf5308e7a871b))
- thread the short-chart label rule through composed panes ([7d56a17](https://github.com/jkrumm/basalt-ui/commit/7d56a17e6de2942a4ad7ceb385d59e40d6a4b1ff))

### Features

- carry a call-site fallback from a store field into its control ([cb8819b](https://github.com/jkrumm/basalt-ui/commit/cb8819bd36a832258616915778ab84786291fcb7))
- make withFallback the only call-site fallback ([f946e67](https://github.com/jkrumm/basalt-ui/commit/f946e6750b52543389aea55bbf44fc11b6f2368d))
- propagate the chat turn's trace context to the chat endpoint ([c321b55](https://github.com/jkrumm/basalt-ui/commit/c321b555f4f443046ec00c1eec10d2cd124c8390))
- settle a superseded turn's trace and export the trace-context types ([7aa3781](https://github.com/jkrumm/basalt-ui/commit/7aa3781e807b0c89fc0e5dd6853240596ab000ff))

# [2.4.0](https://github.com/jkrumm/basalt-ui/compare/v2.3.0...v2.4.0) (2026-10-14)

### Bug Fixes

- guard band edge rules in one place and share the tooltip row builders ([75a386b](https://github.com/jkrumm/basalt-ui/commit/75a386b677518e24fc7b13ab7c49c3469c1aaa9d))
- let the managed pre-commit pass when every staged file is lint-ignored ([dbaa6bc](https://github.com/jkrumm/basalt-ui/commit/dbaa6bce1ea0eefbecee0666ea94c656f81d5b18))

### Features

- connect a series across null rows ([3c14ed1](https://github.com/jkrumm/basalt-ui/commit/3c14ed18583710c9b742cd5fa0139c75c06beb4d))
- cursor dots for marks-drawn series and edge rules on bands ([27bb5b2](https://github.com/jkrumm/basalt-ui/commit/27bb5b228e6212f9e86737aa7868ed375fd66cda))
- dashed tooltip swatches for reference and dashed series ([5938eb8](https://github.com/jkrumm/basalt-ui/commit/5938eb859fb571a527394b157ab47614406b5444))
- let a store field take a fallback derived at the call site ([3c12371](https://github.com/jkrumm/basalt-ui/commit/3c12371536a73b45418b1f75ff3479fa4012bd23))
- reference lines name themselves in the legend ([b49ae5b](https://github.com/jkrumm/basalt-ui/commit/b49ae5bb0317aa99f02e33bcb72f5f493351ddd9))
- tooltipFormat on the DualPanel bar and top specs ([bde88fe](https://github.com/jkrumm/basalt-ui/commit/bde88fe59de3cdc931a94ed52a696cec3987ab86))

# [2.3.0](https://github.com/jkrumm/basalt-ui/compare/v2.2.0...v2.3.0) (2026-10-14)

### Bug Fixes

- accept an explicit undefined on every optional chart prop ([e65ca44](https://github.com/jkrumm/basalt-ui/commit/e65ca447c40d9e38c162e35ca2a2fb98ece43ddf))
- widen the remaining optional chart props and guard every kind ([fbdb293](https://github.com/jkrumm/basalt-ui/commit/fbdb29371ce7c355a732b8e7f03e5dfd78dcf0be))

### Features

- export chartCurve so CartesianChart marks can select a curve ([f4ed0b4](https://github.com/jkrumm/basalt-ui/commit/f4ed0b4aaa9e98f55f919ee5547842df7c57d0ae))
- zone-coloured area fill via ChartSeries.area 'zones' ([14da3a0](https://github.com/jkrumm/basalt-ui/commit/14da3a08628a644e4fa0ef2f75af35f41aabad0e))

# [2.2.0](https://github.com/jkrumm/basalt-ui/compare/v2.1.0...v2.2.0) (2026-10-14)

### Bug Fixes

- read subpath peers from the app package in a monorepo ([ca1263d](https://github.com/jkrumm/basalt-ui/commit/ca1263d04ceb41e966c0e93ef3243db4f1359bd1))
- scan the app package for dropped subpaths in a monorepo ([a4a076c](https://github.com/jkrumm/basalt-ui/commit/a4a076ceee33d70a4180c1f45eb1cbd8a43087aa))
- stride Heatmap x labels to the container class tick count ([00c93b2](https://github.com/jkrumm/basalt-ui/commit/00c93b2aa34d99e1afd67f979e1e39a9f79f3630))
- stub getBoundingClientRect on Element.prototype in the sparkline state test ([3ceeb9f](https://github.com/jkrumm/basalt-ui/commit/3ceeb9f5041978d85fbb1e696bc142bef8872402))

### Features

- export StatCardSparklineSize and allow render props in the preset ([29fcc01](https://github.com/jkrumm/basalt-ui/commit/29fcc01b6a9565aad34001a7ac2e281022cb8b1f))
- give Sparkline a state and derive it from StatCard query ([4fb9b39](https://github.com/jkrumm/basalt-ui/commit/4fb9b394105f28cec4ca7753d755cb99b6154514))
- re-export StatCardSparklineSize from the root ([2c9629d](https://github.com/jkrumm/basalt-ui/commit/2c9629d2cfe042b2ba18947f8ffdf56915ddedc8))

# [2.1.0](https://github.com/jkrumm/basalt-ui/compare/v2.0.5...v2.1.0) (2026-10-14)

### Bug Fixes

- reach folded nav groups from the collapsed rail ([9dc75b7](https://github.com/jkrumm/basalt-ui/commit/9dc75b70350aab4c58ebb2264710d8b71a03e707))

### Features

- export toAgentError from basalt-ui/agent ([8f23111](https://github.com/jkrumm/basalt-ui/commit/8f23111b7f4f9eb13c44df135138ff879da89f93))
## [2.0.5](https://github.com/jkrumm/basalt-ui/compare/v2.0.4...v2.0.5) (2026-10-14)

### Bug Fixes

- fail loudly on a missing subpath peer ([74593b1](https://github.com/jkrumm/basalt-ui/commit/74593b10672e9f294032126598765029600ad937))
## [2.0.4](https://github.com/jkrumm/basalt-ui/compare/v2.0.3...v2.0.4) (2026-10-14)

### Bug Fixes

- assert the visible strip above the sticky header, not raw row overlap ([13b5a7e](https://github.com/jkrumm/basalt-ui/commit/13b5a7e736cfdf4be2c212b9894ea0ab6b1fd41e))
- seal the sticky table header under the app bar, keep narrow columns legible ([9046f21](https://github.com/jkrumm/basalt-ui/commit/9046f2174adaef3d9d71acacc216fe4663181ef5))
## [2.0.3](https://github.com/jkrumm/basalt-ui/compare/v2.0.2...v2.0.3) (2026-10-14)

### Bug Fixes

- follow the router import in app-wiring and let CI run make check ([47b6152](https://github.com/jkrumm/basalt-ui/commit/47b61526ab3ae959c1d9e4595916782defb0454f))
- label the provider's nav commands and drop duplicate nav entries ([08ec6ee](https://github.com/jkrumm/basalt-ui/commit/08ec6eef320f1ae8e072584c48a903f672222364))
- show nav badges in the collapsed rail ([5e09ea0](https://github.com/jkrumm/basalt-ui/commit/5e09ea07f05822f853c118a19c2cf72fe593501a))
## [2.0.2](https://github.com/jkrumm/basalt-ui/compare/v2.0.1...v2.0.2) (2026-10-14)

### Bug Fixes

- keep the brand symbol out of keyof a groupTokens result ([27f44d3](https://github.com/jkrumm/basalt-ui/commit/27f44d3da50f07f9adb5b850edc86e8e388d0550))
- make doctor and sync monorepo-aware ([eafb701](https://github.com/jkrumm/basalt-ui/commit/eafb7013d07a7935b393c70553e11d2a57f01c71))
- throw a clear error for a group not built by groupTokens ([7c0dc44](https://github.com/jkrumm/basalt-ui/commit/7c0dc447e2faff22561166f66d6e449be511981c))
## [2.0.1](https://github.com/jkrumm/basalt-ui/compare/v2.0.0...v2.0.1) (2026-10-14)

### Bug Fixes

- close argo friction rows 1-3 ([41627c3](https://github.com/jkrumm/basalt-ui/commit/41627c328ad278fc303ca9317cada2d2ab5f99a4))

# [2.0.0](https://github.com/jkrumm/basalt-ui/compare/v1.41.0...v2.0.0) (2026-10-14)

### Bug Fixes

- address review of the shell nav prop ([e816a29](https://github.com/jkrumm/basalt-ui/commit/e816a29238d847eccd2a07eba5bc1cd60c98936d))
- bucket the DualPanel fill by x and route single bars via barMark ([d66b78d](https://github.com/jkrumm/basalt-ui/commit/d66b78d1ff9c21efba12038844840d72c46c1d09))
- close router and dev-helper false positives in the lint plugin ([3cc25fb](https://github.com/jkrumm/basalt-ui/commit/3cc25fbde8b0ff978ecf1d275cbf3148d22b42ef))
- close the fourth review of the agent run records ([55b304c](https://github.com/jkrumm/basalt-ui/commit/55b304cf7315172f183c477f6604204878cddee6))
- close the review of the agent runtime contract ([0f74e16](https://github.com/jkrumm/basalt-ui/commit/0f74e167bb40f116cf79350031875b62e4c12144))
- close the review of the chat stream demo ([0bf1e88](https://github.com/jkrumm/basalt-ui/commit/0bf1e88712d1116470d6f647658e6d355aad4d9c))
- close the second review of the agent run state ([526548f](https://github.com/jkrumm/basalt-ui/commit/526548f121f74a520de93ca5b96c344b140c6051))
- close the second review of the shell nav prop ([fa0827c](https://github.com/jkrumm/basalt-ui/commit/fa0827c7f498330b1d128e5ffe8f07a2aa0811aa))
- close the third review of the shell nav prop ([cde02fc](https://github.com/jkrumm/basalt-ui/commit/cde02fcd2cf7902ce42d4e79328599bd28012e12))
- count sort misses and compare against the per-run control ([6906443](https://github.com/jkrumm/basalt-ui/commit/69064435f187388324a17033f3d53f55361e036c))
- cut the server render cost of a dense DualPanel ([3b6db1f](https://github.com/jkrumm/basalt-ui/commit/3b6db1f930f512e4d56aff407b0dfb00d706d81c))
- drop the router-view-transition bullet and lower the landed budgets ([f3d9ba9](https://github.com/jkrumm/basalt-ui/commit/f3d9ba9775a5f20ec68560e12eb92353f1e6bf55))
- end every rule bullet in its tag ([608e94f](https://github.com/jkrumm/basalt-ui/commit/608e94f1421731b3f5c5099c5f8ae644ddbec889))
- export the seeded route component so lint stays quiet ([42ddc93](https://github.com/jkrumm/basalt-ui/commit/42ddc93df29d4f8d713e4bbf0949d018c54f7893))
- fail closed on router receivers, unwrap TS wrappers ([e80e101](https://github.com/jkrumm/basalt-ui/commit/e80e1012668f89920a4a4d0c9b3716173cdce5ac))
- fill the parent in matchHeight, size the Donut ring from the box law ([3f9de0b](https://github.com/jkrumm/basalt-ui/commit/3f9de0b82bd99b5d66c30544c396f5156efbbdf9))
- flush the pending table search on unmount and pin with logical insets ([0e33b78](https://github.com/jkrumm/basalt-ui/commit/0e33b78e25a533a0c73512ea9fa2ffd722854fca))
- gate the layered Mantine imports and correct the migration guidance ([08b5aba](https://github.com/jkrumm/basalt-ui/commit/08b5abaf4692cd6c7afa148dbf5a3ced1d7ee5d2))
- harden app-wiring and make the kept-lint notice follow the merge ([32412c5](https://github.com/jkrumm/basalt-ui/commit/32412c5fd88c6474508d54b69e1b6b47997278bd))
- harden doctor's upgrade checks and make init leave a stock Vite app green ([f61d3ac](https://github.com/jkrumm/basalt-ui/commit/f61d3ac76a7564e5335bab0b569c44c05c7af8b3))
- harden donut and heatmap review findings ([4f654cd](https://github.com/jkrumm/basalt-ui/commit/4f654cd331a92b7f0c288be26ee594ad616841b8))
- harden Sparkline domains and StackedArea typing ([3d80dac](https://github.com/jkrumm/basalt-ui/commit/3d80dac2c12f16d2bfffeecf4110b5082b39e460))
- harden streaming markdown against remend, shiki and mermaid failures ([1e51699](https://github.com/jkrumm/basalt-ui/commit/1e5169921cb4a1ab0ab05fd612bff526d9eb73f8))
- harden the chart demo fixtures and charts search store ([877578b](https://github.com/jkrumm/basalt-ui/commit/877578b6456598e66320e3809b52a561523ed9d8))
- harden the chart-engine boundary against traversal and require ([2404a3c](https://github.com/jkrumm/basalt-ui/commit/2404a3cdebecfa67cf9bafa48f7f4eb0f3785aa1))
- harden the keyboard lane after review ([af8a7cb](https://github.com/jkrumm/basalt-ui/commit/af8a7cbcb147cf33b528f27afa613935e819aa0a))
- harden the panel kinds after review ([580f77f](https://github.com/jkrumm/basalt-ui/commit/580f77fba11c0b29a0399a8efb7ea42cd0a80bc1))
- hold the stopped run's record while its own resolver is pending ([ed55013](https://github.com/jkrumm/basalt-ui/commit/ed5501366e8a479f15a42d73b5a66eb00d86532b))
- import the dates stylesheet after basalt's ([ea56e2a](https://github.com/jkrumm/basalt-ui/commit/ea56e2a5bc377d14793c90b1fd18b1b9b49f88de))
- keep fill gaps when thinning and gate barMark on values ([3876c8a](https://github.com/jkrumm/basalt-ui/commit/3876c8a3d5c4c70e1228e74fcd6630ab59604730))
- keep legend hit overlays off the plot ([7c6afee](https://github.com/jkrumm/basalt-ui/commit/7c6afeed18c5ec69b1d80507def708d620e72b85))
- keep the cursor session across re-renders and bare-card legends ([5fea636](https://github.com/jkrumm/basalt-ui/commit/5fea636fc05276187ee439ada7662e372deb31aa))
- keep the NaN-x fallback explicit in xScaleFor and test it ([4c639b9](https://github.com/jkrumm/basalt-ui/commit/4c639b987786866bb473db3e73f51e247e92dc01))
- keep the short-card fold and the legend hit floor on the 2.0 chart layer ([7ab3d24](https://github.com/jkrumm/basalt-ui/commit/7ab3d24565d77ec6ebd414a2697b767406e9f71a))
- make doctor's import scan literal-aware and init's tsconfig edit BOM-safe ([fad9f31](https://github.com/jkrumm/basalt-ui/commit/fad9f31949cebf8c69ba012b6a565608b78f6af0))
- make the chat recipe production-correct and compile-checked ([1d66177](https://github.com/jkrumm/basalt-ui/commit/1d661773c28db62d94a49986b4b517138b64fdcb))
- match nav items like the sidebar and stop re-raising transition rejections ([8bfceea](https://github.com/jkrumm/basalt-ui/commit/8bfceeaea5e3954ebad907cc86f8b16b90a03876))
- match nav items with the router's rules and report transition errors once ([804275e](https://github.com/jkrumm/basalt-ui/commit/804275e9983228591d84a88c295f200d88eb7ec1))
- name real radius tokens and tighten the agent-layer checks ([5065036](https://github.com/jkrumm/basalt-ui/commit/5065036e869bcc3ad0c1febe6b50e7e4aba0a908))
- name the nav label, not staticData, in the page-title guard message ([a4add08](https://github.com/jkrumm/basalt-ui/commit/a4add0807e065420712d202e99b4aac20e437962))
- never emit a curve name as path data; stack only the auto domain ([77225a0](https://github.com/jkrumm/basalt-ui/commit/77225a0d766074ef76a4969959789476c27b0245))
- paint band strip markers after every base band ([7c9860a](https://github.com/jkrumm/basalt-ui/commit/7c9860a9189ffd3c3b2b755ab69af59cacea51ff))
- pin the agent-layer budgets in tests and record the landed numbers ([fe29f4f](https://github.com/jkrumm/basalt-ui/commit/fe29f4f705a01225fae9c135d9bc47213900cdd1))
- pin the StreamStatus removal with a type guard ([26703a0](https://github.com/jkrumm/basalt-ui/commit/26703a0823db6b1bcdbaab73f09ab23363bc791a))
- report non-interactive charts as N/A in the keyboard lane ([02c7feb](https://github.com/jkrumm/basalt-ui/commit/02c7feb14dac1b521d2e1596136e4e3fcc85e0ba))
- resolve router and ai-sdk bindings by import, tighten no-dev-helper ([dbabe5d](https://github.com/jkrumm/basalt-ui/commit/dbabe5d7166677329b27cb701ad89bf638d50981))
- restore CHANGELOG.md, which is not part of this change ([65ef132](https://github.com/jkrumm/basalt-ui/commit/65ef132054df0210a9e22d5d387f521ddf11c310))
- reuse the shared scan in dropped-subpaths, spare solution roots ([01276f7](https://github.com/jkrumm/basalt-ui/commit/01276f7dd1d96feaf43574f9aec5d53e7ab248be))
- skip history in the deleted-doc drift check ([13a9933](https://github.com/jkrumm/basalt-ui/commit/13a99330829b6e1125f8539bc94c6e8399322d88))
- square Donut ring, measure fill boxes, size chart roots against collapse ([5200293](https://github.com/jkrumm/basalt-ui/commit/5200293254eacb6b5c3b72298594057de9a76766))
- stop folding a server-painted table column on hydration ([1588481](https://github.com/jkrumm/basalt-ui/commit/1588481c593887315a9505c994515a4b6cf41fc1))
- stop MirroredBars and bar Sparkline stacking one series per row ([d354913](https://github.com/jkrumm/basalt-ui/commit/d3549134d005366078c77034c51088ca45c764ff))
- stop the cold first fold variant logging two 404s ([a6f13ac](https://github.com/jkrumm/basalt-ui/commit/a6f13ac9c39475275ec0b795c9f735f3ee0b0b95))
- stop xScaleFor overflowing the stack on very long series ([b3ee019](https://github.com/jkrumm/basalt-ui/commit/b3ee0190a3aee042b63444760eef7f787dc11bb6))
- treat remend's incomplete-image sentinel like incomplete-link ([8f988d9](https://github.com/jkrumm/basalt-ui/commit/8f988d9c310822d0b48dc67626cc941ad2594b84))
- wait for settled rail geometry in the layout suite ([7489033](https://github.com/jkrumm/basalt-ui/commit/7489033d3f09d73d71451bd3df1e7f21b114f308))

### Features

- 2.0 oxlint plugin — every rule at error, dead rules retired ([e6567da](https://github.com/jkrumm/basalt-ui/commit/e6567da0d008583e2764dfd1468af8dbd3df515e))
- accept undefined on optional agent props ([18b7e1a](https://github.com/jkrumm/basalt-ui/commit/18b7e1a73cb11dffda8fc221729b443404d29db9))
- add a checked table recipe, a typed mock transport and the grid keys ([dc0fcfa](https://github.com/jkrumm/basalt-ui/commit/dc0fcfaf241550ed94c23188343d6235a87d0629))
- add donut and heatmap chart kinds ([2a07a12](https://github.com/jkrumm/basalt-ui/commit/2a07a127f672e15a6e7cc157c012ca33b6424d80))
- add make evidence with its lanes and the 1.41 and argo baselines ([0be032c](https://github.com/jkrumm/basalt-ui/commit/0be032cae7634e5589d457b9c59078e699fb45d7))
- add StackedArea and Sparkline chart kinds ([84009a7](https://github.com/jkrumm/basalt-ui/commit/84009a7f18b0ed86e6f2b04b04b32b8f15bec61e))
- add submitted status, typed errors, throttle and transport seam to agent ([0be4da9](https://github.com/jkrumm/basalt-ui/commit/0be4da97632d80030558604ef0c5bcdac488cb03))
- add the band strip chart kind ([e9a3f93](https://github.com/jkrumm/basalt-ui/commit/e9a3f932c8cf19f5a00c8ffdf03b033b26fa7213))
- add the dual-panel and mirrored-bars chart kinds ([093f0df](https://github.com/jkrumm/basalt-ui/commit/093f0df04168a1ef7d1eeb13bbe06bb5e0d5fef8))
- default useAgentThreadRuns throttle to 100 ms ([7f4a7b4](https://github.com/jkrumm/basalt-ui/commit/7f4a7b411d5a8dbe43623e2fdf331595a00eb985))
- doctor and sync carry a 1.x app to 2.0 ([a06ce32](https://github.com/jkrumm/basalt-ui/commit/a06ce32f288883fe3575187d88d9f5f78120d331))
- drop the StreamStatus export ([9346ba2](https://github.com/jkrumm/basalt-ui/commit/9346ba293863bb09aa7b65dfa87d84b93f3c5326))
- export the agent transport types ([b8f69f4](https://github.com/jkrumm/basalt-ui/commit/b8f69f4494274479e46b2cd04fa25cfecbbebd3a))
- export the nine chart kinds from basalt-ui/charts ([bf25f8a](https://github.com/jkrumm/basalt-ui/commit/bf25f8adb95880a10aa75265502368ed99ed9410))
- finish widening optional agent props ([c7e58a5](https://github.com/jkrumm/basalt-ui/commit/c7e58a531a3781f71107afb710624f43815774b8))
- fold a short chart card in CSS so its header never flips after hydration ([3ec6f1c](https://github.com/jkrumm/basalt-ui/commit/3ec6f1c36f0c32e79891b4978b01d9fe801e029c))
- gate route transitions on view-transition types support ([0e9a086](https://github.com/jkrumm/basalt-ui/commit/0e9a086da5a912715ac1e7c8813fc08b8bca0f6c))
- gate the 2.0 chart surface and drop its 1.x helpers ([a2a3274](https://github.com/jkrumm/basalt-ui/commit/a2a3274f1ec1ae481e7f409baab0b38e2fe70ed2))
- init reorders create-vite's build and keeps Route exportable ([727687b](https://github.com/jkrumm/basalt-ui/commit/727687bf6265a7574b8027ce3114a519f0881fb5))
- init seeds the router files and merges lint; doctor checks app wiring ([eb2dfad](https://github.com/jkrumm/basalt-ui/commit/eb2dfad4e43bbc1759d41b64ef0e5a0ead358a64))
- keyboard-walk lane in the evidence harness ([a059d91](https://github.com/jkrumm/basalt-ui/commit/a059d91472e233d03d0a9eef216d1bc5bce4c23b))
- let the shell take nav and derive sidebar, mobile bar and breadcrumbs ([ed7cb4a](https://github.com/jkrumm/basalt-ui/commit/ed7cb4a55fba4b98394dc6bc70c81697f5cd7781))
- playground demos for every chart kind ([c6870ee](https://github.com/jkrumm/basalt-ui/commit/c6870eec1d0a7fed2eb4430e7204faf4400863a4))
- port the playground and the evidence chart lane to TanStack Charts ([de3826d](https://github.com/jkrumm/basalt-ui/commit/de3826d6c1b83f486dcdfebad78f8af65bc4c629))
- rebuild the chart layer on TanStack Charts ([35b074b](https://github.com/jkrumm/basalt-ui/commit/35b074b5bb639299f425e09328cb1084db3eb7c1))
- replace the visx lint rules with the chart-engine boundary ([3b98b8a](https://github.com/jkrumm/basalt-ui/commit/3b98b8aa6804b2ad878230584db0f3d3cafc61b7))
- rewrite the shipped agent layer so every instruction cites its enforcement ([ec19200](https://github.com/jkrumm/basalt-ui/commit/ec19200e2e997f5757f15ecc7fd078f786603acb))
- route view transitions through the router ([157aed4](https://github.com/jkrumm/basalt-ui/commit/157aed47628ccd07a89404fe7e2bebc08236e9c5))
- ship basalt-ui 2.0 as the one sanctioned major ([86f675f](https://github.com/jkrumm/basalt-ui/commit/86f675f321926ae48ad0e7a175393a1f11316485))
- ship the main.tsx seed as an agent template ([cb25139](https://github.com/jkrumm/basalt-ui/commit/cb2513934ba7f42be60dc2ec1407e8b7882282dd))
- size charts in CSS so hydration shifts nothing ([d944163](https://github.com/jkrumm/basalt-ui/commit/d944163c85a58728fbeb7af6b80c80fc25a39988))
- styles.css carries every Mantine layer the provider mounts ([e47e6e1](https://github.com/jkrumm/basalt-ui/commit/e47e6e1c96ad1ca506ac2171d04ff8443f15818f))
- view transition on aside fold, CSS theme-toggle, reduced motion ([9b9e06f](https://github.com/jkrumm/basalt-ui/commit/9b9e06f33a95e47ebdfd8a3fbb9d2da455e6c062))
- wire chat, routes and subpath peers into the shipped agent layer ([f5c3b7d](https://github.com/jkrumm/basalt-ui/commit/f5c3b7dc87fa34a93273533ab577ea34106436a9))

### BREAKING CHANGES

- the 1.x surface is removed or moved. See
  packages/basalt-ui/MIGRATING.md § 2.0.0 for every row.

# [1.41.0](https://github.com/jkrumm/basalt-ui/compare/v1.40.3...v1.41.0) (2026-10-10)

### Bug Fixes

- refuse a bad block before any write, and never crash on sameFile ([e98edb5](https://github.com/jkrumm/basalt-ui/commit/e98edb57d9983838bb0d17adb4ba1f0379f32af8))
- report malformed or conflicting blocks, warn on a shadowing CLAUDE.md ([61c32de](https://github.com/jkrumm/basalt-ui/commit/61c32de15dc6cc1379ceda220e6b551eb54da572))

### Features

- place the managed block in AGENTS.md and migrate it out of CLAUDE.md ([ce26af8](https://github.com/jkrumm/basalt-ui/commit/ce26af8a4df0bad33f94a3d697b58c1c7e94f73c))
## [1.40.3](https://github.com/jkrumm/basalt-ui/compare/v1.40.2...v1.40.3) (2026-10-05)

### Bug Fixes

- chart cursor slider always carries aria-valuenow ([e1bce15](https://github.com/jkrumm/basalt-ui/commit/e1bce15e7b280a4f203bb05173d4478c0a64c7f3))
- light-scheme text, links, errors and badges clear WCAG AA ([bfa4c0e](https://github.com/jkrumm/basalt-ui/commit/bfa4c0e329138daa0f6ffe7d6a9678644a1b0440))
- shortcut display uses platform glyphs and Title-case words for named keys ([77733e9](https://github.com/jkrumm/basalt-ui/commit/77733e916892138b42b398188f85dae234877181))
## [1.40.2](https://github.com/jkrumm/basalt-ui/compare/v1.40.1...v1.40.2) (2026-10-05)

### Bug Fixes

- sidebar footer rows sit on the nav row's height and 1px pitch ([bbd5c66](https://github.com/jkrumm/basalt-ui/commit/bbd5c66a223af61888df28cca837b89ef95181b1))
## [1.40.1](https://github.com/jkrumm/basalt-ui/compare/v1.40.0...v1.40.1) (2026-10-05)

### Bug Fixes

- lift the selected segment above the track in dark mode ([a8315a9](https://github.com/jkrumm/basalt-ui/commit/a8315a90b9b067470f9d6ae3a0005117e713934b))

# [1.40.0](https://github.com/jkrumm/basalt-ui/compare/v1.39.0...v1.40.0) (2026-10-05)

### Bug Fixes

- raised segmented indicator, nav-row geometry for the sidebar account row ([d800ea1](https://github.com/jkrumm/basalt-ui/commit/d800ea1dad17091aa558c05d33117adc7cf31310))

### Features

- createBasaltTheme inputs option for desktop-sized inputs ([51a3d7f](https://github.com/jkrumm/basalt-ui/commit/51a3d7f023a5379c9c55f226c1671d83e732ea59))

# [1.39.0](https://github.com/jkrumm/basalt-ui/compare/v1.38.1...v1.39.0) (2026-10-04)

### Features

- add BasaltShell headerHeight for a deliberate, consumer-set header row ([3561361](https://github.com/jkrumm/basalt-ui/commit/3561361279664d3ee51d245586331e057dd62844))
- remove the deprecated forms layout and useForm re-exports ([9e8b8c6](https://github.com/jkrumm/basalt-ui/commit/9e8b8c69241ea33d8bdf47532358166a809eb4ce))
## [1.38.1](https://github.com/jkrumm/basalt-ui/compare/v1.38.0...v1.38.1) (2026-10-04)

### Bug Fixes

- take the page content inset one step down, 20/12 to 16/8 from sm up ([cf61c05](https://github.com/jkrumm/basalt-ui/commit/cf61c05410df114d5c6182ed4a8c5ed38b308a56))

# [1.38.0](https://github.com/jkrumm/basalt-ui/compare/v1.37.1...v1.38.0) (2026-10-04)

### Bug Fixes

- inset the sidebar footer and seat the rail first icon like the expanded row ([7d9e980](https://github.com/jkrumm/basalt-ui/commit/7d9e980b9c1d6cd062e0d8f43a4800f7002b174d))
- re-date the forms layout deprecations to 1.39.0 ([fe9e785](https://github.com/jkrumm/basalt-ui/commit/fe9e785439c8404dfe09bdcecb774db758123026))

### Features

- add --basalt-shell-lead-inset for a native title bar over the header lead ([980c2ff](https://github.com/jkrumm/basalt-ui/commit/980c2ff707a39ec150b64d27780b3ceecb98b922))
## [1.37.1](https://github.com/jkrumm/basalt-ui/compare/v1.37.0...v1.37.1) (2026-10-02)

### Bug Fixes

- stop the measured fold folding a row that fits to the sub-pixel ([67aebae](https://github.com/jkrumm/basalt-ui/commit/67aebae33ee966acca555fc98cb609df33a81a6c))

# [1.37.0](https://github.com/jkrumm/basalt-ui/compare/v1.36.1...v1.37.0) (2026-10-02)

### Bug Fixes

- give the widget info glyph a real 24px target (WCAG 2.5.8) ([70451f8](https://github.com/jkrumm/basalt-ui/commit/70451f8cb24fbf4eb1dcec8dc32575dc5fd9b4a9))
- re-date the forms layout deprecations to 1.38.0 ([da1a4a1](https://github.com/jkrumm/basalt-ui/commit/da1a4a146f7ad8467819b953895f7e837c06fd4f))

### Features

- let a settings menu entry render as the router link ([55d4023](https://github.com/jkrumm/basalt-ui/commit/55d402360347cf74703530bd843b0c2eae765f6b))
## [1.36.1](https://github.com/jkrumm/basalt-ui/compare/v1.36.0...v1.36.1) (2026-10-01)

### Bug Fixes

- release an unauthored MIGRATING section as nothing-to-migrate ([f02a5d9](https://github.com/jkrumm/basalt-ui/commit/f02a5d9b9909b0d226470e8ed8bcfb27c7452f01))

# [1.36.0](https://github.com/jkrumm/basalt-ui/compare/v1.35.0...v1.36.0) (2026-10-01)

### Features

- export useCoarsePointer from the root barrel ([060764f](https://github.com/jkrumm/basalt-ui/commit/060764fb75169148a0beb3913d2f6d457d2c3cf0))
- move the form layout to basalt-ui/controls ([18f9eec](https://github.com/jkrumm/basalt-ui/commit/18f9eecfbac4e27c13ace023257f61ce27ab656e))
- promote unknown-vx-token to error ([0ac5008](https://github.com/jkrumm/basalt-ui/commit/0ac5008d86b1b1f5a4a9dbec82335452837c3d1c))

# [1.35.0](https://github.com/jkrumm/basalt-ui/compare/v1.34.1...v1.35.0) (2026-10-01)

### Bug Fixes

- extend the unknown-vx-token grace one minor to 1.36.0 ([a618388](https://github.com/jkrumm/basalt-ui/commit/a618388e27ea1fc650b592f75f70a753946b55a7))
- judge raw-selection-control by host-tag nesting, not a 12-line window ([98724ad](https://github.com/jkrumm/basalt-ui/commit/98724ad2d1c46cbced5aef8d834f9f6c26cf81c4))
- name the signed-out sidebar account row in the collapsed rail ([9e4ccad](https://github.com/jkrumm/basalt-ui/commit/9e4ccadf04b759ce58501cc146ee808f4c0bb449))

### Features

- keep a custom sidebar block in the collapsed rail and the mobile drawer ([136481c](https://github.com/jkrumm/basalt-ui/commit/136481cb6485543c9bdd4b386590c5080ed14c3c))
- let a settings entry be the current page, not only a checked selection ([1da042c](https://github.com/jkrumm/basalt-ui/commit/1da042ce10855e6d6cc364b94358220be2064c4d))
## [1.34.1](https://github.com/jkrumm/basalt-ui/compare/v1.34.0...v1.34.1) (2026-10-01)

### Bug Fixes

- count the oxlint lane as wired only when an oxlint binary resolves ([013c496](https://github.com/jkrumm/basalt-ui/commit/013c496d84b17d9f2715e94e49e4c7d2de50d8fc))

# [1.34.0](https://github.com/jkrumm/basalt-ui/compare/v1.33.0...v1.34.0) (2026-10-01)

### Bug Fixes

- --merge-lint replaces a guards-only extends instead of stacking it ([b2e551b](https://github.com/jkrumm/basalt-ui/commit/b2e551bc1dc431a457f58db2f8727c5f2546a9f2))
- card-with-border remedy names its card-inset half ([1edfae7](https://github.com/jkrumm/basalt-ui/commit/1edfae79a0366d0f6c4618a7bd07d8c2370a1753))
- derive basalt's --vx-* families from every emitted name ([07ea183](https://github.com/jkrumm/basalt-ui/commit/07ea1834f4cfc14979bb81e4cd2afc5849f28712))
- dev-gate the basalt-family ref warning and pin its version ([23396df](https://github.com/jkrumm/basalt-ui/commit/23396df7d4fbb1f7b16f0d2f192c07485b6a4e47))
- give icon-less nav items a first-letter glyph and a name in the rail ([9095f15](https://github.com/jkrumm/basalt-ui/commit/9095f157d1652316f03e2ff1668faddb406a34ef))
- name an icon-less row by aria-label only in the collapsed rail ([bc13e09](https://github.com/jkrumm/basalt-ui/commit/bc13e09ff3c12e56be98c5353cf95c5925463ff9))
- never autofix a removed deprecation row ([0534a28](https://github.com/jkrumm/basalt-ui/commit/0534a287da5252b8699b9bd4eb5ec36c1279b1b9))
- refuse a release that reaches a deprecation's removeIn while it still ships ([eb55145](https://github.com/jkrumm/basalt-ui/commit/eb5514507011e9b9fdb7f1a23e335bc1c478c3aa))
- restore check-grace's singular 'grace entry' in the clear line ([6fca61c](https://github.com/jkrumm/basalt-ui/commit/6fca61cb5ec1dae71b1f8b9661817a17919ca9b5))
- take the rail glyph from a real grapheme via Intl.Segmenter ([ff4e396](https://github.com/jkrumm/basalt-ui/commit/ff4e39637f12cddb8817cd4be9367bb63f0ab5fc))
- treat a false icon as absent and expose a label-only glyph helper ([323ddbb](https://github.com/jkrumm/basalt-ui/commit/323ddbb0dc28c41b54c1c33271eb7d6a348ab1bd))

### Features

- check-theme names an unwired AST lane ([91472ef](https://github.com/jkrumm/basalt-ui/commit/91472efbf87b336716c1871392878e648b355cd0))
- judge every unemitted name inside a basalt-owned --vx-* family ([4864a9d](https://github.com/jkrumm/basalt-ui/commit/4864a9d78a0a0ef95d1f6caee85043b0d64c75ea))
- remove useBreakpoint, overdue since 1.33.0 ([d68f538](https://github.com/jkrumm/basalt-ui/commit/d68f538dde34acecda481f567c17ade5a86074d4))
- ship a guards-only oxlint preset, configs/oxlint-basalt.json ([f96d150](https://github.com/jkrumm/basalt-ui/commit/f96d15097aabf5461b524270eb5ce523928bfab5))
- ship CONTAINER_KEYS for SimpleGrid type="container" keys ([acb5933](https://github.com/jkrumm/basalt-ui/commit/acb5933cf407cfb203819ad09bb7cf0315f73e79))

# [1.33.0](https://github.com/jkrumm/basalt-ui/compare/v1.32.1...v1.33.0) (2026-10-01)

### Bug Fixes

- audit-allows asks oxlint about dual-lane and mixed waivers ([9e0a3d5](https://github.com/jkrumm/basalt-ui/commit/9e0a3d5a43cd9e27625801dd28c3360975f155ed))
- audit-allows probes bare line-scope waivers through oxlint ([b5d53f9](https://github.com/jkrumm/basalt-ui/commit/b5d53f9c8e3ac1712e455dd0fd7310d88358104f))
- break the audit-allows → index → check-theme → audit-allows cycle ([98d746c](https://github.com/jkrumm/basalt-ui/commit/98d746cd13e36b7cbf5fa809e120c91cd9d23c53))
- count only real declaration positions as a local --vx declaration ([4b5b723](https://github.com/jkrumm/basalt-ui/commit/4b5b723c994c6f6c2b01612f5a303649881f3cc2))
- gate the lab store on the dotted NODE_ENV form, record the fold matrix ([7d336b5](https://github.com/jkrumm/basalt-ui/commit/7d336b5209aa7be846ba11faa935e31e5aa8f795))
- gen-vx-names reads CSS declarations in ts/tsx and says what QUOTED admits ([238cdb9](https://github.com/jkrumm/basalt-ui/commit/238cdb9fb887b6b703e61c684d0c657d3a9a6a5c))
- harden the provider-only budget's build, dist and externals handling ([8a20d0f](https://github.com/jkrumm/basalt-ui/commit/8a20d0f49784e496b7db9634a2ac83f97c01903d))
- judge a resets write against the URL at navigate time, not the render ([74a6dc7](https://github.com/jkrumm/basalt-ui/commit/74a6dc762965e470525e9aabe14e9f5e0972b07b))
- judge only the vx names basalt claims — removed names and bare roots ([bf15dab](https://github.com/jkrumm/basalt-ui/commit/bf15dab0704858022ec2c157b74e8183dda71586))
- keep the page when clear() leaves a field where it was ([2a6b40f](https://github.com/jkrumm/basalt-ui/commit/2a6b40faebb38011b2203b10382411c97fb6d551))
- keep the page when Reset all moves no field ([c12d01a](https://github.com/jkrumm/basalt-ui/commit/c12d01ae7fa998f569369b3fb347bc941c56cf6c))
- print a failed provider-only build as a budget row, not a stack ([66361ef](https://github.com/jkrumm/basalt-ui/commit/66361ef1a41019b6f096e33ffc0d13d28913e639))
- resolve the CONTAINER_GRID_BREAKPOINTS trust through the scope manager ([26f664b](https://github.com/jkrumm/basalt-ui/commit/26f664b6c5af662ce89f09ff1d839fd8fc34830e))
- see a --vx reference a formatter wrapped across lines ([ba469b1](https://github.com/jkrumm/basalt-ui/commit/ba469b12cc7513d90fbc5171e570cfacc83312bf))
- stop NumberFilter's Clear from committing the draft on its way ([04e3156](https://github.com/jkrumm/basalt-ui/commit/04e315682571ad9cca24cadd451accce0a312134))
- trust CONTAINER_GRID_BREAKPOINTS read off a namespace import ([cc15f76](https://github.com/jkrumm/basalt-ui/commit/cc15f760fbcafa041404b750f1e588c712108745))
- word the bare-waiver oxlint verdict by what it waives, not a fake id ([3b5e3b2](https://github.com/jkrumm/basalt-ui/commit/3b5e3b2757b0ff7b875dc1a337f4a8137e8c4bc3))

### Features

- add clearable to NumberFilter for parity with SelectFilter ([a46d805](https://github.com/jkrumm/basalt-ui/commit/a46d805f97c1b60b93017ade2f6edb5a293fd302))
- add resets to createSearchStore for sibling params like page ([e809fd7](https://github.com/jkrumm/basalt-ui/commit/e809fd78e0b397f1ea52bb860b68bda5353c4943))
- promote the C1 and breakpoint twin pairs to error ([d49a5e2](https://github.com/jkrumm/basalt-ui/commit/d49a5e22b4f678f82f2377485f15ce6bc65c1be6))
- report removed and misspelled --vx-* names as unknown-vx-token ([6405f1a](https://github.com/jkrumm/basalt-ui/commit/6405f1af265cb7659026c1806bead121a22253f6))
- ship CONTAINER_GRID_BREAKPOINTS and let raw-breakpoint trust it ([4e3addb](https://github.com/jkrumm/basalt-ui/commit/4e3addbf50d1d358d8037389ad679d434ba00d98))

### Performance Improvements

- budget the provider-only first paint in check-budgets ([d36bed2](https://github.com/jkrumm/basalt-ui/commit/d36bed2c9c898490fddde0de126a36541ee25860))
- fold every dev-only gate out of production bundles ([25f94b7](https://github.com/jkrumm/basalt-ui/commit/25f94b79e81b045c05fe5eefb9479edebe195c43))
- keep the theme lab's store out of production first paint ([4e7512b](https://github.com/jkrumm/basalt-ui/commit/4e7512b41846e54fbb3d196ec157435c03b1c582))
## [1.32.1](https://github.com/jkrumm/basalt-ui/compare/v1.32.0...v1.32.1) (2026-09-30)

### Bug Fixes

- align guard lanes on FormRow/FormGroup, drop basalt-main ([17e673d](https://github.com/jkrumm/basalt-ui/commit/17e673d421c3e2f93be01c2b8d24e10e56d5b71c))
- bottom-align FormGroup's row direction so a trailing button isn't stretched ([e5ca2ab](https://github.com/jkrumm/basalt-ui/commit/e5ca2ab5e433e4e3ef15f505913c672b4912f0e9))
- export the size- and container-class tables from basalt-ui/tokens ([14fb784](https://github.com/jkrumm/basalt-ui/commit/14fb784586c3348a3647280e74ea905b2df0091b))
- point every § Unreleased reference at the section the release names ([bc17710](https://github.com/jkrumm/basalt-ui/commit/bc1771001048f2883607d6917e6f94cc397865be))
- resolve consts before unwrapping raw-breakpoint conditionals ([4f9cc79](https://github.com/jkrumm/basalt-ui/commit/4f9cc7912ae0805eb5e574f8ed8a8f9c068e0ddf))

# [1.32.0](https://github.com/jkrumm/basalt-ui/compare/v1.31.0...v1.32.0) (2026-09-30)

### Bug Fixes

- build BasaltDataTable cards only in card mode, guard the routed-prop lookup ([4024e83](https://github.com/jkrumm/basalt-ui/commit/4024e8333c83cb4808507929f47246209e67a00a))
- exempt a container Grid only when its breakpoints map resolves ([d6d9bda](https://github.com/jkrumm/basalt-ui/commit/d6d9bdaa7eb693a01166d121fdc5bb95002bb09d))
- honour maxHeight in BasaltDataTable's card projection ([3b59a2f](https://github.com/jkrumm/basalt-ui/commit/3b59a2f5304969e0dcadfa77b1ff375fd0f1d048))
- key StatGroup and WidgetGrid on the container-class law ([db6e130](https://github.com/jkrumm/basalt-ui/commit/db6e130d050d562926fce63e7f1a5e3d0aeb45f8))
- move raw-media-query's promotion to 1.33.0 with its AST twin ([ac2641c](https://github.com/jkrumm/basalt-ui/commit/ac2641c4ac1fcb42b2381758ae9a2b20809ce630))
- move useBreakpoint's removal to 1.33.0 and correct its replacement ([a2c356b](https://github.com/jkrumm/basalt-ui/commit/a2c356bd1979960b8b9fc26eb8341cc84d3e88ee))
- narrow the container-grid exemption to the props Mantine routes ([d547022](https://github.com/jkrumm/basalt-ui/commit/d5470226008984fba39849062c0ee0abbac178cc))
- prune ignored dirs during the doc-drift repo walk instead of after it ([a4647dc](https://github.com/jkrumm/basalt-ui/commit/a4647dcd380f74f7ac73989fa6857d2041d16a23))
- read only width clauses when judging a shell/ media query ([3f14b7f](https://github.com/jkrumm/basalt-ui/commit/3f14b7f342c64c9f2b7b1b04887930f37f695f01))
- say legend.maxRows changed unit in its deprecation warning ([29ad3a5](https://github.com/jkrumm/basalt-ui/commit/29ad3a5183648a0edc71250b22a996fa818edfb8))
- stop warning legend-slot contention on a same-commit owner hand-off ([af18cfa](https://github.com/jkrumm/basalt-ui/commit/af18cfad7c3d9747a7cc6c0a117db34bbb8cd531))

### Features

- give basalt/raw-breakpoint a reachable container-grid answer ([2bf4a22](https://github.com/jkrumm/basalt-ui/commit/2bf4a2256fff9b08adcd6c3716b92993b4fdb40a))
- project BasaltDataTable rows as cards on the table's own width ([f201b2a](https://github.com/jkrumm/basalt-ui/commit/f201b2ac81726fc47b2adb5660fd42ce2c881b3e))

# [1.31.0](https://github.com/jkrumm/basalt-ui/compare/v1.30.2...v1.31.0) (2026-09-28)

### Bug Fixes

- card and legend correctness — hysteresis, dots fit, slot ownership ([890658f](https://github.com/jkrumm/basalt-ui/commit/890658fc6ac5d2ffac1e04b79f6ec8d33f73e583))
- close responsive-guard gaps and dedupe measured-fold/hit-floor internals ([d37d9c2](https://github.com/jkrumm/basalt-ui/commit/d37d9c29151a65ffc83a9cce9344e602b223bfce))
- economise chart axis space with a shared y-placement ladder ([05562c7](https://github.com/jkrumm/basalt-ui/commit/05562c748bff5b6f2bf62b020e6d112463e615d1))
- give the plot its space — inside-y floor, wrap law, height clamp ([16e3e18](https://github.com/jkrumm/basalt-ui/commit/16e3e189c62170151d72014000140726c94a2204))
- keep a committed chart pin through a cancelled second press ([53e0264](https://github.com/jkrumm/basalt-ui/commit/53e0264343ffd2c06fe666bc916d6159c28ab16d))
- make chart touch presses provisional and dismiss on scroll ([c0ee0ae](https://github.com/jkrumm/basalt-ui/commit/c0ee0ae17cb6ecaf91183107b26c7f35a026b83f))
- resolve the pre-release review findings ([a33b6dd](https://github.com/jkrumm/basalt-ui/commit/a33b6ddd58519912698f3dc5b7a6a2c7ff5adf92))
- thin rotated x labels by projected width, default charts to regular ([105b12d](https://github.com/jkrumm/basalt-ui/commit/105b12d36900846212c7cf91eb6361fe4a554ae5))
- touch floors, filter hit gap, form-row container width, composer padding ([a12f230](https://github.com/jkrumm/basalt-ui/commit/a12f230963270a8785070b6711768204548fe02d))

### Features

- adopt the pointer-tier hit area, gate hover reveals, sheet the modal ([3a63850](https://github.com/jkrumm/basalt-ui/commit/3a63850b489190927d221eaea62d67dd1a8d1f62))
- drop the dead chart-tier API and consolidate media-query hooks ([b255dcf](https://github.com/jkrumm/basalt-ui/commit/b255dcf5d408b34bec76a4b6a9e5da712e27fa52))
- fit chart legends by measured width, fold donut and label line ends ([5f0c5bd](https://github.com/jkrumm/basalt-ui/commit/5f0c5bd16cd3abd0b7772da991321ceaff8a1477))
- fold chart-card headers by height, not width alone ([9d7fc88](https://github.com/jkrumm/basalt-ui/commit/9d7fc889c5981b08db8bd47908a6598c94a55999))
- fold DataTable columns, warn short rows, sheet the TOC, pin composer keys ([f3bd775](https://github.com/jkrumm/basalt-ui/commit/f3bd775a57411bcb42a0ff49cfc3ae3a80d5a162))
- fold short-card chart legends to dots, ship the raw-breakpoint guards ([2557d9d](https://github.com/jkrumm/basalt-ui/commit/2557d9dc88438cbb88e0b7a90c572c69dd79c827))
- key card chrome on the card's own width ([aa407b8](https://github.com/jkrumm/basalt-ui/commit/aa407b866a0d9b343ce5b48f2b3c8f2b60341888))
- pin chart tooltips on tap, add keyboard parity to donut and heatmap ([a9cc50a](https://github.com/jkrumm/basalt-ui/commit/a9cc50aa6dd0626e3d312eba068cf95bbf50817b))
- resolve chart layout from the container class, height from width ([ae9632c](https://github.com/jkrumm/basalt-ui/commit/ae9632c010f58c02f49659cec1343bb8c1e23540))
- size-class shell docking, measured page-bar fold and toast bottom inset ([1fd619d](https://github.com/jkrumm/basalt-ui/commit/1fd619db7f58d81b60b20832b6353968b957c905))
- spend compact-width axes on the plot, not the gutters ([b0d5b49](https://github.com/jkrumm/basalt-ui/commit/b0d5b49f442a471f1a53b2fb57c90144efb66095))
- three-axis responsive foundations and --vx-hit ([6609ec1](https://github.com/jkrumm/basalt-ui/commit/6609ec1d62d189184dd512c12334963fb8fe0b84))
## [1.30.2](https://github.com/jkrumm/basalt-ui/compare/v1.30.1...v1.30.2) (2026-09-09)

### Bug Fixes

- stop legendWins collapsing a self-measured fill frame to no plot ([07f0fcd](https://github.com/jkrumm/basalt-ui/commit/07f0fcd65df5047caec1ce09aaaf7f05958e58ad))
## [1.30.1](https://github.com/jkrumm/basalt-ui/compare/v1.30.0...v1.30.1) (2026-09-09)

### Bug Fixes

- automate MIGRATING's release rename, and correct what 1.30.0 published ([e8b03fa](https://github.com/jkrumm/basalt-ui/commit/e8b03fa35cb02fc7358933b9168d5a4c7506c92e))
- make the responsive chart height reachable and the legend cap honoured ([5ab5bad](https://github.com/jkrumm/basalt-ui/commit/5ab5badbbbb4d2ed7962313b467e699f33f17554))

# [1.30.0](https://github.com/jkrumm/basalt-ui/compare/v1.29.2...v1.30.0) (2026-09-09)

### Features

- mount the aside on the dashboard and make the playground phone-honest ([d72914b](https://github.com/jkrumm/basalt-ui/commit/d72914b41ee4cd1f98ea51af15666e5c0f764ec9))
- promote four guard rules to error, extend the C1 pair to 1.31.0 ([121f8d2](https://github.com/jkrumm/basalt-ui/commit/121f8d29859cfbe89a8413ee9e8e1ae1c81443a9))
- rebuild the shell chrome for phones, gutters and container columns ([0f63581](https://github.com/jkrumm/basalt-ui/commit/0f63581ef9d86a3ff3c69c7bed7c4d456156c8b5))
## [1.29.2](https://github.com/jkrumm/basalt-ui/compare/v1.29.1...v1.29.2) (2026-09-03)

### Bug Fixes

- distribute unwrap's NonNullable over Eden's union response shape ([d46bc00](https://github.com/jkrumm/basalt-ui/commit/d46bc00ae46fcbe76e0b89516140735b1f3295fb))
## [1.29.1](https://github.com/jkrumm/basalt-ui/compare/v1.29.0...v1.29.1) (2026-09-03)

### Bug Fixes

- collapse unwrap's two overloads into one conditional generic ([80152d7](https://github.com/jkrumm/basalt-ui/commit/80152d7d8030ce3455d8ba4f314e6aa59a88feab))
- let BasaltDevDock's router prop accept a real TanStack Router ([955cdfc](https://github.com/jkrumm/basalt-ui/commit/955cdfca02d28e04e4665e652f1b0a53eb92cdfb))
- make chart-missing-aria-label's tag scan brace-depth aware ([0d6c122](https://github.com/jkrumm/basalt-ui/commit/0d6c12239e99dc26b15d202050810c7788317acf))
- retire basalt/query-dual-import — its premise is unreachable post-C1 ([372bc1f](https://github.com/jkrumm/basalt-ui/commit/372bc1fa9a32008a1cde2f13e0a2f826262cbe39))

# [1.29.0](https://github.com/jkrumm/basalt-ui/compare/v1.28.0...v1.29.0) (2026-09-02)

### Bug Fixes

- record every 1.29.0 removal, retire the dead notifications rule, tickValues ([21a6c28](https://github.com/jkrumm/basalt-ui/commit/21a6c287ad020e50dad7004135e1695bce58e2d6))

### Features

- a format module, chart states by flag, useBreakpoint, command handles ([dbf38f7](https://github.com/jkrumm/basalt-ui/commit/dbf38f79d01a2333181cf3f490f66ae8cd0dffbf))
- transport message ids, onError and hydrated resume in the agent layer ([a30959e](https://github.com/jkrumm/basalt-ui/commit/a30959ef81eac0f555e0ad06e6fe68366cb358a8))

# [1.28.0](https://github.com/jkrumm/basalt-ui/compare/v1.27.0...v1.28.0) (2026-09-02)

### Bug Fixes

- confirm settles on a throw, drafts flush on unmount, panel labels click ([fb4e9e7](https://github.com/jkrumm/basalt-ui/commit/fb4e9e7c865d364d6946d8d1cf65e7df19d2d22b))
- forward every WidgetHeader prop a Section accepts ([39dd9af](https://github.com/jkrumm/basalt-ui/commit/39dd9afcffe08ef01ce7a69e5868cb2cca92eb01))
- give PageBar row 2 a declared two-line phone form ([be8dbef](https://github.com/jkrumm/basalt-ui/commit/be8dbef7cea3d26bfeb1178685bba8bd56fd5747))
- give the two CBBI distribution charts distinct chart ids ([0e76faf](https://github.com/jkrumm/basalt-ui/commit/0e76fafb984cae9a14af90cfa05f9899683a8eeb))
- import the cbbi query types through basalt-ui/query ([ccf5738](https://github.com/jkrumm/basalt-ui/commit/ccf57386e31d6e26009e25c7501fad6cf0c2107f))
- keep the mobile nav bar at its 48px touch floor under the seam ([6daa174](https://github.com/jkrumm/basalt-ui/commit/6daa1741a8d460e38dbdae80f4a9f96797ea9866))
- keep the sticky table header at the scroller's top edge ([2ef7472](https://github.com/jkrumm/basalt-ui/commit/2ef7472f48f45eef0d730d25e7285a5443ad5352))
- mount the aside panel's children once on the phone path ([badb691](https://github.com/jkrumm/basalt-ui/commit/badb6914d6dcd0830b2612d4384efeaab36c37a2))
- raw-size-literal was inert in its own test fixture ([e547eee](https://github.com/jkrumm/basalt-ui/commit/e547eee7eb8805badd47ba577006a800ec278838))
- widget header actions wrap at phone width, notification center fills ([a90fe7e](https://github.com/jkrumm/basalt-ui/commit/a90fe7e4a214c18fc452c7e1bc5e81d344c047bf))

### Features

- a data table contains itself horizontally ([3147d3b](https://github.com/jkrumm/basalt-ui/commit/3147d3be8cebddce6e758d92ceea741982f8d1e9))
- a form layer on top of the @mantine/form adapter ([99d56b7](https://github.com/jkrumm/basalt-ui/commit/99d56b7020a3285a5f76ae0ed6877c33de04567d))
- a phone tier, step curves, a format law and states in the chart layer ([d506292](https://github.com/jkrumm/basalt-ui/commit/d506292c29c190810125c33efdd0978977033118))
- a real log axis on CartesianChart with 1-2-5 ticks ([eb6fd91](https://github.com/jkrumm/basalt-ui/commit/eb6fd91f60e26b983755aa20294a87a7affa7b5b))
- a widget grid, a stat group, a query-aware stat card and header slices ([ea7d712](https://github.com/jkrumm/basalt-ui/commit/ea7d7120231dcfb67f52b108a88c32ad6ede6c11))
- accent-tinted active nav rows so hover cannot impersonate them ([25021d9](https://github.com/jkrumm/basalt-ui/commit/25021d9517f4ea017bd33a3de39d24a41caafdba))
- add the CBBI live-data evidence page to the playground ([b8fe541](https://github.com/jkrumm/basalt-ui/commit/b8fe541a6efb644f11f4f4b729801ccb3f103062))
- add the PageAside shell region ([feb8c3a](https://github.com/jkrumm/basalt-ui/commit/feb8c3a575590bfd462be2c20c96e47acb7d4bf6))
- delta polarity on WidgetHeader and a group tier inside the aside ([2b2083d](https://github.com/jkrumm/basalt-ui/commit/2b2083dbc98695aeb48c09398fde01280d32ee8b))
- diagnose, preset and advise in the CBBI aside ([bc9e651](https://github.com/jkrumm/basalt-ui/commit/bc9e651f18491782e410bf8619ccabdfe1e9fd3a))
- drop test files from the tarball and add a package.json export ([022e0c0](https://github.com/jkrumm/basalt-ui/commit/022e0c04f9f45e4f3e48e85d9d28c80df297a07f))
- every component takes className and style; misuse throws a named error ([21a9a9a](https://github.com/jkrumm/basalt-ui/commit/21a9a9ad650d035a742438ae30ec1c2fc785f5bf))
- fit-checked choice tracks and panel rows in the phone sheet ([2ac8ef1](https://github.com/jkrumm/basalt-ui/commit/2ac8ef1c78391321c2fe432f5e002aaf64deaba5))
- form rows are control homes and a rule catches the missing field key ([b63b1b5](https://github.com/jkrumm/basalt-ui/commit/b63b1b5659d454aa1e8e9ef972affb4da097a925))
- guard bound controls outside a home and teach the agent the aside ([c4935ce](https://github.com/jkrumm/basalt-ui/commit/c4935ce82e9d7d53246230027c558543d809dccf))
- guard the wiring doctrines and give deprecations a lifecycle ([f8b4ce6](https://github.com/jkrumm/basalt-ui/commit/f8b4ce699c726c93929b10337ba05ff7b10c9a1e))
- header above the sidebar and main as the shell scrollport ([9a9499c](https://github.com/jkrumm/basalt-ui/commit/9a9499c062121456a3e9d2b7bae3946a8d7bb763))
- let SliderControl compose its readout and carry an end control ([b8f560b](https://github.com/jkrumm/basalt-ui/commit/b8f560b26310e0855f26df752a92d6ffb88aff5a))
- let the CBBI page fold price and confidence into one dual-axis chart ([3d6da25](https://github.com/jkrumm/basalt-ui/commit/3d6da2583c22b26e697b06bfcabc72b89b0068fb))
- measured rotated-label margins, heatmap thinning and a live legend rollup ([57153f7](https://github.com/jkrumm/basalt-ui/commit/57153f72d546655b2f83e54b1073f090169e1291))
- more-sheet rows share the sidebar's density and keep a gutter ([8ea3afd](https://github.com/jkrumm/basalt-ui/commit/8ea3afd8996da55574b9b88f40318d9a5e3d25e9))
- notification payloads narrow per kind ([3f33079](https://github.com/jkrumm/basalt-ui/commit/3f330795e84255546adf55fbcb90e8d406e4e425))
- null gaps, log guards and measured x ticks in the chart layer ([d771508](https://github.com/jkrumm/basalt-ui/commit/d77150803d437bce16819fc98fa247ac81589692))
- one connectivity prop, guarded wiring, non-blocking overlay mount ([f150f78](https://github.com/jkrumm/basalt-ui/commit/f150f78aca6100e53308e8fc4df05be0ecd1249f))
- one home per field on the CBBI page ([2beb94b](https://github.com/jkrumm/basalt-ui/commit/2beb94b80794ed9a78d980be060cfa70d3d5369a))
- overlays.confirm and notifyUndo ([94a4053](https://github.com/jkrumm/basalt-ui/commit/94a40533530eed72f025162c385e0aa87fc5a45d))
- paint every AppShell region seam in the divider token ([f794f89](https://github.com/jkrumm/basalt-ui/commit/f794f89a27ffb0ddf35b4337b9fe9ab8c200b486))
- playground demos follow the shell scrollport and fit-checked tracks ([c43d08d](https://github.com/jkrumm/basalt-ui/commit/c43d08d0edfd752a04a010dcfe4be286f2a2b3ff))
- playground demos for the wave 3 surface and consumer-vantage type guards ([e777770](https://github.com/jkrumm/basalt-ui/commit/e77777016d470a4456a380e4c6d6f97799fe32d9))
- playground follows the inputProps rename and the overlay mount change ([a7417e5](https://github.com/jkrumm/basalt-ui/commit/a7417e56b3ef7b8e14ae59231f49ded3192e3764))
- query-aware containers, row activation, selection and typed actions ([4ad19a5](https://github.com/jkrumm/basalt-ui/commit/4ad19a5c991df88ede925b266baaf8b6d1a9b0b0))
- rename the forms field helper to inputProps ([f82516f](https://github.com/jkrumm/basalt-ui/commit/f82516f29710f3839f2ed0e1b9f488521b20127c))
- render bound controls as panel rows inside PageAside ([6eee086](https://github.com/jkrumm/basalt-ui/commit/6eee0861f7b7027e0148fa572513f2eb4622c246))
- render no legend when a single series has no legend config ([48f7718](https://github.com/jkrumm/basalt-ui/commit/48f7718d467383044da87d2b519269c2bc9d794b))
- shared common primitives for props, refs, errors and validation ([850d52c](https://github.com/jkrumm/basalt-ui/commit/850d52c1d2dca2a1101ec723094e40ea66586ee6))
- split theme-lab boot helpers into an SSR-safe module ([a6a4b81](https://github.com/jkrumm/basalt-ui/commit/a6a4b81dd2c07dcf53dc70fe1459f9468e62c073))
- stat card header spans the card and starts at its top ([c64b6d1](https://github.com/jkrumm/basalt-ui/commit/c64b6d1eb34ce2bc105b0a72a768ad86afce99d3))
- stress routes in the playground for charts, data, states and primitives ([f7d8273](https://github.com/jkrumm/basalt-ui/commit/f7d82730e74f9ffef55cf6d38a6373c2bfecf631))
- typed facet ids, a VirtualList ref handle and a required getItemKey ([4f833a2](https://github.com/jkrumm/basalt-ui/commit/4f833a2d14f1713feff76a86b3bbd26283e417b6))

# [1.27.0](https://github.com/jkrumm/basalt-ui/compare/v1.26.0...v1.27.0) (2026-08-27)

### Features

- close the gaps the argo and linewatch migrations found ([79d9a6c](https://github.com/jkrumm/basalt-ui/commit/79d9a6ce69101309d8949f70a9bba2ed25dc513e))
- dogfood NumberFilter and StatCard unit/breakdown in the playground ([7a690be](https://github.com/jkrumm/basalt-ui/commit/7a690bea7998a9d2e9b71d304817476f45066b04))

# [1.26.0](https://github.com/jkrumm/basalt-ui/compare/v1.25.0...v1.26.0) (2026-08-27)

### Bug Fixes

- align shell comments and ChartCard rem fallbacks with the derived scale ([9d09e24](https://github.com/jkrumm/basalt-ui/commit/9d09e246dad161829ebb261af8816ef2f30d2388))

### Features

- add PageBar, Section, the controls subpath and WidgetHeader composers ([ccb24bf](https://github.com/jkrumm/basalt-ui/commit/ccb24bf85a0c76de603feb54992b76a71797249f))
- add sidebar blocks and the controls guards ([cd847fb](https://github.com/jkrumm/basalt-ui/commit/cd847fb2cf99a686ab0356fda8dcefc91f3eba09))
- add the ctl control tier, WidgetHeader and createSearchStore ([3b52ade](https://github.com/jkrumm/basalt-ui/commit/3b52ade43ddc3a62bfd6f4266dd201616d22b89e))
- cut the agent layer to six rules, close consumer gaps, polish the tier ([3e4c5b6](https://github.com/jkrumm/basalt-ui/commit/3e4c5b6fddd21a6acad956a702039bed92f0b4b9))
- dogfood sidebar blocks in the playground, settle the form-row home ([1920173](https://github.com/jkrumm/basalt-ui/commit/1920173f8c79f2a0d303df4704080bf15ab36f0b))
- migrate the playground to PageBar and controls, add the reference page ([aa24fe6](https://github.com/jkrumm/basalt-ui/commit/aa24fe6cbd5da857bd002d111be4144e28d01e78))
- wire card, chart and section controls into the reference page ([bb8c2be](https://github.com/jkrumm/basalt-ui/commit/bb8c2beecb7eb4a580b5f2f2da9aef711774a859))

# [1.25.0](https://github.com/jkrumm/basalt-ui/compare/v1.24.0...v1.25.0) (2026-08-22)

### Features

- make manualPagination refuse every prop that would misreport ([d18e5f1](https://github.com/jkrumm/basalt-ui/commit/d18e5f1d8091af82a589a140ece7484cca654084))

# [1.24.0](https://github.com/jkrumm/basalt-ui/compare/v1.23.1...v1.24.0) (2026-08-22)

### Bug Fixes

- stop check-theme fabricating a config, and re-gate the provenance line ([99a45c0](https://github.com/jkrumm/basalt-ui/commit/99a45c0dc284850b4140a6ff7719dbade4795f09))
- stop raw-hex reading HTML entities, and teach the guard the SFC dialect ([f1b0562](https://github.com/jkrumm/basalt-ui/commit/f1b0562efeb718921509253f9ee215bf461c3c01)), closes [#123](https://github.com/jkrumm/basalt-ui/issues/123) [#125](https://github.com/jkrumm/basalt-ui/issues/125)

### Features

- playground routes for QueryState and the table body chrome ([e150a00](https://github.com/jkrumm/basalt-ui/commit/e150a0051bf743137751a3d5c17f202c0984aaa7))
- ship the query loading/error branch and the table body chrome ([963bf04](https://github.com/jkrumm/basalt-ui/commit/963bf047cf9ac4fac3cecceecbd0c378ee37f79d))
## [1.23.1](https://github.com/jkrumm/basalt-ui/compare/v1.23.0...v1.23.1) (2026-08-22)

### Bug Fixes

- gate the two chart tag rules on where the tag came from ([0075224](https://github.com/jkrumm/basalt-ui/commit/007522416bf9a3269e5f45b7ae7f45203434bae7))
- make the CLI answer which version ran, and stop it failing open ([0edf50e](https://github.com/jkrumm/basalt-ui/commit/0edf50e1d6f61b349f989fd10fe384d4a91a9af1))
- stop a typo'd band state from asserting absence ([6c1515c](https://github.com/jkrumm/basalt-ui/commit/6c1515c3ecbf019d9971e5b247e81e5cce3ae316))

# [1.23.0](https://github.com/jkrumm/basalt-ui/compare/v1.22.0...v1.23.0) (2026-08-22)

### Bug Fixes

- make sync resolve, and report, what the other two commands already do ([fcc5d3b](https://github.com/jkrumm/basalt-ui/commit/fcc5d3b862e90db03be9ae3daddbde56da15e415))
- make the two annotation parsers agree, and pin the whole shape grid ([5a25825](https://github.com/jkrumm/basalt-ui/commit/5a25825342930236e35a4c8ecd1157fc6c3c8eda))
- stop a non-finite absent share painting a band that never renders ([e8fae5b](https://github.com/jkrumm/basalt-ui/commit/e8fae5b205a9f74b31289591f8948f50a3e647eb))
- teach chart-in-raw-surface the two new kinds ([fc34a3b](https://github.com/jkrumm/basalt-ui/commit/fc34a3bed4e05083288dcd22fc1e4b2cc81a1863))
- teach unframed-chart the two new kinds too ([cb4e5b7](https://github.com/jkrumm/basalt-ui/commit/cb4e5b7977ff8a141bc4ec78d3c18b515fc41fed))

### Features

- give CartesianChart the x tick-VALUES seam its band siblings already have ([d94137d](https://github.com/jkrumm/basalt-ui/commit/d94137d20d496e8da1e0e0869c01d2d4c1577560))
- let basaltAppPlugin's icons option name a real icon file ([c0b182e](https://github.com/jkrumm/basalt-ui/commit/c0b182e580c6289b5018be9d840a588e29dea5d3))
- playground routes for BandStrip and MirroredBars ([ba6172d](https://github.com/jkrumm/basalt-ui/commit/ba6172d9ad40cf7b1e3c183e2598e79b5326c2e7))
- two banded chart kinds — BandStrip and MirroredBars ([0e4f5f7](https://github.com/jkrumm/basalt-ui/commit/0e4f5f7107e71be92eb3b6bec6ebf5587d5c607b))

# [1.22.0](https://github.com/jkrumm/basalt-ui/compare/v1.21.0...v1.22.0) (2026-08-22)

### Bug Fixes

- let `icons: false` reach the manifest it was only skipping in the head ([58abe27](https://github.com/jkrumm/basalt-ui/commit/58abe27be10e5baf7c4659aa79904a7646ff092d))
- scope the shadow-export tripwire to basalt consumers, and to components ([60716d4](https://github.com/jkrumm/basalt-ui/commit/60716d4ba00908c1a157f5568e192c6c50e438ec))
- stop sync scaffolding a second consumer, and give the audit the oxlint half ([45cf3d3](https://github.com/jkrumm/basalt-ui/commit/45cf3d340f081e61f3f10f852d12f79928993d2a))

### Features

- give the waiver audit an annotation reader, and fix two shapes ([0dde850](https://github.com/jkrumm/basalt-ui/commit/0dde85052269780a61ead0688005db16e24f009a))

# [1.21.0](https://github.com/jkrumm/basalt-ui/compare/v1.20.0...v1.21.0) (2026-08-22)

### Bug Fixes

- delete a waiver that stopped covering anything ([3984281](https://github.com/jkrumm/basalt-ui/commit/3984281fff6313c225bdf1e185de4a427d2ef4df))
- emit 0.1, not 0.10, from the shadow palette itself ([48adfff](https://github.com/jkrumm/basalt-ui/commit/48adfffcc9ad7713cacc07c1fc090b219fd175fa))
- let the real color scheme win, and keep <meta charset> in its window ([8708c85](https://github.com/jkrumm/basalt-ui/commit/8708c85f1488b25e6a059ee879dcadf6350278a2))
- make an annotation start its comment, and let it scope to one node ([a4cf78c](https://github.com/jkrumm/basalt-ui/commit/a4cf78c546d291c33a27bf94d7636758072a1005))
- persist sidebar collapse through basalt's own state primitive ([c576040](https://github.com/jkrumm/basalt-ui/commit/c576040172dfeb8d66b52909bbcf55b7b1f91c70))
- resolve the paths the wiring checks only matched, and audit the waivers ([c595181](https://github.com/jkrumm/basalt-ui/commit/c5951817ed01d7729f031bba2f3da50c3bf60666))
- restore the palette fixture to emitter bytes ([605e240](https://github.com/jkrumm/basalt-ui/commit/605e240387a417f57ae8070f97bad79d97545d60))

### Features

- give the type ladder the two rungs consumers could only waive ([29b9ef3](https://github.com/jkrumm/basalt-ui/commit/29b9ef3767282dffb51fb52138d6ae4f1d24dd62))
- make the search-param store's reader reachable from the API ([6924970](https://github.com/jkrumm/basalt-ui/commit/6924970f410b82ba5cfc65fd1d5088124934fc8f))

# [1.20.0](https://github.com/jkrumm/basalt-ui/compare/v1.19.1...v1.20.0) (2026-08-22)

### Bug Fixes

- exempt generated LINES, not files, and stop flagging prose as a typo'd id ([a83abfb](https://github.com/jkrumm/basalt-ui/commit/a83abfb77888f31528f44e5923b26d3710ddf005))
- give the mobile-nav-pill demo row its own glyph ([4620590](https://github.com/jkrumm/basalt-ui/commit/4620590204a99afd07ec27eb923cd229acdfce84))
- hold basalt to its own scoped theme-allow contract ([b67718c](https://github.com/jkrumm/basalt-ui/commit/b67718cecf8e7ce60b61b7481bcdbd4795f79d40))
- make the escape hatch and the generated-file marker fail closed ([526cdb7](https://github.com/jkrumm/basalt-ui/commit/526cdb7f11395f27183828e34297b0ac6bc846c8))
- make the mobile-nav active pill track density and survive an icon-less app ([0a7d756](https://github.com/jkrumm/basalt-ui/commit/0a7d7560f9eae6db4c02ff029ba47088a084e511))
- snapshot the tokens-only guard export ([b63dc24](https://github.com/jkrumm/basalt-ui/commit/b63dc242bfd46359476f7fcae80957db244f727f))

### Features

- demo the mobile-nav active pill with and without an icon dependency ([9620905](https://github.com/jkrumm/basalt-ui/commit/9620905409efdf39bb10b40edaa128ce2b61c741))
- make the escape hatch usable and close the holes round 4 found ([5b8420d](https://github.com/jkrumm/basalt-ui/commit/5b8420d24647b84818dfbb65e9f0c52ea1e79c2c))
- scan the app shell, wire the tokens-only profile, ship **APP_VERSION** ([61b1792](https://github.com/jkrumm/basalt-ui/commit/61b1792e8ea1bff3c59128ba65137b27d40df81a))
- stop the toolchain reporting green while enforcing nothing ([d3d8e34](https://github.com/jkrumm/basalt-ui/commit/d3d8e3434893516e62413acafdd166be13b86541))
## [1.19.1](https://github.com/jkrumm/basalt-ui/compare/v1.19.0...v1.19.1) (2026-08-20)

### Bug Fixes

- cap the mobile bottom-sheet height to its content ([04093ac](https://github.com/jkrumm/basalt-ui/commit/04093ac902d894249ebea3e6381755497670e305))

# [1.19.0](https://github.com/jkrumm/basalt-ui/compare/v1.18.0...v1.19.0) (2026-08-20)

### Features

- make the mobile bar navigate, driven by one typed nav definition ([1ebba92](https://github.com/jkrumm/basalt-ui/commit/1ebba9267267ff26e988c876f17839b05d61689d))

# [1.18.0](https://github.com/jkrumm/basalt-ui/compare/v1.17.0...v1.18.0) (2026-08-19)

### Features

- render tooltips on cursor followers, and gate managed-doc drift ([6b46613](https://github.com/jkrumm/basalt-ui/commit/6b466136e1b1dbd88934d339420179768b3e9f8b)), closes [#52](https://github.com/jkrumm/basalt-ui/issues/52)

# [1.17.0](https://github.com/jkrumm/basalt-ui/compare/v1.16.0...v1.17.0) (2026-08-18)

### Features

- fix seven chart defects, six of them found by consumers ([c3df0b8](https://github.com/jkrumm/basalt-ui/commit/c3df0b8439c51effaf425c54644cd9a15328ef12))

# [1.16.0](https://github.com/jkrumm/basalt-ui/compare/v1.15.0...v1.16.0) (2026-08-18)

### Features

- close the chart-API gaps the first full consumer migration found ([518a086](https://github.com/jkrumm/basalt-ui/commit/518a086e632c7c010584071f5780d7aa3bbe3bc2))

# [1.15.0](https://github.com/jkrumm/basalt-ui/compare/v1.14.0...v1.15.0) (2026-08-18)

### Features

- add x-range chart bands, a dual-axis margin, and legend notes ([4883c19](https://github.com/jkrumm/basalt-ui/commit/4883c19d06a43d6a908efcf9fe8098610c86627a))
- make one cartesian primitive the whole chart contract ([4f8a507](https://github.com/jkrumm/basalt-ui/commit/4f8a507b2ca01923c1ee9bdf8a911ac0e5b76710))

# [1.14.0](https://github.com/jkrumm/basalt-ui/compare/v1.13.0...v1.14.0) (2026-08-10)

### Features

- let the sidebar host arbitrary content in its nav scroll region ([1b1a5f3](https://github.com/jkrumm/basalt-ui/commit/1b1a5f3f50cba0cf5f89e767d438dbd02adfe03f))

# [1.13.0](https://github.com/jkrumm/basalt-ui/compare/v1.12.0...v1.13.0) (2026-08-04)

### Bug Fixes

- hold the pack-test consumer inside the peer ranges it declares ([1fb3abe](https://github.com/jkrumm/basalt-ui/commit/1fb3abe09206cdd46a0a6f05cbbb9e3344c899f6))
- hold the virtual peer floor at the APIs the transcript calls ([324b474](https://github.com/jkrumm/basalt-ui/commit/324b47459b5717210464ffb5eb8b363bb152f87a))
- mint ids safely off a secure context and never wedge a stopped turn ([2d72074](https://github.com/jkrumm/basalt-ui/commit/2d7207403baa5a1aa5400355ac92417c9f767ffc))
- stop a hydrating store flashing empty and a cascade burying its cause ([93fe8c2](https://github.com/jkrumm/basalt-ui/commit/93fe8c261f5d027c003f1ce71108cd1bab1163e9))
- surface a failed thread load instead of an endless skeleton ([ea15873](https://github.com/jkrumm/basalt-ui/commit/ea15873fc797f237dd5d65ad1ffa5a781ff6e86c))

### Features

- give the transcript a Slack shape, affordances and virtualization ([33ca057](https://github.com/jkrumm/basalt-ui/commit/33ca057eb9fd78a59b369c1410b6e34ef0a04602))
- promote the agent guards and raw-scroll-container to error ([9ee8c44](https://github.com/jkrumm/basalt-ui/commit/9ee8c44acc2cc54973372dca5a8712dcf9def644))

# [1.12.0](https://github.com/jkrumm/basalt-ui/compare/v1.11.0...v1.12.0) (2026-08-03)

### Bug Fixes

- stop the tool-part fold carrying stale state and dropping parts ([d47a35f](https://github.com/jkrumm/basalt-ui/commit/d47a35f7d58d985037814b8771b0e426c5396403))

### Features

- give the composer its slots and a way to write into them ([e115b7e](https://github.com/jkrumm/basalt-ui/commit/e115b7efd428a09701307f9fe7448f72e69606bb))
- let a server-backed store stand behind the threads API ([dfdf9c5](https://github.com/jkrumm/basalt-ui/commit/dfdf9c543554167ff9d780dda2cb662238eff419))
- open the markdown seams and split trust from streaming ([90d406e](https://github.com/jkrumm/basalt-ui/commit/90d406e13311a107a6a160d8f66ff42e41085a75))
- prove the 1.12.0 seams from outside the package ([0231345](https://github.com/jkrumm/basalt-ui/commit/0231345f88f9d8f7191db6c733ac124d5fae85fd))

# [1.11.0](https://github.com/jkrumm/basalt-ui/compare/v1.10.0...v1.11.0) (2026-08-03)

### Features

- give every part a stable id and mirror v7's real tool lifecycle ([d63aac3](https://github.com/jkrumm/basalt-ui/commit/d63aac3267d2322dfd027ba9b78e730eeec95d30))
- make the transcript addressable, open, and honest about how a turn ended ([f153107](https://github.com/jkrumm/basalt-ui/commit/f1531077b411517226d2f349970677951d95bd59))
- promote the shade-index guard out of its grace period ([e6a7bf9](https://github.com/jkrumm/basalt-ui/commit/e6a7bf919a1c28246157f918b5462311b37bc192))
- prove the transcript layer from outside the package boundary ([52bd6d2](https://github.com/jkrumm/basalt-ui/commit/52bd6d2965e780d9d11008c6c449120285983c76))

# [1.10.0](https://github.com/jkrumm/basalt-ui/compare/v1.9.0...v1.10.0) (2026-08-02)

### Features

- open ./agent-chat as its own door, and put the agent layer under test ([2005aa6](https://github.com/jkrumm/basalt-ui/commit/2005aa6db90d02e9310188873027ecf8b93027ff))
- prove the agent-chat subpath and the streaming wedge in the playground ([caff9c4](https://github.com/jkrumm/basalt-ui/commit/caff9c4f4a3d92259a1e8a88348474c90dc4c18a))

# [1.9.0](https://github.com/jkrumm/basalt-ui/compare/v1.8.0...v1.9.0) (2026-08-02)

### Bug Fixes

- stop seeding repo-root files into a subdirectory package ([cd2fa7e](https://github.com/jkrumm/basalt-ui/commit/cd2fa7ea851eb1c73943e6bbdad5211b2fc65200))
- stop the layout guards firing where their remedy is banned ([6851a90](https://github.com/jkrumm/basalt-ui/commit/6851a908293cb5c46dc6e7c4c01185d3ac909928))

### Features

- capture chart hover through pointer events ([4f53f4b](https://github.com/jkrumm/basalt-ui/commit/4f53f4bd9ff2bb4ededb8db7ba9bf6049a62dc48))
- give charts a pending state ([c3a8d05](https://github.com/jkrumm/basalt-ui/commit/c3a8d05a4aac166d4264a8dc6b8afa2b45d1893b))
- let the date axis take a tick format ([5502ef5](https://github.com/jkrumm/basalt-ui/commit/5502ef5614e482a422b5f70e5701588d9612209e))
- portal the chart tooltip out of the svg namespace trap ([6e9c399](https://github.com/jkrumm/basalt-ui/commit/6e9c399d3d52c232765959386091d06379c35a98))
- resolve a sibling's hover key through a consumer seam ([c8b7c93](https://github.com/jkrumm/basalt-ui/commit/c8b7c93fb9cf0d56d940d0d466efa07a5b90508e))

# [1.8.0](https://github.com/jkrumm/basalt-ui/compare/v1.7.0...v1.8.0) (2026-08-02)

### Features

- give the stat card's threshold rail a good tone ([49e795f](https://github.com/jkrumm/basalt-ui/commit/49e795f2f0da85334953bf6280ca108c730d532c))

# [1.7.0](https://github.com/jkrumm/basalt-ui/compare/v1.6.0...v1.7.0) (2026-08-02)

### Bug Fixes

- correct the shipped depth and active-nav doctrine in the agent rules ([38e0f39](https://github.com/jkrumm/basalt-ui/commit/38e0f396012064aaee0ca7b252dabea3c281d5e3))

### Features

- close the three gaps that let a consumer fork the card idiom ([d83988b](https://github.com/jkrumm/basalt-ui/commit/d83988b12c38287c42b3c3148493c614380e27b9))

# [1.6.0](https://github.com/jkrumm/basalt-ui/compare/v1.5.0...v1.6.0) (2026-07-31)

### Bug Fixes

- **dev:** move marketing off the playground's port, allow the tailnet doors ([488f9e8](https://github.com/jkrumm/basalt-ui/commit/488f9e8d0824ff785c2eee1b2f43e7e456f9beca))

### Features

- quiet the active nav row into a selection ([767aed2](https://github.com/jkrumm/basalt-ui/commit/767aed2ec72ca92bfdbf5d0c30162b0f64d74e84))
- unify every interactive control on one raised depth ([7e6adc6](https://github.com/jkrumm/basalt-ui/commit/7e6adc6ef936f312f24112d4e15cd88e5d5d95b3))

# [1.5.0](https://github.com/jkrumm/basalt-ui/compare/v1.4.1...v1.5.0) (2026-07-28)

### Features

- normalise the emitted --vx-* names to kebab-case ([17bd239](https://github.com/jkrumm/basalt-ui/commit/17bd239bb3192c8b1a2f9dbd4f9ce513282df979))
- report the source declaration and unblind the chart kinds ([2d791f0](https://github.com/jkrumm/basalt-ui/commit/2d791f03f229e86eced5afda2f5ae90c8ec99533))
- ship zero runtime dependencies ([144327f](https://github.com/jkrumm/basalt-ui/commit/144327f76cb6a6bf863bed3d023181320a60246d))
## [1.4.1](https://github.com/jkrumm/basalt-ui/compare/v1.4.0...v1.4.1) (2026-07-28)

### Bug Fixes

- tell a spacing length apart from a dimensionless ratio ([d7629e5](https://github.com/jkrumm/basalt-ui/commit/d7629e5ec4b5d224accb31ac00a2e40d89de6dca))

# [1.4.0](https://github.com/jkrumm/basalt-ui/compare/v1.3.0...v1.4.0) (2026-07-28)

### Bug Fixes

- let the shipped pre-commit hook see CSS ([fd3341f](https://github.com/jkrumm/basalt-ui/commit/fd3341fd9e648ee30e512f38d47596c4d67b2d00))
- make inline-spacing read the CSS a consumer actually writes ([77c930d](https://github.com/jkrumm/basalt-ui/commit/77c930d16fe27b0e98bb0ac05c92e8e0653df723)), closes [#25](https://github.com/jkrumm/basalt-ui/issues/25)
- widen this repo's own pre-commit formatter to match its CI ([b25455e](https://github.com/jkrumm/basalt-ui/commit/b25455ef918b2953c10c996f468eb1fd41f91dae))

### Features

- give guard findings a severity so new rules can land soft ([1142ded](https://github.com/jkrumm/basalt-ui/commit/1142ded3f049054d316b3a8857c3fedc98a2fe46))
- have doctor report a spacing scale that moved under the app ([1e0ee4f](https://github.com/jkrumm/basalt-ui/commit/1e0ee4f1726fa4c358ec9bf6c22f075d1aebb665))

# [1.3.0](https://github.com/jkrumm/basalt-ui/compare/v1.2.0...v1.3.0) (2026-07-27)

### Bug Fixes

- realign the spacing guard with the retuned scale and CSS reality ([dc6918a](https://github.com/jkrumm/basalt-ui/commit/dc6918a8e5753ce6b5ebb187ccc97421293a0014))
- stop styles.css reaching past the framework's own chrome ([24f66dc](https://github.com/jkrumm/basalt-ui/commit/24f66dc0e0bb9bd8386235ee3a9e2974eb6b452c))

### Features

- add a core-only spacing emission mode to buildPaletteCss ([1a3d59b](https://github.com/jkrumm/basalt-ui/commit/1a3d59bb1558bb66771d3a51295993ab18084015))
- let buildPaletteCss target a custom color-scheme selector ([944a674](https://github.com/jkrumm/basalt-ui/commit/944a674c02a47b32c6badf7a2e000e4b0ccb26b3))
- make the react and mantine peers optional ([841f88f](https://github.com/jkrumm/basalt-ui/commit/841f88fdfed2ba946a72921b231bcdc427af173c))
- ship a prebuilt tokens.css and a tokens:css subcommand ([b23aca3](https://github.com/jkrumm/basalt-ui/commit/b23aca32b81cf4c9d580562cfc46b89a9c5a38da))

# [1.2.0](https://github.com/jkrumm/basalt-ui/compare/v1.1.1...v1.2.0) (2026-07-27)

### Bug Fixes

- let styles-block radii follow the dev radius slider ([81f0318](https://github.com/jkrumm/basalt-ui/commit/81f0318ede0fe60f8f95c89481090c7de990bfe2))
- make the raw-surface guard token-aware ([0deab9a](https://github.com/jkrumm/basalt-ui/commit/0deab9a24fcaae643419f89d075a103e6c078b97))
- make the virtual-list skeleton density-aware and lock the space var set ([f6fbde6](https://github.com/jkrumm/basalt-ui/commit/f6fbde634d2b1795d3a3f5cf3d3149b1eadac793))
- respect Vite's base when emitting app URLs ([488fe0c](https://github.com/jkrumm/basalt-ui/commit/488fe0cb39fa7dbd3d29d985aa264767fb952a0d))
- strip comments before the theme guard scans ([ac5e81d](https://github.com/jkrumm/basalt-ui/commit/ac5e81d414d7cfb290bd598f60bed1335f86234c))

### Features

- add basaltAppPlugin for PWA head, manifest, and icon metadata ([cef0114](https://github.com/jkrumm/basalt-ui/commit/cef0114e85f7d2107c640bdfb24978e6b0d29d40))
- add fonts option and derive legendText ([82a6af3](https://github.com/jkrumm/basalt-ui/commit/82a6af3eaba65ad86dcf18ec3aa94f8d798b3d4e))
- add per-rule path exemptions to the theme guard ([5f085bb](https://github.com/jkrumm/basalt-ui/commit/5f085bb2ae919f09fafac473818cb3874704d5b1))
- add the density knob to the theme config ([e992638](https://github.com/jkrumm/basalt-ui/commit/e992638b5897b8a7a12d4c142aad513bff6d0ca9))
- add the radius knob to the theme config ([3207e8a](https://github.com/jkrumm/basalt-ui/commit/3207e8a8b3e4c718e815fa9a1dd5f2540f88ffbc))
- derive the palette from one accent seed ([bc6fe31](https://github.com/jkrumm/basalt-ui/commit/bc6fe31e892f626e48f3dc60ff5351fa5805ace1))
- dogfood the inline-display and raw-html-layout guards ([4844f62](https://github.com/jkrumm/basalt-ui/commit/4844f62db7a2762c2c40973c2b612fecc33031b9))
- dogfood the inline-spacing guard on the package ([583e18c](https://github.com/jkrumm/basalt-ui/commit/583e18c21c12ba0858b9d31ef7fc433c127bc2fd))
- dogfood the raw-spacing guard on the package ([c9a2cf9](https://github.com/jkrumm/basalt-ui/commit/c9a2cf9f7bfd6cfd2a284cf1ec57295c55ad6f14))
- dogfood the raw-surface guard on the package ([b70a29a](https://github.com/jkrumm/basalt-ui/commit/b70a29aa048227fa048c0acdfc0847a69d9f9f5b))
- embed DeriveControls in playground settings ([8439aa1](https://github.com/jkrumm/basalt-ui/commit/8439aa1b8b94409d2c1047ccf697aceec4068b40))
- make the theme lab move the theme object, not just CSS vars ([1eb4257](https://github.com/jkrumm/basalt-ui/commit/1eb4257a9525094b386f80699e8282c53982e974))
- mention the radius knob in the Derive panel copy ([7a1b064](https://github.com/jkrumm/basalt-ui/commit/7a1b064c548f98143350d366696eb1f7ab8e6b6f))
- scan CSS modules in the theme guard ([2b0d9d4](https://github.com/jkrumm/basalt-ui/commit/2b0d9d433917ef5bcc55d0400e76de50f622c526))
- tighten the sidebar, open up components — retune the level-0 spacing bases ([8b6119a](https://github.com/jkrumm/basalt-ui/commit/8b6119aa601793f8947302288d02cfb1803dc1b8))
## [1.1.1](https://github.com/jkrumm/basalt-ui/compare/v1.1.0...v1.1.1) (2026-07-17)

### Bug Fixes

- derive consumer seeds from basalt.roots, relax eqeqeq to smart ([b598112](https://github.com/jkrumm/basalt-ui/commit/b5981124b5758cca421164037d4f320ed65af362))

# [1.1.0](https://github.com/jkrumm/basalt-ui/compare/v1.0.2...v1.1.0) (2026-07-17)

### Features

- split the import boundary into three independent rules ([784b673](https://github.com/jkrumm/basalt-ui/commit/784b6739367a25b9ffe379603c02322896e43658))
## [1.0.2](https://github.com/jkrumm/basalt-ui/compare/v1.0.1...v1.0.2) (2026-07-17)

### Bug Fixes

- make the import boundary unclobberable and stop false drift on sync ([98aba84](https://github.com/jkrumm/basalt-ui/commit/98aba8497eb359cbc86e3bee289d21d3e2dbd099))
## [1.0.1](https://github.com/jkrumm/basalt-ui/compare/v1.0.0...v1.0.1) (2026-07-17)

### Bug Fixes

- collapse delivery to one package, one command, one version ([94de69c](https://github.com/jkrumm/basalt-ui/commit/94de69c80b4369265e72bf375839d145ec1cf954))
- drop argo-shaped CLI defaults ([cd911d2](https://github.com/jkrumm/basalt-ui/commit/cd911d2f2756b678d65c3b65da8f6fbacd4096c1))
- export the BP hue families and p pair-picker from the tokens entry ([a9b34c5](https://github.com/jkrumm/basalt-ui/commit/a9b34c51dbab3c960c389bda24b10a67dba254e2))
- let consumers own their CI and git hooks ([15232df](https://github.com/jkrumm/basalt-ui/commit/15232df84ee04e47d2b913ba6bd489542685b67a))
- make the managed CLAUDE block oxfmt-clean ([8300ea6](https://github.com/jkrumm/basalt-ui/commit/8300ea6e4b06ce6d3a24fcfae22e846299ece829))
- print help instead of running the command ([a7a866c](https://github.com/jkrumm/basalt-ui/commit/a7a866c9677b71c3b35983fe93262204464f879d))

# [1.0.0](https://github.com/jkrumm/basalt-ui/compare/v0.4.2...v1.0.0) (2026-07-16)

- feat!: narrow the public token surface to the VX indirection ([ae1fa4c](https://github.com/jkrumm/basalt-ui/commit/ae1fa4c76390f9e113ecbbdb71ae2c1692e8dafc))
- feat!: pivot basalt-ui to an opinionated Mantine + React framework ([5cc7a9e](https://github.com/jkrumm/basalt-ui/commit/5cc7a9eebdc4e96fba925bb0c450b2dac71d2a82))

### Bug Fixes

- address review findings in the package (CLI + charts + provider) ([41e7380](https://github.com/jkrumm/basalt-ui/commit/41e73808cd032bc7164e23dfdeb125d78c1db835))
- align chart refLine to solid-by-default and dedupe chart internals ([f086216](https://github.com/jkrumm/basalt-ui/commit/f0862164d95115de465ccccf8df6e6b0c092dad8))
- align font weights, chart tooltips, and shell depth with the doctrine ([840e429](https://github.com/jkrumm/basalt-ui/commit/840e4296cd189dade8fe1e33b55cd8fca78dda13))
- apply NavLink active weight via classNames, not a nested styles selector ([c0ad87b](https://github.com/jkrumm/basalt-ui/commit/c0ad87bcac973754bdf79dd2348989675aedda05))
- cache persisted-state snapshot for useSyncExternalStore stability ([1b19179](https://github.com/jkrumm/basalt-ui/commit/1b19179bec595c5d21d17713f8161e31025567f9))
- close the 1.0 audit findings on the shipped preset, peers, and agent docs ([f8c0e47](https://github.com/jkrumm/basalt-ui/commit/f8c0e47a2f5436879b016a45e13584ddbb5b8b1b))
- correct basalt plugin skills paths and align skill docs with the real CLI ([36a92e5](https://github.com/jkrumm/basalt-ui/commit/36a92e580295ae7dc1555b67333d56e12a8997a1))
- correct the commands keybinding docs and the HotkeyBinding callback type ([8e4c9c5](https://github.com/jkrumm/basalt-ui/commit/8e4c9c5d77bf4f4b32d20c54d22fc854cb0f0cad))
- defer commands shortcut platform detection past render ([90302ba](https://github.com/jkrumm/basalt-ui/commit/90302ba7e15e589a9a483af64a4ffbf633618180))
- define process.env.NODE_ENV in vite preset for source-served basalt-ui ([47574dc](https://github.com/jkrumm/basalt-ui/commit/47574dc3eb4ecef2042904e173ecfb10e8be88f7))
- emit the agent Mantine-free ban and unify SURFACES projections ([5bc3bc3](https://github.com/jkrumm/basalt-ui/commit/5bc3bc308281d80ad57c21dce63a52a5d4e55139))
- fail loud on empty guard roots, align oxfmt scaffold, doctor version warn ([657a9d1](https://github.com/jkrumm/basalt-ui/commit/657a9d1e547a3c23909e17a3814958278a12af86))
- find deepest active nav item for breadcrumb parent chain ([361bf37](https://github.com/jkrumm/basalt-ui/commit/361bf372bf5a2a36938a37dc45f135e8c71c8ad1))
- give GuideLink a help glyph that reads at 14px ([5300366](https://github.com/jkrumm/basalt-ui/commit/530036601f5531052857396fe5751a68357270dd))
- guard useOnlineStatus for SSR and dedupe the notification listener ([cfcb2fd](https://github.com/jkrumm/basalt-ui/commit/cfcb2fd5ea4e3f15deed79dc071d85dedf827d56))
- harden aria-label tag scan, add rawRadius toggle ([7c3c1cd](https://github.com/jkrumm/basalt-ui/commit/7c3c1cd770916c39f7cc6d0ad53ad3abf1af3648))
- harden the agent stop-race and merge streaming-markdown overrides ([a85c101](https://github.com/jkrumm/basalt-ui/commit/a85c101b15c17a66970a25153fb7441ff0c04f5c))
- harden the agent stream hook and lazy peer fallbacks ([e322ff1](https://github.com/jkrumm/basalt-ui/commit/e322ff1f142661a1f2a497df3715b1be18dd4556))
- hold the TOC rail on a clicked section until its scroll settles ([bcdb4c0](https://github.com/jkrumm/basalt-ui/commit/bcdb4c03eb2ef7ad5bc0bde85d34393b6f34328d))
- keep light variant AA-legible in both schemes ([d50dbd6](https://github.com/jkrumm/basalt-ui/commit/d50dbd6b4e80ab61754e5de95866d013f0a752e6)), closes [hi#contrast](https://github.com/hi/issues/contrast)
- land the shadow-card ring on the box that carries the surface radius ([79bee79](https://github.com/jkrumm/basalt-ui/commit/79bee799e0f65c9cfd127cbfb6091cf1b014300b))
- make check-coverage portable and complete the plugin-install hint ([b328c21](https://github.com/jkrumm/basalt-ui/commit/b328c216ee32d6010e64fdf4aae89a1d5bd43983))
- make the 16px iOS input floor strict ([827fb68](https://github.com/jkrumm/basalt-ui/commit/827fb681c972e7a7e66443133901ec8f686d3648))
- make the consumer golden path survive a live onboarding run ([0769168](https://github.com/jkrumm/basalt-ui/commit/0769168798e90dfa9866b5d1818efbd891de9454))
- make the prose edge-margin resets actually apply ([df758cb](https://github.com/jkrumm/basalt-ui/commit/df758cbfd3fbc60928eec808fba9f3e1bb2c6b96))
- pad auto lower bound downward, widen Donut keys, export missing tokens ([4abeb2e](https://github.com/jkrumm/basalt-ui/commit/4abeb2e8f10b8c5ca6e6af52a3a953813bfc7a40))
- pin the ArticleCard meta line to the card floor ([cda2dc4](https://github.com/jkrumm/basalt-ui/commit/cda2dc41d6f87a39e9573df726fec3a1a93d5133))
- resolve TOC scroll-spy at the article's top and bottom ([4d05c22](https://github.com/jkrumm/basalt-ui/commit/4d05c22225ba0f1d7810c7c27a25ea8d5b53f898))
- revert barOpacity over-correction caught by re-review ([6bc148c](https://github.com/jkrumm/basalt-ui/commit/6bc148c5ad1fc95b72293e37bc5e031e6d5709c1))
- run check-theme in the consumer lefthook template ([e80ecb2](https://github.com/jkrumm/basalt-ui/commit/e80ecb266fb87b8958be7884400857eebbc85724))
- space content block objects on one prose rhythm ([9c13a0b](https://github.com/jkrumm/basalt-ui/commit/9c13a0ba144d569822b828cd57ffb2d97c7c6ec0))
- unblock browser and local-source dev rendering ([e17b060](https://github.com/jkrumm/basalt-ui/commit/e17b060086ea2b8f444d2dcc4ec84d8ecb0d3605))
- unify the scrollbar treatment and clear the sidebar bar of the rows ([4f6bf20](https://github.com/jkrumm/basalt-ui/commit/4f6bf20bc54b6103b1ff2e2ee39dc23b446c5a9c))
- use when_to_use frontmatter key in basalt skills ([8d025d1](https://github.com/jkrumm/basalt-ui/commit/8d025d17b1f912f7eb5bb70c0b2f40b6afe0df08))

### Features

- add AGENTS.md and the llms.txt package export ([489277f](https://github.com/jkrumm/basalt-ui/commit/489277f1a2f0fd2261bc25f226fca0d581559c4f))
- add aggregated connectivity monitoring system ([cc5906c](https://github.com/jkrumm/basalt-ui/commit/cc5906cd6036988c81a4ade1af976f0b5596687b))
- add an optional fallback to BasaltErrorBoundary ([b2448fc](https://github.com/jkrumm/basalt-ui/commit/b2448fcefe5bf16d8a13e65c64ad6b5212d430db))
- add article model, classification, and search to ./content ([e9c83e6](https://github.com/jkrumm/basalt-ui/commit/e9c83e6eaf5467c56141a44266952799026d1ed2))
- add basalt info, llms.txt, and full subpath resolution gate ([ad15f89](https://github.com/jkrumm/basalt-ui/commit/ad15f89c06c86ae3a4f1b7043006e31438ba6d9c))
- add card-with-border, raw-form-control and sub-16-input-font guard kinds ([8f5ed95](https://github.com/jkrumm/basalt-ui/commit/8f5ed953f0df2c57d4e614b34aa59add3320a3d6))
- add connectivity simulator page and indicator header ([91ec85c](https://github.com/jkrumm/basalt-ui/commit/91ec85c707a3808e6fb62341ff88b00a24c4b89f))
- add createSearchParamStore for URL-to-localStorage persistence ([2381dcc](https://github.com/jkrumm/basalt-ui/commit/2381dcc201f770d529971cb405f492a039ce204a))
- add dashboard date-range filter with persisted search params ([e7b17c0](https://github.com/jkrumm/basalt-ui/commit/e7b17c06d0c7272e48bb5eeef6d22ff319ab6343))
- add dashboard sub-routes with sidebar sub-navigation example ([4aadc19](https://github.com/jkrumm/basalt-ui/commit/4aadc19b842a425ec2ea3c31cd6cc36cb3f31b5a))
- add provider-agnostic account footer to the shell ([b0ed990](https://github.com/jkrumm/basalt-ui/commit/b0ed9905bb89e1e597548c3f88101fa5a8b458e6))
- add SidebarSearch, route-to-spotlight projector, scrollbar fix ([a1d5510](https://github.com/jkrumm/basalt-ui/commit/a1d5510b7b2a85e97e8e1dc407f2f146615ac2df))
- add sub-navigation popover on hover with inline children expansion ([92a7a19](https://github.com/jkrumm/basalt-ui/commit/92a7a19e3a9e2a18832fa5c032b3829cdcdcc254))
- add the agent streaming adapter subpath ([bb49fa7](https://github.com/jkrumm/basalt-ui/commit/bb49fa7bbfe9acc8732330b896d1e6f3e7564a65))
- add the basalt Claude Code plugin, marketplace, and design doctrine ([67528a8](https://github.com/jkrumm/basalt-ui/commit/67528a802f10485099f5abe1cc42de0ad75df061))
- add the basalt doctor command and query/router scaffold seeds ([0c12351](https://github.com/jkrumm/basalt-ui/commit/0c12351a24af51107e6af469b25e1f52137abf79))
- add the basalt oxlint plugin with three design-guard rules ([49c49e9](https://github.com/jkrumm/basalt-ui/commit/49c49e99a97b5fe3dddc3d6736a7d31e5d3c0f5e))
- add the commands adapter subpath ([b110df6](https://github.com/jkrumm/basalt-ui/commit/b110df691784bf6dd9038f99a4bd525eccf0cbba))
- add the content surface ([415cb83](https://github.com/jkrumm/basalt-ui/commit/415cb83cb12b65bc3aaa177621fcb95173389ba2))
- add the data adapter subpath (table + virtual list) ([95c74d1](https://github.com/jkrumm/basalt-ui/commit/95c74d129a67560f8d1703eeab5148b12e1d28aa))
- add the forms adapter subpath ([4940285](https://github.com/jkrumm/basalt-ui/commit/4940285821b33cefea21f69313760493e445e5ce))
- add the guard-hook PreToolUse adapter and wire GUARD_RULES ([cd1a368](https://github.com/jkrumm/basalt-ui/commit/cd1a368c328bfdd43c70b7121bdff6c9705a875f))
- add the notifications adapter subpath ([a71111c](https://github.com/jkrumm/basalt-ui/commit/a71111c135bcba1001b409158b91e67e594d0274))
- add the Phase-1 spine (SURFACES enforcement + BasaltRegister seam) ([08a3204](https://github.com/jkrumm/basalt-ui/commit/08a3204c1dde8a40371fe519d05cda749ce60cf3))
- add the query adapter subpath (client, unwrap, devtools) ([e2eb768](https://github.com/jkrumm/basalt-ui/commit/e2eb7689d7ab289e635a28ec5c411c286033a830))
- add the raw-scroll-container design-guard rule ([99504ff](https://github.com/jkrumm/basalt-ui/commit/99504ffbe69b959872db8f5abb4fe883fa2e8aa1))
- add the router-tanstack adapter subpath ([58a34b8](https://github.com/jkrumm/basalt-ui/commit/58a34b87d147cd945d110d6fdc0d50a2d8d2ed1e))
- add ThemeToggle with system color scheme support ([077c0d8](https://github.com/jkrumm/basalt-ui/commit/077c0d89b785fa49c6e7a045ef95f3d28d368501))
- add threaded multi-chat agent workspace ([1561ac7](https://github.com/jkrumm/basalt-ui/commit/1561ac73bf1d1d091d845dcd7ed9346522d37303))
- add useOnlineStatus, print styles, and a responsive chart wrapper ([af45dbe](https://github.com/jkrumm/basalt-ui/commit/af45dbe44fea08daaa0e6db5daaa4577c10d6cb5))
- add user-state simulator to the playground ([b920ae5](https://github.com/jkrumm/basalt-ui/commit/b920ae53cd2fa23d8c2342fb0a87a92acce6505d))
- bind command shortcuts to live keys and add a Spotlight store ([2947287](https://github.com/jkrumm/basalt-ui/commit/29472873b3f7e5d11ba0af5f405857372bd9b765))
- complete the basaltViteConfig vite preset ([ce75f99](https://github.com/jkrumm/basalt-ui/commit/ce75f99b4fd08a41571a0ecdfaa17687a59d67e4))
- controlled collapse, drawer close-on-nav, and nav-link class seams ([1bf4af2](https://github.com/jkrumm/basalt-ui/commit/1bf4af2547cb44bce282b5874be8ff05403c7745))
- copy a section link from a heading, on one copy idiom ([c806870](https://github.com/jkrumm/basalt-ui/commit/c806870f362b394832c5eb04bb262b65ba80207f))
- demo actionable notification center in playground ([5773cf1](https://github.com/jkrumm/basalt-ui/commit/5773cf18e51beb27dc9b4bd1a06f63dc0823db15))
- demo the content surface in the playground ([6df2a84](https://github.com/jkrumm/basalt-ui/commit/6df2a84b50cc6a1798f8fc7cb0963f2f324e3ff3))
- enforce motion discipline via oxlint + check-theme ([a1d66eb](https://github.com/jkrumm/basalt-ui/commit/a1d66eb70ccefe531ce8b7f6a0f8fa39c472c4b1))
- enforce the headless Mantine-free boundary and harden oxlint ([ff2942a](https://github.com/jkrumm/basalt-ui/commit/ff2942af8540ff104c782973c9435d753ebcf656))
- exercise new chart kinds and components page ([4c3c055](https://github.com/jkrumm/basalt-ui/commit/4c3c0557bf4ca5786375a268e0c98bbea5bdcfa8))
- extract --vx-* token system and visx chart suite from argo ([986f599](https://github.com/jkrumm/basalt-ui/commit/986f599d829e4c80f9f7e2fe4d8307c0e0160c62))
- extract Mantine theme, provider, and theme-lab from argo ([201c4d1](https://github.com/jkrumm/basalt-ui/commit/201c4d128b675c604128f8ca1e1744d40b567cb9))
- extract router-agnostic BasaltShell from argo ([fb5a86d](https://github.com/jkrumm/basalt-ui/commit/fb5a86d51ac09776579b2a10006ce71636c1954f))
- finish the M0 release gates and drop the unbacked dates peer ([6e02f57](https://github.com/jkrumm/basalt-ui/commit/6e02f57664767dc8e08d93bc1c39210e6f7244b0))
- float the sidebar nav scrollbar via Mantine ScrollArea ([94f02b1](https://github.com/jkrumm/basalt-ui/commit/94f02b114ba00324d5a95ab7c44f67ee647f4072))
- give the demo article's headings a copy-link anchor ([d61a3fc](https://github.com/jkrumm/basalt-ui/commit/d61a3fc63eadfda7c92f5b2ff9fb73a50f546994))
- integrate legend, tooltip, and crosshair into a config-driven chart system ([075c114](https://github.com/jkrumm/basalt-ui/commit/075c1149c75a56da7bd8ccf84d698060e87a64fb))
- land the DESIGN-SPEC overhaul across theme, shell, charts, agent ([00c3bf5](https://github.com/jkrumm/basalt-ui/commit/00c3bf545c8c49d02649cb5c262e8c4e9c24c58f))
- land Wave 1 maturation fixes across a11y, data split, and correctness ([7783adb](https://github.com/jkrumm/basalt-ui/commit/7783adbc31b1fd462f91fcdc6cc46c3a46a4bcb4))
- land Wave 2 maturation across a11y, API hygiene, and data lane ([4de05ad](https://github.com/jkrumm/basalt-ui/commit/4de05ad07b8851d0f94f27d0488dfb535d355945))
- make token factories const-generic and exact-keyed ([50299f6](https://github.com/jkrumm/basalt-ui/commit/50299f69eb15ec037f0ff0247f97c05e3cf16d7a))
- migrate playground to file-based TanStack Router ([d29966d](https://github.com/jkrumm/basalt-ui/commit/d29966da5729c5938e98ba3ac728063d874b517c))
- re-export query hooks and add data-table loading and sorting control ([089b8a6](https://github.com/jkrumm/basalt-ui/commit/089b8a6435db4590c946483b1e08d7ce07b22fbd))
- rebuild playground charts on the config-driven chart system ([bce5049](https://github.com/jkrumm/basalt-ui/commit/bce5049aae11016057afe1e03401ba9817f5af93)), closes [hi#cardinality](https://github.com/hi/issues/cardinality)
- refine sub-navigation with tree-line children and breadcrumb hierarchy ([69a2292](https://github.com/jkrumm/basalt-ui/commit/69a2292908de2c3557213d77d250c11b7c302c3e))
- refine the sidebar account footer's identity display ([ef38297](https://github.com/jkrumm/basalt-ui/commit/ef38297836d7b14e929e66cbd9e4df94cec96601))
- remove redundant dashboard overview child, fix breadcrumb title ([4cbf563](https://github.com/jkrumm/basalt-ui/commit/4cbf5637def6b401b2e2cbd04e3ac5d74d711e79))
- render agent demos through PartList and regroup the nav spine ([a26eced](https://github.com/jkrumm/basalt-ui/commit/a26eced0f3ad56b8d8ebac51993dac3d43900fca))
- render playground chat markdown via the content stack ([aa64af6](https://github.com/jkrumm/basalt-ui/commit/aa64af62ef7c3817e39dc262b5ba466c24ae9d5e))
- reskin dark chrome to zinc-charcoal palette ([0004a78](https://github.com/jkrumm/basalt-ui/commit/0004a78d738aaa01f8e35e63e8190fd6ccdfddfb))
- restyle playground and docs to the DESIGN-SPEC identity ([12b2a77](https://github.com/jkrumm/basalt-ui/commit/12b2a77cdadb981543c29b93a2dd4b4f77442288))
- restyle sidebar to framed dense grouped nav ([07d1d2f](https://github.com/jkrumm/basalt-ui/commit/07d1d2fd932baa68bd707cc364924b5b51c00d2e))
- rework notification center into actionable inbox ([71b95a1](https://github.com/jkrumm/basalt-ui/commit/71b95a1f831d429482fd9ab3160bf56b9cf1e44b))
- round out query, notifications, and state ergonomics ([dab3186](https://github.com/jkrumm/basalt-ui/commit/dab3186b72f9c09b027374fc835ea623f90233e7))
- set quotations in italic ([0632731](https://github.com/jkrumm/basalt-ui/commit/063273160c88b8429716953cb3c7bdc011790bda))
- ship the agentic layer — basalt-* rules and the init/sync CLI ([3612cc4](https://github.com/jkrumm/basalt-ui/commit/3612cc4a1a80759251da6ee8bb7cf789cdae88cc))
- showcase thread workspace in playground ([8e25658](https://github.com/jkrumm/basalt-ui/commit/8e2565808645f0ac3916f8481b8d380f1923fe6c))
- tighten design density and unify the card idiom ([cb04e7c](https://github.com/jkrumm/basalt-ui/commit/cb04e7c9bdb10fb3d4c878fbbdb9ff6fc7cde6d5))
- unify markdown rendering on the ./content stack ([040b9be](https://github.com/jkrumm/basalt-ui/commit/040b9beddc1d3b20eac261a85a41f906608f3cba))
- warm-neutral theme, chart kinds, dense shell ([80476c2](https://github.com/jkrumm/basalt-ui/commit/80476c26e33b7994b699b62055ebc475f0c4eb75))
- wire article filtering into the playground content overview ([30f5fa8](https://github.com/jkrumm/basalt-ui/commit/30f5fa8c7f8d5116d0f2aed230fc8daeaf3cfc6b))
- wire breadcrumb parent link to client-side router navigation ([95f2e65](https://github.com/jkrumm/basalt-ui/commit/95f2e653f307ead1c482e5096674be66c4c24b4d))
- wire routes and settings into the command palette ([52204f2](https://github.com/jkrumm/basalt-ui/commit/52204f2e283956980875d0948e0429e4fcbb6c93))
- wire ThemeToggle into playground shell and settings ([048b447](https://github.com/jkrumm/basalt-ui/commit/048b447139844229d679bae0d4b38da524b2d166))

### BREAKING CHANGES

- the raw palette pairs and helpers (ACCENT, BP, FILL, INK,
  NEUTRAL, p, SEMANTIC, SHADOW, STATUS, SURFACE) are no longer exported from
  basalt-ui/tokens or basalt-ui/charts.
- None — useOnlineStatus still works; new hook is additive.
- drops the ./css and ./starlight Tailwind exports. The package is
  now a Mantine framework requiring React 19 and @mantine/core + @mantine/hooks as
  peer dependencies.

# basalt-ui 1.0 — the Mantine pivot

> The 1.0.0 entry above this block is the generated commit record; this is the story.

basalt-ui 1.0 is a ground-up rebuild. The 0.x line was a Tailwind CSS design system; 1.0 replaces
it with an opinionated framework for **Mantine v9 + React 19** apps, extracted from a production
dashboard. Same npm name, clean break: the `./css` and `./starlight` exports are gone, and nothing
from 0.x carries over.

### What you get

- **One provider, one shell.** `BasaltProvider` wires the theme, palette injection, error
  boundary, connectivity, and overlays; `BasaltShell` is a router-agnostic app frame with sidebar,
  mobile nav, breadcrumbs, page header, and an account slot.
- **Charts without Mantine.** A visx chart system (`ZonedLine`, `Bars`, `StackedArea`, `Donut`,
  `MultiLine`, `DualPanel`, `Heatmap`, sparklines) behind the three-tier `--vx-*` token system —
  the `./charts` and `./tokens` subpaths are Mantine-free by machine-enforced boundary.
- **Seven batteries** as opt-in subpaths with their own optional peers: `./query`,
  `./router-tanstack`, `./forms`, `./notifications`, `./commands`, `./data`, `./agent` — plus the
  `./content` prose/docs surface (markdown, code blocks, TOC, article layouts) and a headless
  AI-chat runtime with multi-thread support and a shipped `ThreadWorkspace`.
- **Doctrine as code.** `basalt check-theme`, a shipped oxlint preset with custom design-guard AST
  rules, and a `basalt guard-hook` PreToolUse adapter all share one guard registry — the design
  system says no _before_ review does.
- **Built for coding agents.** `basalt init` scaffolds twelve path-scoped rules, a managed CLAUDE.md
  block, and a `DESIGN.md` seed; the package ships `llms.txt`, `AGENTS.md`, and `basalt info --json`
  so an agent resolves real imports instead of guessing; `basalt sync --check` keeps it all fresh
  in CI.

### Breaking

Everything, deliberately: 0.4.2 had no external consumers. Treat 1.0 as a new library — start from
the README quick-start (`BasaltProvider` + `createBasaltTheme` + the `styles.layer.css` import
order) and let `basalt init` lay down the doctrine.
## [0.4.2](https://github.com/jkrumm/basalt-ui/compare/v0.4.1...v0.4.2) (2026-03-12)

### Bug Fixes

- add sideEffects and provenance to package.json ([3a1e512](https://github.com/jkrumm/basalt-ui/commit/3a1e51219fb500bebe17eb8a9031ec77296fc1d6))
## [0.4.1](https://github.com/jkrumm/basalt-ui/compare/v0.4.0...v0.4.1) (2026-03-12)

### Bug Fixes

- pass NODE_AUTH_TOKEN to npm publish step ([5b3ba0b](https://github.com/jkrumm/basalt-ui/commit/5b3ba0b5f933775a6864af58d2d333bac969d6b8))

# [0.4.0](https://github.com/jkrumm/basalt-ui/compare/v0.3.0...v0.4.0) (2026-03-12)

### Bug Fixes

- add UTM param to docs link in index.css comment ([4945e38](https://github.com/jkrumm/basalt-ui/commit/4945e38cbd28d16dd504ae0b1740fe2f688a268a))
- handle workflow_dispatch ref in publish version check ([5c72b9d](https://github.com/jkrumm/basalt-ui/commit/5c72b9dbbff1c5999b06e8c9dc7b413b70da1702))
- upgrade CI to Node 24, fix CodeRabbit doc issues ([ea97378](https://github.com/jkrumm/basalt-ui/commit/ea97378ac1c061277738f4f2e8849f5f3834341a))

### Features

- add fontsource deps to example-react, rewrite font docs ([067cd76](https://github.com/jkrumm/basalt-ui/commit/067cd76582802d3608b9f9160483e190cb5c45a1))
- fix font preloads on Starlight docs pages ([fb694c3](https://github.com/jkrumm/basalt-ui/commit/fb694c345fdcc165104ff6e4c1fa10cca577e811))
- integrate npm publish into release workflow ([d6e5003](https://github.com/jkrumm/basalt-ui/commit/d6e500326731a954effb97802f7cc6ba87a3085b))
- remove [@font-face](https://github.com/font-face) declarations, delegate font loading to apps ([ea083b4](https://github.com/jkrumm/basalt-ui/commit/ea083b4e12b41d2249a46437167f38ddc697b8f9))
- upgrade to Astro 6 and adopt stable Fonts API ([ee17c45](https://github.com/jkrumm/basalt-ui/commit/ee17c457f9ba48bdcb30b6f55308d433771878b3))

# [0.3.0](https://github.com/jkrumm/basalt-ui/compare/v0.2.2...v0.3.0) (2026-02-28)

### Bug Fixes

- remove --frozen-lockfile from Docker bun install ([b8ee288](https://github.com/jkrumm/basalt-ui/commit/b8ee288d10f04089f7d364caa9575c2c3574dae4))
- remove scope from release commit message to satisfy commitlint ([5c8ca17](https://github.com/jkrumm/basalt-ui/commit/5c8ca17ced4b646ee7b51d7fc263a12e989add60))
- replace @semantic-release/npm with exec to bypass workspace: protocol error ([905dc95](https://github.com/jkrumm/basalt-ui/commit/905dc95de06a1bf9f59ebf3fe9c1e4bfec5c3f6c))
- skip Docker job on release dry run ([f479092](https://github.com/jkrumm/basalt-ui/commit/f479092ff7fa30d442f6d55a2454b7a94a4ad2ac))

### Features

- add OCI labels to Docker images ([cd8fcfb](https://github.com/jkrumm/basalt-ui/commit/cd8fcfb46e079a023065d09fa4b7f8d100a33086))

# Changelog
## [0.2.2](https://github.com/jkrumm/basalt-ui/compare/v0.2.1...v0.2.2) (2026-02-27)

### Performance Improvements

- change font-display from block to swap ([ed485ba](https://github.com/jkrumm/basalt-ui/commit/ed485ba0bdddad77ed6f3e773dc0c565f4a7523d))
## [0.2.1](https://github.com/jkrumm/basalt-ui/compare/v0.2.0...v0.2.1) (2026-02-09)

### Bug Fixes

- add missing language subsets and font weights ([e667d9a](https://github.com/jkrumm/basalt-ui/commit/e667d9af7e63527d807f946e97ac556ad3792255))
- use font-display block to prevent flickering in Astro MPAs ([c3c286f](https://github.com/jkrumm/basalt-ui/commit/c3c286ffc41db5ebe3bdec0f45523c02baa3e7fa))

# [0.2.0](https://github.com/jkrumm/basalt-ui/compare/v0.1.0...v0.2.0) (2026-02-09)

### Features

- enhance package exports and peer dependencies ([d34a2cf](https://github.com/jkrumm/basalt-ui/commit/d34a2cf38f30d25ab759d6e7922a737f163104f8))
- integrate fonts and improve CSS architecture ([b95fc24](https://github.com/jkrumm/basalt-ui/commit/b95fc24d8c6bcc1357e77ba9cfbadae0348f33ab))
- **JK-34:** add `shadcn` and `tw-animate-css` to basalt-ui dependencies ([20c5a10](https://github.com/jkrumm/basalt-ui/commit/20c5a10f2c9d0fda9eed1e2be3d0d16fca6253ff))

# 0.1.0 (2025-12-12)

### Features

- add Starlight compatibility with dedicated CSS file c16087c
- add Tremor Raw compatibility with enhanced color system 9e74979
- added foundation palette architecture and foreground color pairings 2efa222
- added Tailwind Typography integration and Tremor styling 1ec6f05
- adopt Nord Aurora colors and Frost blue as primary accent 3b1f44d, closes #81a1c1 #81a1c1 #5e81ac
- **basalt-ui:** implement mature OKLCH-based volcanic design system 1ad67b1
- introduce Basalt UI a Tailwind CSS design system fe4db96
- **JK-32:** rewrite basalt-ui README and metadata d1b6b90
- refine OKLCH color tokens for improved contrast and consistency aedf443
- replace Tailwind preset with @tailwindcss/typography integration 120c80e

All notable changes to basalt-ui will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/),
and this project adheres to [Semantic Versioning](https://semver.org/).
