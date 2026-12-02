# Trial 3 verdict: the CBBI app and the site trial

Date: 2026-12-02. Package: `basalt-ui-2.29.0.tgz` packed from master 1a47c06ba (`docs/v3/verdicts/trial-3-kit.md`).
Apps: `~/SourceRoot/basalt-trial-cbbi-3` (Issues 4298 setup, 4301 build) and `~/SourceRoot/basalt-trial-site-1`
(Issues 4299 setup, 4300 build). Frame boards of this verdict: `~/.local/state/basalt-trial-3-verdict/trial-3/board.html`
and `~/.local/state/basalt-trial-3-verdict/site-1/board.html`, each with the reviewer's `last.json` and `detect.json`.

## Verdict

**Both products are good, and the package did most of the work. Neither is release-clean: the open P1s that the
package causes are eleven plan rows, all in `rc-release`'s `after` list.**

- Trial 3 meets every bullet of its brief but one, and that one is the package's: the price line cannot carry the
  source's rainbow because `colorBy` takes only the status ramp (`rc-t3-charts`). A lead with the tarball alone built
  a linked, dense, bilingual dashboard with a live page in about 30 minutes, after a 4-minute setup.
- The site meets its brief except "a page with nothing interactive ships no script" (1.9 kB gzip of inline script on
  every page, no option: `rc-t3-weight`) and notes that look as good as articles (plain Markdown gets none of the MDX
  parts: `rc-t3-site-content`). Setup took under 2 minutes, the build about 25.
- The weak spot is the path into a profile, not the parts. Trial 3's setup with `--locales` left a scaffold that fails
  its own lint, and the site profile is set up and messaged as if it were an app. Both are rows.
- One defect is a repeat: trial 2 and trial 3 both drew an empty arm over loaded object data (`rc-t3-empty-object`).

## Trial 3 against its brief

| Brief                                                                                                         | Seen in the frames                                                                                                 | Verdict                                                                                       |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Log price colored by the CBBI, confidence 0 to 100 in the same view, halvings, presets, navigator, since 2011 | all there; the color runs good, warn, bad, and its middle reads olive in light                                     | met, with the package's ramp instead of the rainbow                                           |
| Diminishing returns, on by default, as a switch                                                               | a filter-bar switch, on; the README explains the regression-adjusted series                                        | met                                                                                           |
| Configurable metric set, given default                                                                        | `field.multi` on the device, five on, four off                                                                     | met                                                                                           |
| One compact, dense view, each metric with figure and history                                                  | hero, nine metric cells with figure, delta and line, the cycles table, no empty cards                              | met                                                                                           |
| Cycles table linked to the charts both ways                                                                   | one `useChartFocus` across hero, nine cells and the table                                                          | met (the builder's own frames; my round is rest-only)                                         |
| One cursor, rich tooltips                                                                                     | shared cursor; hero tooltip reads price, score and counted metrics                                                 | met                                                                                           |
| Record beside the table with figures, chart and a saved note; one task over the page                          | `detail` peek with figures, its own chart and a note; CSV export as an overlay                                     | met, but the peek covers the page at 1800 instead of sitting beside the table (`rc-t3-parts`) |
| Latest price and score every minute, freshness shown                                                          | `liveQuery` ticker 60 s against the local server                                                                   | met                                                                                           |
| Live page: pushed ticks, connection state, a picture when it drops                                            | `createChannel`, `ConnectionIndicator`, "Drop the feed for 10 s"; with no server the page says so and keeps trying | met                                                                                           |
| English and German, the package's texts included                                                              | Lingui catalogues plus `basalt-ui/messages/de`                                                                     | met (setup cost: `rc-t3-locale-setup`)                                                        |
| One device preference that survives a reload                                                                  | metric set and mode (fields with `persist`), language and notes (`persisted`)                                      | met                                                                                           |
| Dense and compact                                                                                             | at 390 the metric strip pairs cells and the table turns into cards                                                 | met                                                                                           |

Where the builder put state, first and final (the brief's question): the metric selection, a filter, went into a
`defineControls` field on the device lane (`url: false, persist: true`), the time window and the open cycle into URL
fields (the cycle with `history: 'push'`), the device preferences (language, export range, cycle notes) into
`persisted` stores. There is no per-person setting: the app has no user, so the notes are per device and nothing used
a synced state. The panel family (the `detail` peek and its phone sheet), the polled query (`liveQuery` ticker) and the
pushed feed (`createChannel`) all worked from the docs alone; the one stumble was the `Freshness` class written as
`{ class: 'static' }` (FRICTION 15, fixed here in the doc).

## The site against its brief

| Brief                                                                                                                                                         | Verdict                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Landing page with its own look                                                                                                                                | met: a statement, a "right now" slip and a dated log on the package's type and spacing; the scale stops at 30 px, so the identity is layout (`rc-t3-site-content`) |
| Four MDX articles with code in two languages, a table, a callout, a captioned figure, a chart, an interactive part, TOC, date, reading time, tags, tag filter | met; the filter is prerendered tag pages; MDX code lost its colors until the builder wrapped it (`rc-t3-site-content`)                                             |
| Notes from plain Markdown that look as good                                                                                                                   | partly: same type and layout, no copy button, anchors or table scroller (`rc-t3-site-content`)                                                                     |
| Projects, about                                                                                                                                               | met; the skill has no page type for either                                                                                                                         |
| Light and dark, feed, sitemap, title, description and share image per page                                                                                    | met, with satori, resvg, `@astrojs/rss` and `@astrojs/sitemap` chosen by the builder: the package says nothing about them                                          |
| Good on a phone and on a wide screen                                                                                                                          | met, except the copy button over code at 390 (`rc-t3-site-content`)                                                                                                |
| A page with nothing interactive ships no script                                                                                                               | not met: 1.9 kB gzip inline on every page; the explorer page ships 78.7 kB and the chart page 217.1 kB of module script (`rc-t3-weight`)                           |

Which pages ship script, from the build: every page carries the inline theme boot and the listeners of the theme
switch, menu and copy button; `/writing/retries-without-stampedes/` adds the backoff explorer island (React and
Astro's loader), `/writing/what-a-page-weighs/` the package's `Chart` tag, a client-only island. For the owner's
port of his own site, the gaps are the same rows: `.md` notes, a larger display size for a custom landing page, tag
links, a recipe for feed, sitemap and share image, and the script weight.

## Reviewer scores

Fresh `basalt-design-reviewer` rounds on rest frames at 1800x1200 and 390x844, light and dark, shot from `dist/` with
no feed server (`basalt-ui shot … --dist dist --states rest`). `shot detect`: trial 3 90 (one P1), the site 20 P1.

| App                                    | Score | P1  | Package-caused | App-caused | Artefact of this round |
| -------------------------------------- | ----- | --- | -------------- | ---------- | ---------------------- |
| Trial 3 (`/`, `/?cycle=2018`, `/live`) | -112  | 21  | 9              | 6          | 6                      |
| Site (20 routes)                       | -353  | 42  | 36             | 6          | 0                      |

- Trial 3, package-caused: no Retry on two frames of one failed query and the phone table's error arm leaves 51 % of
  its height empty (`rc-t3-parts`), the record peek covers hero, cards and five table columns at 1800 (4 P1,
  `rc-t3-parts`), the range navigator drawn in the accent at rest (`rc-t3-parts`), the 2024 halving caption crossed by
  its marker (`rc-t3-charts`). App-caused: a cycle figure of 87 with no "/100" (2), the bare page title "Dashboard",
  metric cards with no sentence on which way is good (2), five cards of one shape with no table view. Artefacts: rest
  only, so five Craft 7 "no hover crop" P1s; no feed, so `/live` shows no last tick (Communication 5).
- Site, package-caused: the rubric is an app-card rubric. Craft 2 (at most three font sizes) is 20 P1 on prose;
  code that scrolls at 390 is charged as clipped (6); a closed `<details>` table of contents is read as overlap (4);
  short tag pages are "empty regions" (5); a prose table wrapping at 390 (1). All of it is `rc-t3-shot`, which gives
  the site profile a content rubric. App-caused: three bare section titles, the landing log's long name wrapping at
  390, the hand-drawn timeline (Expression 1, the reviewer's own judgement call), eight project cards with no table.
- The trial 3 builder's own reviewer round scored -91 with 19 P1 before its fixes; `shot detect` had scored that
  round 100. The reviewer, not detect, is what found the app's defects in both trials.

## Did the package do the work

### Setup time

|                                    | Trial 2 (app)                                              | Trial 3 (app)                                                      | Site trial                         |
| ---------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------- |
| Scaffold to green doctor and build | about 6 s of `init`, then a failed first build (two peers) | about 4 minutes with `--locales`, most of it wiring Lingui by hand | under 2 minutes, plus 2 of probing |
| Setup lead session                 | not recorded                                               | 10 minutes (07:45 to 07:55)                                        | 6 minutes (07:45 to 07:51)         |
| Build lead session                 | not recorded                                               | 41 minutes; the log says 30 from docs to final shots               | 25 minutes                         |

### What the leads read, and when (from the sessions)

| Session            | Skills and rules                                                                                                                                                                                                              | Docs                                                                                                                                                                                                                                                                                                                 | Where it guessed or read the package source                                                                                                  |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 4298 trial 3 setup | after `init` (+12 s): `basalt-app` SKILL.md, `references/setup.md`, `recipes.md`, `testing.md`                                                                                                                                | `docs recipes/localise-app`, `basalt-provider`, `de`, `quality`, `expect-shell-invariants`, `testing`, `configs/oxfmt.json`                                                                                                                                                                                          | Lingui config, CLI, Vite plugin and `.po` types from memory and the installed packages' types (FRICTION 2); grepped the package for "lingui" |
| 4301 trial 3 build | at start: `DESIGN.md`, every `.claude/rules/basalt-*`, `basalt-design`, `basalt-charts`, `basalt-app` SKILL.md, then `basalt-charts` references `advanced`, `linked-parts`, `custom-marks`; never a `basalt-design` reference | `basalt-ui parts`, then about two dozen part docs in its first two minutes (`cartesian-chart`, `range-navigator`, `use-chart-focus`, `define-controls`, `app-shell`, `chart-card`, `data-table`, `col`, `live-query`, `create-channel`, `stat-cell`, `persisted`, `recipes/localise-app` and more); `lines` at 08:08 | `Freshness` read from the package's source (FRICTION 15), `naming` from `lines.md`'s signature (19)                                          |
| 4299 site setup    | `basalt-site` SKILL.md, the AGENTS block, `basalt-site` and `basalt-tokens` rules right after `init`                                                                                                                          | `docs static-site`, `basalt-astro`, `astro` (found only through doctor), `llms.txt`, `Prose`, `Site*`                                                                                                                                                                                                                | doctor's check 5 read in `dist/cli/doctor/wiring.js` (FRICTION 4)                                                                            |
| 4300 site build    | every rule and SKILL.md at start                                                                                                                                                                                              | `astro.md` and 24 docs in one batch (`site-*`, `prose`, `toc`, `basalt-shiki`, `chart-card`, `sparkline`) in the first ten seconds                                                                                                                                                                                   | `dist/static/index.d.ts` for `Prose`'s home (9), `dist/cli/doctor/install.js` for the island refusal (12)                                    |

No lead loaded a basalt skill through the Skill tool: all four read the placed `SKILL.md` files with `cat` and followed
their links. Every lead ran `/review`; both build leads ran `basalt-ui shot` (trial 3 seven rounds, the site one) and
trial 3 spawned the `basalt-design-reviewer` by name, which trial 2 could not.

### Trial 2 and trial 3

|                          | Trial 2 (2026-11-24)                                       | Trial 3 (2026-12-02)                                                                                            |
| ------------------------ | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Package                  | 2.29.0 tarball of the freeze wave                          | 2.29.0 tarball of master 1a47c06ba (after the RC wave)                                                          |
| Brief                    | CBBI analysis, four pages                                  | CBBI dashboard plus record panel, live page, two languages, a device preference                                 |
| FRICTION entries         | 31 (setup 7, pages 8, shots 9, review 7)                   | 31 (setup 14, build 17)                                                                                         |
| First build after `init` | failed: two shell peers not installed                      | green; with `--locales`, lint failed 17 times on `init`'s own files                                             |
| Docs per part            | "excellent", five types grepped from `dist`                | `parts` and `docs <Name>` enough to write both pages in one pass                                                |
| Reviewer                 | not spawnable; a general-purpose stand-in scored 0 (30 P1) | spawned by name: -91 (19 P1), then fixed to the app's limit; this verdict's round -112 (21 P1, 9 the package's) |
| Repeat defect            | `empty` with object data (22, 26)                          | the same rule again (28): `rc-t3-empty-object`                                                                  |
| Strongest part           | the first `shot` round looked finished                     | `useChartFocus` linking hero, nine cells and table both ways; `detail` peek and phone sheet in a few lines      |

## FRICTION, entry by entry

Kinds: **pkg** a package defect, **docs** a docs or skill gap, **cli** a CLI gap, **not ours**. "Here" is a commit of
this Issue's PR.

### Trial 3 (`basalt-trial-cbbi-3/FRICTION.md`)

| #   | Entry                                                                          | Kind          | Disposition                                                                                                   |
| --- | ------------------------------------------------------------------------------ | ------------- | ------------------------------------------------------------------------------------------------------------- |
| 1   | `--locales` scaffold fails its own lint                                        | cli           | `rc-t3-locale-setup`                                                                                          |
| 2   | localise recipe is not a setup guide                                           | docs          | `rc-t3-locale-setup`                                                                                          |
| 3   | strict compile and doctor check 11 contradict                                  | pkg           | `rc-t3-locale-setup`                                                                                          |
| 4   | the hook refuses the fix doctor suggests                                       | pkg           | `rc-t3-locale-setup`                                                                                          |
| 5   | the doctor gate misses a new string                                            | cli           | `rc-t3-locale-setup`                                                                                          |
| 6   | a literal in a module constant passes the lint                                 | pkg           | `rc-t3-lazy-labels`                                                                                           |
| 7   | the hook lints each single edit                                                | pkg           | `rc-t3-edit-hook`                                                                                             |
| 8   | peers not "saved exactly"                                                      | docs          | here: README and `init --help` say a pin is saved exactly and a range as the range                            |
| 9   | `lucide-react` arrives unannounced                                             | docs          | here: the README's App peer row lists it                                                                      |
| 10  | create-vite leftovers stay                                                     | cli           | `rc-t3-init-app`                                                                                              |
| 11  | no test lane                                                                   | cli           | `rc-t3-init-app`                                                                                              |
| 12  | formatter installed but not configured; formatting breaks the token sheet      | cli           | the token sheets: here (init ignores every recorded token output); preset and format script: `rc-t3-init-app` |
| 13  | an empty app's bundle is large                                                 | pkg           | `rc-t3-weight`                                                                                                |
| 14  | circular-import warning, lint runs oxlint twice; version reads 2.29.0          | cli; not ours | `rc-t3-init-app`; the version is the release's (`rc-release`)                                                 |
| 15  | `liveQuery`'s doc does not list the classes                                    | docs          | here: the doc names the four classes                                                                          |
| 16  | a lazy header read before a catalogue: blank page                              | pkg           | `rc-t3-lazy-labels`                                                                                           |
| 17  | an overlay `title` is a plain string                                           | pkg           | `rc-t3-lazy-labels`                                                                                           |
| 18  | no column kind prints a time of day                                            | pkg           | `rc-t3-parts`                                                                                                 |
| 19  | `Sparkline` focus marks one day of a held run; a small `Lines` labels its line | pkg           | `rc-t3-charts`                                                                                                |
| 20  | `colorBy` takes only the status ramp                                           | pkg           | `rc-t3-charts`                                                                                                |
| 21  | `control-home` on a dialog's own choice                                        | pkg           | `rc-t3-parts`                                                                                                 |
| 22  | `StatCell chart` is a function, the example passes a value                     | docs          | here: the `StatGroup` example passes a chart function                                                         |
| 23  | a line chart's y axis starts at zero                                           | pkg           | `rc-t3-charts` (a breaking default)                                                                           |
| 24  | `shot` cannot shoot a page with an open stream                                 | cli           | `rc-t3-shot`                                                                                                  |
| 25  | forced shot states hand over data the type does not allow                      | pkg           | `rc-t3-shot`                                                                                                  |
| 26  | the phone section bar draws sections, not items                                | pkg           | `rc-t3-parts`                                                                                                 |
| 27  | the edit hook again                                                            | pkg           | `rc-t3-edit-hook`                                                                                             |
| 28  | `empty` on object data always holds                                            | pkg           | `rc-t3-empty-object`                                                                                          |
| 29  | reviewer findings inside parts                                                 | pkg           | `rc-t3-parts`, the events caption `rc-t3-charts`                                                              |
| 30  | a `ChartCard` title twice in the DOM                                           | pkg           | `rc-t3-parts`                                                                                                 |
| 31  | `shot` leaves `.basalt/last-shot.json` untracked                               | cli           | here: `init` ignores it                                                                                       |
| -   | range navigator handles stick out of the strip                                 | pkg           | `rc-t3-parts`                                                                                                 |
| -   | the release cooldown refused Playwright 1.65.2                                 | not ours      | none                                                                                                          |

### Site trial (`basalt-trial-site-1/FRICTION.md`)

| #   | Entry                                                                                                                               | Kind      | Disposition                                                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------- |
| 1   | the README has no quick start for a site                                                                                            | docs      | here: a site paragraph in the quick start naming `docs/astro.md`; `llms.txt` entries: `rc-t3-site-setup` |
| 2   | the setup instructions arrive after the setup                                                                                       | docs      | here (the README paragraph)                                                                              |
| 3   | `init` leaves React uninstalled                                                                                                     | cli       | here: the site profile installs `react` and `react-dom`                                                  |
| 4   | a pages-only site fails doctor check 5                                                                                              | cli       | here: an `.astro` page counts as a lint file                                                             |
| 5   | `init` and `doctor` name app things                                                                                                 | cli       | `rc-t3-site-setup`; the missing reviewer `rc-t3-shot`                                                    |
| 6   | the starter page ignores the seeded layout; no favicon slot                                                                         | cli       | `rc-t3-site-setup`                                                                                       |
| 7   | `check` does not type check                                                                                                         | cli       | `rc-t3-site-setup`                                                                                       |
| 8   | the formatter breaks the token sheet                                                                                                | cli       | here: `init` ignores the token outputs                                                                   |
| 9   | docs and behaviour differ: saved exactly, the `basalt` key, `shots-*/`, `Prose`'s subpath, `static-site.md`, `site`, `// @ts-check` | docs, cli | saved exactly and `shots-*/`: here; the rest `rc-t3-site-setup`                                          |
| 10  | every page ships inline script; an unused bundle                                                                                    | pkg       | `rc-t3-weight`                                                                                           |
| 11  | MDX code loses its colors                                                                                                           | pkg       | `rc-t3-site-content`                                                                                     |
| 12  | doctor refuses `Slider` and `Switch` in an island                                                                                   | pkg       | here: the forms parts of the Astro table are allowed in a site root                                      |
| 13  | lint does not know `focus-ring`, `min-h-ctl` in an island                                                                           | pkg       | `rc-t3-site-content`                                                                                     |
| 14  | `SitePostList` uses `text-xl`                                                                                                       | pkg       | here: `text-lg` (and in `SiteChangelog`)                                                                 |
| 15  | the copy button covers code on a phone                                                                                              | pkg       | `rc-t3-site-content`                                                                                     |
| 16  | plain Markdown gets none of the MDX parts                                                                                           | pkg       | `rc-t3-site-content`                                                                                     |
| 17  | `SiteArticle` without a TOC is not centred                                                                                          | pkg       | here: the single column centres                                                                          |
| 18  | a landing page has little to work with                                                                                              | pkg       | `rc-t3-site-content`                                                                                     |
| 19  | tags, projects and about, share images, feed, sitemap, `@astrojs/mdx`                                                               | docs, cli | `rc-t3-site-content`; `@astrojs/mdx` `rc-t3-site-setup`                                                  |
| 20  | `shot` and `detect` on a content site                                                                                               | cli       | `rc-t3-shot`                                                                                             |
| 21  | the `Chart` tag: `period`, labels at 390, 217 kB                                                                                    | pkg       | `rc-t3-charts`, the weight `rc-t3-weight`                                                                |
| 22  | an `<img>` SVG cannot use tokens                                                                                                    | docs      | `rc-t3-site-content` (the skill says so and points to inline SVG)                                        |
| -   | `create astro` pins an Astro the cooldown refuses; a nested worktree reads the parent's `tsconfig`                                  | not ours  | none                                                                                                     |

## Fixed in this PR

- `init` writes every recorded token output into the formatter ignore, and ignores `shots-*/` and
  `.basalt/last-shot.json` beside a Vite or an Astro config.
- The site profile installs `react` and `react-dom`; doctor check 5 counts an `.astro` page; doctor check 1 admits the
  forms parts of the Astro table (`Slider`, `Switch`) in a site root.
- `SitePostList` and `SiteChangelog` titles use `text-lg`; `SiteArticle` without a TOC or nav centres its column.
- README: a site paragraph in the quick start, `lucide-react` in the App peer row, the saved-exactly sentence made true;
  `init --help` the same; `liveQuery` names its four classes; the `StatGroup` example passes a chart function.

## Plan rows, all in `rc-release`'s `after`

| Row                  | Entries                                                                              |
| -------------------- | ------------------------------------------------------------------------------------ |
| `rc-t3-locale-setup` | trial 3: 1 to 5                                                                      |
| `rc-t3-lazy-labels`  | trial 3: 6, 16, 17                                                                   |
| `rc-t3-edit-hook`    | trial 3: 7, 27                                                                       |
| `rc-t3-init-app`     | trial 3: 10, 11, 12, 14                                                              |
| `rc-t3-site-setup`   | site: 1, 5, 6, 7, 9, 19                                                              |
| `rc-t3-site-content` | site: 11, 13, 15, 16, 18, 19, 22                                                     |
| `rc-t3-weight`       | trial 3: 13; site: 10, 21                                                            |
| `rc-t3-charts`       | trial 3: 19, 20, 23, 29; site: 21                                                    |
| `rc-t3-empty-object` | trial 3: 28; trial 2: 22, 26                                                         |
| `rc-t3-parts`        | trial 3: 18, 21, 26, 29, 30, the navigator handles; reviewer: Retry, peek, navigator |
| `rc-t3-shot`         | trial 3: 24, 25; site: 5, 20; reviewer: the site rubric                              |

The built apps stay where the owner can see them: `basalt-trial-cbbi-3/dist` and `basalt-trial-site-1/dist`, both
rebuilt from origin/master on 2026-12-02 for this verdict.
