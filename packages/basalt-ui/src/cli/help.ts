/**
 * `USAGE` + the per-command flag schema — split out of `src/cli/index.ts` (C2) so the dispatcher
 * file holds routing only.
 *
 * Every flag each subcommand accepts, as a `node:util` `parseArgs` options schema — one per
 * command, replacing a hand-rolled flag table + a value-flag lookahead set + a manual scan.
 *
 * An unrecognized flag used to be SILENTLY IGNORED and the command exited 0: a typo'd flag ran the
 * command normally and reported success, `doctor --json` printed the human report.
 * That is the same fail-open shape `--version` had, and it is worse on a CLI agents drive
 * programmatically, where a typo'd gate reads as a passing gate.
 */
import { parseArgs } from 'node:util'

export const COMMAND_OPTIONS: Record<
  string,
  Record<string, { type: 'string' | 'boolean'; multiple?: boolean }>
> = {
  init: {
    profile: { type: 'string' },
    root: { type: 'string', multiple: true },
    'tokens-out': { type: 'string' },
    'tokens-json-out': { type: 'string' },
    extra: { type: 'string' },
    accent: { type: 'string' },
    neutral: { type: 'string' },
    vibrancy: { type: 'string' },
    selector: { type: 'string' },
    'no-install': { type: 'boolean' },
    start: { type: 'boolean' },
    tauri: { type: 'boolean' },
    native: { type: 'string' },
    harness: { type: 'string' },
    locales: { type: 'string' },
    agents: { type: 'string' },
    design: { type: 'string' },
    catalogs: { type: 'string', multiple: true },
  },
  sync: {
    force: { type: 'boolean' },
    check: { type: 'boolean' },
  },
  remove: {
    force: { type: 'boolean' },
  },
  doctor: {},
  docs: {},
  parts: { json: { type: 'boolean' } },
  migrate: {
    from: { type: 'string' },
    profile: { type: 'string' },
    json: { type: 'boolean' },
    check: { type: 'boolean' },
  },
  lint: {
    file: { type: 'string', multiple: true },
    agent: { type: 'boolean' },
    changed: { type: 'boolean' },
    stats: { type: 'boolean' },
    baseline: { type: 'boolean' },
    rename: { type: 'string', multiple: true },
    hook: { type: 'string' },
    'no-oxlint': { type: 'boolean' },
  },
  'tokens:css': {
    out: { type: 'string' },
    check: { type: 'boolean' },
    accent: { type: 'string' },
    neutral: { type: 'string' },
    vibrancy: { type: 'string' },
    surfaces: { type: 'string' },
    selector: { type: 'string' },
    accents: { type: 'string' },
    pick: { type: 'string' },
    extra: { type: 'string' },
    format: { type: 'string' },
    // The 2.x flags stay PARSEABLE so `tokensCss` can exit 1 naming `--selector`, their successor,
    // rather than the generic unrecognized-flag line.
    only: { type: 'string' },
    'selector-attribute': { type: 'string' },
    'selector-class': { type: 'string' },
    'light-class': { type: 'string' },
    'dark-value': { type: 'string' },
    'light-value': { type: 'string' },
    'default-scheme': { type: 'string' },
    'media-fallback': { type: 'boolean' },
  },
  'fonts:css': { out: { type: 'string' }, check: { type: 'boolean' } },
  diagram: { out: { type: 'string' }, check: { type: 'boolean' } },
  shot: {
    base: { type: 'string' },
    dist: { type: 'string' },
    out: { type: 'string' },
    states: { type: 'string' },
    'local-storage': { type: 'string', multiple: true },
    api: { type: 'string', multiple: true },
    header: { type: 'string', multiple: true },
    cookie: { type: 'string', multiple: true },
    'expect-status': { type: 'string', multiple: true },
    wait: { type: 'string' },
    'auto-anchors': { type: 'boolean' },
    landing: { type: 'string' },
    film: { type: 'boolean' },
    profile: { type: 'string' },
    'own-states': { type: 'boolean' },
    'api-allow-writes': { type: 'boolean' },
    lint: { type: 'string' },
    facts: { type: 'string' },
    verdict: { type: 'string' },
  },
}

/** The first flag `cmd` does not accept, or null. Unknown commands return null — the dispatcher's
 * default branch already names those. */
export function unknownFlag(cmd: string, flags: readonly string[]): string | null {
  const options = COMMAND_OPTIONS[cmd]
  if (options === undefined) return null
  try {
    parseArgs({
      args: [...flags],
      options,
      strict: true,
      allowPositionals: cmd === 'shot' || cmd === 'docs' || cmd === 'diagram',
    })
    return null
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const match = /'(-{1,2}[^']+)'/.exec(message)
    return match?.[1] ?? flags.find((f) => f.startsWith('-')) ?? flags[0] ?? null
  }
}

/** The one usage string — printed by `basalt help` / `--help` / `-h` AND the unknown-command fallback. */
export const USAGE =
  'Usage: basalt-ui <--version | init --profile <tokens|site|bridge|parts|app> [--root <path>]… [--no-install] |\n' +
  '                  sync [--check] [--force] | remove [--force] |\n' +
  '                  doctor | migrate --from <x.y.z> --profile <p> [--json] [--check] |\n' +
  '                  lint [--file <p>… | --changed | --stats [--rename <old>=<new>…] | --baseline] | tokens:css | fonts:css |\n' +
  '                  eject <name | --all | --adopt <path>> --reason <why> | eject --lower | add <block>… [--dir <path>] | add --list |\n' +
  '                  diagram <spec module> --out <dir> [--check] |\n                  docs <name> | parts [--json] |\n                  shot <route…> | shot detect | help>\n\n' +
  'tokens:css [--accent <#hex>] [--neutral <zinc|neutral|stone|slate>] [--vibrancy <-4..5>] [--surfaces <default|bright|deep>]\n' +
  '           [--selector <:root[attr]> | --accents <name,…> | --pick <token,…>] [--extra <file>] [--format <css|json|dtcg>] [--out <path>] [--check]\n' +
  '  Emit the --basalt-* stylesheet (stdout unless --out). Defaults emit the stock identity; commit the output as your tokens file.\n' +
  '  --format json emits the resolved #hex per opaque role and scheme, for manifests, theme-color metas and email.\n' +
  '  --format dtcg --out <dir> writes DTCG 2025.10 light, dark, increased-contrast and scalars files and a resolver, for Swift, React\n' +
  '    Native and Rust, alpha mixes as colors with alpha; no --selector, --accents or --pick.\n' +
  '  --surfaces bright sets a near-white work surface, darker wells and white raised planes, so frame, page\n' +
  '    and well stand apart; a card takes the page color and is drawn by its ring. The default is unchanged.\n    `deep` is near black in dark.\n' +
  '  --selector scopes a tenant sheet (only the roles that differ from the default) to a `:root[…]` selector.\n' +
  '  --accents emits the accent sheet instead: one :root[data-accent=<name>] block per named accent (blue, violet, rose,\n' +
  '    orange, green, teal) against the base the other flags set; import it after tokens.css. Without it no accent ships.\n' +
  '  --pick canvas,ink,good emits only those tokens and the ones their values reference, with the same light,\n' +
  '    dark and OS-dark blocks: for a standalone HTML document that loads no basalt sheet.\n' +
  '  --extra emits your app-owned tokens (src/basalt.tokens.ts) to --out.\n' +
  '  --check writes nothing and exits 1 when --out differs from what would be emitted (a CI gate).\n' +
  '  Negative values take the = form: --vibrancy=-2.\n' +
  '\n' +
  'fonts:css [--out <path>] [--check]\n' +
  '  Emit the shipped --basalt-font-* stacks as plain CSS, for an app that changes them. The faces\n' +
  '  are basalt-ui/fonts.css.\n\n' +
  'diagram <spec module> --out <dir> [--check]\n' +
  '  Write every scene of the diagrams the module exports (a SiteDiagram story) as <id>-<scene>.light.svg\n' +
  '  and .dark.svg with plain colors and no motion, for a README. --check writes nothing and exits 1 when a\n' +
  '  file differs; a spec that names a missing node or leaves the canvas exits 1 with the scene and the node.\n\n' +
  'docs <name>\n' +
  "  Prints one part's doc from this package's docs/: its frontmatter name (StatCard, useControl), its file\n" +
  '  stem (stat-card), or recipes/<stem> (a recipe stem alone too). An exact name wins over a case-insensitive\n' +
  '  one. A type a signature names (LinkHref, MeterSpec) prints its definition, its import or "not exported"\n' +
  '  and the parts that take it; a part wins over a type of the same name, and type:<Name> asks for the type.\n' +
  '  Exits 1 and names the nearest parts and types when nothing matches.\n\n' +
  'parts [--json]\n' +
  '  One line per part: name, import specifier, use when. --json prints an array of\n' +
  '  {name, useWhen, neverWhen, instead, import, doc}.\n\n' +
  'shot <route…> (--base <url> | --dist <dir>) --out <dir> [--states <list>] [--landing <routes>] [--film] [--profile app [--own-states]]\n' +
  '  Render routes in Chromium (Playwright from YOUR project: playwright, @playwright/test or playwright-core,\n' +
  '  here or in any workspace package that declares it) and write\n' +
  '  board.html, metrics.json and png/* — every anchor × light/dark × the manifest viewports ×\n' +
  '  rest, hover, focus, keys, tooltip, empty, loading, error. `keys` focuses a chart or row host, presses its\n' +
  '  arrow key twice, shoots the frame and logs the live text and focus; a page error is a named defect, under a URL state too (the state and the stack). An anchor is a data-shot element, else the\n' +
  '  outermost stat-card, chart-card, data-table, section, card or board data-slot, plus each open dialog-content,\n' +
  "  alert-dialog-content, drawer-content or peek panel; a hover, focus, keys or tooltip step under an open overlay is absent. Of one grid's (else\n" +
  "  parent's) plain card slots only the first six are anchors, the rest are in the full-page shot. Viewports come from\n" +
  '  .basalt/manifest.json (default 1800x1200 and 390x844; --profile app: four widths, below). --dist serves a built SPA dir itself.\n' +
  "  A round run in a root that is a `site` (the directory it runs in, or the manifest's roots under it) anchors each page's article, each section outside an article and each landing block with no data-shot (main when\n" +
  '  there are none), and writes rubric "content" to metrics.json: detect then reads it with no text-size cap and no empty-region rule.\n' +
  '  Where that directory holds a site beside an app, each served page decides (a static site part marks it) and the run says which it\n' +
  '  chose; the rubric is "content" only when every page is a site page.\n' +
  '  --out must resolve inside the project (the app dir in a monorepo, not the repo root); routes are\n' +
  '  separate arguments (zsh does not word-split $ROUTES).\n' +
  '  --out is required and must not exist yet: every round writes a fresh dir (shots-1, shots-2, …).\n' +
  '  .basalt/last-shot.json records the latest round (at, out, round, ok).\n' +
  '  empty, loading and error reload the route with ?shot-state=<state>; a frame whose phase is the query obeys, other text through\n' +
  "  shotState() from basalt-ui/data (only under the runner; its empty keeps the data's shape). A state crop equal to rest is `states-ignored`, or a P2 where rest already draws that state.\n" +
  '  A real, signed-in app: [--local-storage <key>=<@env:NAME|@file:path>]… seeds localStorage (app origin\n' +
  '  only) before any page script; [--api <prefix>=<origin>]… (with --dist) proxies GET/HEAD under that\n' +
  '  prefix to the origin (other methods get 405 unless --api-allow-writes); a round asks each 2xx GET answer once (not event\n' +
  '  streams, writes runs or --film); [--header <name>=@env:NAME]… is\n' +
  '  added to every proxied request, to EVERY --api origin (never on a navigation; https required, loopback excepted);\n' +
  '  [--cookie <name>=<@env:NAME|@file:path>]… sets a cookie on the browser for the app origin before the first request, so a cookie session\n' +
  '  opens the gate (a document load carries it, which --header never does) and rides to every --api call; with --base the origin must be https (loopback excepted);\n' +
  '  [--expect-status <status[,status]>]… names the statuses the run wants (a lock screen is what a 401 draws): the call is\n' +
  '  still logged, but it no longer fails the page; it reads --api calls only;\n' +
  '  [--wait <ms|networkidle>] adds ms of settle after the anchors render (a page goes to load, waits up to 3 s for its first anchor, then settles 300 ms), or\n' +
  '  `networkidle` to also wait up to 5 s for the network (a page with an open stream never idles and shoots anyway); [--auto-anchors] crops\n' +
  '  each card and table over 120×60 px (else main, section, header, form) on a page with no anchor. Values are never printed or\n' +
  '  written; a redirect, 401/403/404, 5xx or dead API fails every shot of that page unless --expect-status names it. Shots of real data go to the\n' +
  '  reviewer subagent and so to its model provider: point --api at staging or synthetic data when the\n' +
  "  app holds other people's data. [--landing </,/route>] names the pages that sell (default / on a content round):\n" +
  '  metrics.json records them for the site reviewer. Each route also gets one first-screen\n' +
  '  crop per scheme (_fold): 1440x900, and 390x844 for a phone viewport (always both on a landing route). [--film] also\n' +
  '  films each of those routes with motion on (every other shot has reduced motion): 1440x900, light, the load\n' +
  '  animations at 0 to 1500 ms and a pair 600 ms apart at four scroll positions, in film/ and metrics.json film.\n' +
  '  Then the live window: the first picture on the first screen shot at 0, 1, 2.5 and 5 s from a fresh load, and the\n' +
  '  layout shifts with no input in those seconds, in film[].live (shot detect: motion-1/still-picture, motion-2/jump).\n' +
  '  JavaScript-driven motion cannot be seeked: a time frame shows what the clock gave it. [--profile app] (an app root;\n' +
  "  a site root refuses it) shoots 390x844, 1024x768, 1280x800 and 1800x1200 whatever the manifest's viewports say, and\n" +
  '  after the routes you pass the address of each manifest `states` entry that is not one of them (--own-states: only\n' +
  '  the states on the path of a route you pass; a pair with a side left out is not recorded). A state with a `from`\n' +
  '  is recorded in metrics.json pairs as { name, route, from }, the address it is drawn against. The round takes about\n' +
  '  twice as long. Example:\n' +
  '    basalt-ui shot /overview --dist dist --api /api=https://app.example.com \\\n' +
  '      --local-storage auth-token=@env:APP_TOKEN --header authorization=@env:APP_BEARER --auto-anchors\n\n' +
  'shot detect [--out <dir>] [--lint <oxlint-json-file>] [--facts <dir|file.tsx>] [--verdict <file>]\n' +
  '  The deterministic second review pass, no browser and no model: reads <out>/metrics.json (default: the\n' +
  '  out dir in .basalt/last-shot.json) and, with --lint, the basalt/* diagnostics of `oxlint --format json`\n' +
  '  output saved to a file. Writes <out>/detect.json and a findings table, content, then layout, then style:\n' +
  '  off-scale inset/gap/radius, nested radius step under 3 px (a control, a segmented track and a surface on an open sheet or dialog, and a phone frame and its screen are neither stepped nor held to a radius step, and what sits directly in the screen is not stepped), over 3 text or 2 figure sizes, an empty region of\n' +
  '  40 % or more (a site round has neither size cap nor empty region, and no radius step inside a padding of at least the radius), overlap, two controls\n  ' +
  'covering each other, a touch target under the hit floor, document overflow, a state crop identical\n' +
  '  to rest, error shots, a missing scale or no anchors, a picture over text, text or a picture running out of its tile (a\n  surface that does not clip, with nothing placed absolutely between), and an anchor that moves more than 2 px (left, top or width) between the two routes of a\n  metrics.json pairs entry (craft-6/box-moved, P2). Contrast is not read: axe owns it.\n' +
  "  On an app page it also notes how much the page says (P2): over the route's number of words in main in the\n" +
  '  first window at 1800x1200 (manifest words: {"/route": n}, 450 when unnamed; density/words), one text of\n' +
  "  two or more words on over a third of a list's rows and five at least (density/same-words), and over a fifth\n" +
  "  of a list's names cut or a cut name no hover gives (density/cut-names, the rail included).\n" +
  '  --facts <dir|file.tsx> reads the .tsx files under <dir> (not *.test.tsx), or that one route file, and lists the words, phrases and constants\n' +
  '  the page says in several places (communication-5, P2). Without --out it is the whole run: no shot round,\n' +
  '  no detect.json; with --out the facts join that round. --lint needs --out.\n' +
  "  --verdict <page plan> appends the round's one-line verdict to the page plan; run it again after the reviewer wrote last.json. The reviewer result needs its P1 count.\n" +
  '  Exit codes: 0 clean (P2/P3 findings are listed, not failing), 2 a P0 or P1 finding, 1 scan failure (missing\n' +
  '  or unreadable metrics.json, lint file or last.json, or detect.json or the page plan cannot be written).\n' +
  '    P0  fails: broken or unreadable: an error shot; no anchors\n' +
  '    P1  fails: a rubric item fails (off-scale value, font sizes, empty region, nested radius, overlap, control overlap, picture over text, leaves tile, hit floor, document overflow, an ignored state, lint error)\n' +
  '    P2  noted, not failing: degraded: a lint warning, a box that moved between paired states (box-moved), words, repeated words, cut names\n' +
  '    P3  noted, not failing: polish: an off-scale value within 1 px of a step\n' +
  '  The result is the count per severity, with no score. No anchor measured: "nothing measured".\n' +
  '  detect takes --out <dir>, never a positional.\n' +
  '  A component can declare a rest anchor absent in a URL state with data-shot-absent="empty error": that\n' +
  '  cell is recorded `absent`, not `error`. So is an anchor with no data-phase of its own that is gone because\n' +
  "  a wrapper holding the data-phase (QueryState) drew the state; shot then adds that state's full-page shot.\n" +
  '  A card gone in the empty state only, while another anchor of the page is still drawn (a card shown only\n' +
  '  with data), is recorded `skipped`, with that full-page shot too. Gone in loading or error it is an `error`.\n' +
  '  data-shot-cut="<reason>" marks a cut meant to be there (a prompt bar), which detect else names as craft-6/cut-text.\n' +
  '  data-shot-short="<reason>" on a reading pane that holds one short document fills its box for craft-3/empty-region\n' +
  '  alone: every other check reads it, detect lists it by reason, and an empty reason declares nothing.\n' +
  '  data-shot-exclude="<name>" takes a subtree the app cannot restyle (an embedded editor) out of the measured\n' +
  '  checks: no anchor and no craft-1 or craft-2 finding from anything in it; metrics.json and detect list it by name.\n' +
  "  The document's overflow (craft-6) still counts what the subtree widens.\n\n" +
  'lint [--file <path>… | --changed | --stats [--rename <old>=<new>…] | --baseline] [--agent] [--no-oxlint]\n' +
  '  oxlint, stylelint and the --basalt-* name check over the declared roots, then the eject ceiling of\n' +
  '  .basalt/budget.json. A finding is "<file>:<line> <rule>: <message and fix>"; exit 1 on a finding or\n' +
  '  a ceiling breach, and on a scan of zero files. A rule in its first release prints `warning` lines,\n' +
  '  which fail nothing. --file lints the named files, --changed what git\n' +
  '  reports changed (nothing changed is clean). --agent is terse and exits 2 on a finding so a hook\n' +
  '  blocks. --stats prints findings, waivers per rule, seams per kind and ejects, and writes the\n' +
  '  record .basalt/record.txt: one line per waived rule and per seam use (own cell, custom marks or\n' +
  '  series, own frame content, hand-built card frame, custom field, filter slot, shell entry,\n' +
  "  declared control kind, form control, a Tree row's own icon, badge or trailing). Commit it; sync --check and\n" +
  '  doctor fail while it is stale. Nothing caps it: a new line shows in the diff. --stats exits 0\n' +
  '  with findings and 1 above the eject ceiling (raised by eject --raise).\n' +
  '  --baseline is for an app that takes the guards on with screens already written: it writes\n' +
  '  .basalt/baseline.json, the findings of a full scan counted per file and rule (parse errors and\n' +
  '  unused or reasonless directives never), and is refused while the file exists. Every lint run, the edit hooks\n' +
  "  included, then passes a file's rule at or under its count and reports all of it above. --stats\n" +
  '  lowers the counts, never raises them, and a full lint fails while the file holds more than is left.\n' +
  '  A file that moved (git mv) keeps its held counts with --stats --rename <old>=<new>, repeatable: the\n' +
  '  old path must hold counts and be gone, the new one must exist and hold none, and the moved counts\n' +
  '  are capped at what the new file has, so a rename never raises the total.\n' +
  '  --no-oxlint leaves out the oxlint pass, for a script whose own lint already runs the preset over the\n' +
  '  same roots: that lint must pass --report-unused-disable-directives-severity=error (dead waivers are\n' +
  '  found nowhere else) and lower no basalt rule to warn, and it does not read the baseline. Refused with\n' +
  '  --stats and --baseline; a full run then skips the baseline slack check. The edit hooks ignore it.\n' +
  '  --hook <post-edit|stop|pre-edit> reads the event\n' +
  '  JSON on stdin and is called only by .basalt/hook.mjs; it is exempt from the unknown-flag exit 1\n' +
  '  because every hook failure exits 2.\n\n' +
  'doctor\n' +
  '  Fifteen checks on THIS install: manifest, version drift, peers, presets, lint scan, AGENTS block,\n' +
  '  skills and rules, the hook (run from a subdirectory on a seeded offender), the formatter fence,\n' +
  '  token sheets, the eject ceiling with the record, app wiring, what a 2.x install left, with two or\n' +
  '  more locales the translations (catalogues, strict compile, provider locale), and the waivers: each\n' +
  '  upstream:<id> mark the installed release notes name (a pass line in the fixing release, a failure\n' +
  '  after it) and each waiver that suppresses nothing. Each is pass, fail or\n' +
  '  SKIPPED; SKIPPED exits non-zero. Every failure names the command or setup step that fixes it.\n\n' +
  'migrate --from <x.y.z> --profile <tokens|site|bridge|parts|app> [--json] [--check]\n' +
  "  The upgrade worklist: reads the app's imports and prints each migration row newer than --from that\n" +
  '  touches them (renames, removals, token and storage keys), with file:line, and at any --from each row\n' +
  '  for a source file the app holds (components/ui/<name>.tsx). Rows of every profile the manifest\n' +
  '  declares count beside --profile. Writes nothing. --check exits 1 while a removed symbol is still\n' +
  '  imported; --json prints the report. Read MIGRATING.md beside it.\n\n' +
  'init --profile <tokens|site|bridge|parts|app> [--root <path>]… [--tokens-out <css>] [--tokens-json-out <json>]\n' +
  '     [--extra <file>] [--accent <#hex>] [--neutral <name>] [--vibrancy <n>] [--selector <sel>] [--no-install]\n' +
  '     [--start] [--tauri [--native <share,keychain,quicklook>]] [--harness <claude-code,codex,opencode,pi>] [--locales <en,de,…>] [--catalogs <pattern>]…\n' +
  '     [--agents <path.md>] [--design <path.md>]\n' +
  '  The one door into an install. The profile is declared, never inferred (exit 1 without it); each --root\n' +
  '  (default: the roots already recorded at that profile, else .) is declared with it. Paths are relative to the repo root (a --root only your workspace package holds is read from there). Writes .basalt/manifest.json and the\n' +
  "  token outputs, installs the profile's peers within their declared ranges (a pin saved exactly, a range as the range, or as its resolved version where bunfig.toml or .npmrc saves exact, in the package, its install root or a directory up to the repo root) into the workspace package that holds the declared root, with the lockfile's package manager, places the\n" +
  '  managed files and presets through sync, seeds .basalt/budget.json and DESIGN.md, at app writes the router scaffold (main.tsx, routes, nav) once, writes the formatter\n' +
  '  ignore, and ends in doctor, then the session note when its run wrote agent-read files. --no-install prints the install command instead of running it. Running it\n' +
  '  twice changes nothing. It edits an app-owned file (Vite config, stylesheet entry, index.html, main.tsx, astro config) only when it is the untouched\n' +
  "  create-vite or create-astro file, recognised by hash, and then replaces it whole; create-vite's .oxlintrc.json in a directory above a declared root is deleted. Any other file is kept as it is and doctor names the fix.\n" +
  '  --start (with --profile app) makes the app a TanStack Start host: tanstackStart() before the React plugin,\n' +
  '  src/router.tsx (getRouter), a root route with the document shell and the pre-paint scheme script, no main.tsx.\n' +
  '  The app owns @tanstack/react-start; init installs nothing for it.\n' +
  '  --tauri (with --profile app, not with --start) writes a Tauri 3 desktop shell to src-tauri/ beside the vite config, once:\n' +
  '  wry by default, CEF through the tauri:dev:cef and tauri:build:cef scripts, and @tauri-apps/cli at an exact 3.x.\n' +
  '  --native (with --tauri) adds the named macOS commands, a comma list of share, keychain and quicklook; without it\n' +
  '  the shell has no command of its own. It counts only on the run that writes src-tauri/.\n' +
  '  Run it at the repo root, or in a workspace package of it. A package below the root that is no workspace package is refused before anything is written, unless its package.json declares\n' +
  '  `"basalt": { "sibling": true }`, which makes it an install of its own (references/migrate.md, "The sibling app").\n' +
  '  A site (static pages on Astro) writes no router scaffold; a stock astro.config is rewritten with basaltAstro(), any other is kept.\n' +
  '  On a 2.x install it reads the old manifest: removes each agent file 2.x placed that nobody edited,\n' +
  '  the .oxlintrc.json it seeded and its guard-hook entry, then writes the 3.x manifest (--root\n' +
  '  defaults to the 2.x basalt.roots). It leaves anything else, and doctor names it.\n\n' +
  '  --locales names the languages the app ships, the source one first; it writes `locales` in the manifest. With two or\n' +
  '  more, lint refuses literal text and doctor checks that every catalogue is complete, a language in the\n' +
  "  manifest's `partialLocales` excepted (docs/recipes/localise-app.md).\n" +
  '  At app it also wires that catalogue: Lingui at a pinned version, lingui.config.ts, the Vite plugin, the .po module\n' +
  "  declaration, a catalogue per language (the seeds' words translated where the package ships the language), a\n" +
  '  LocalizedProvider, seeds that take their words from it, and a check script that runs `lingui extract --clean &&\n' +
  '  lingui compile --strict` first. The compiled catalogues are ignored by git, the linter and the formatter.\n' +
  "  --catalogs (repeatable, quoted: 'packages/i18n/locales/*/{locale}.po') writes `catalogs` in the manifest. When none\n" +
  "  of them is the app's own src/locales/{locale}.po, the app keeps its catalogue elsewhere: init writes no catalogue,\n" +
  "  no wiring of one and no router seed, installs no Lingui and leaves the check script's catalogue step to the app.\n\n" +
  '  --harness names the agent harnesses the layer is placed for (default: the ones whose directory\n' +
  '  is in the repo, else claude-code); it writes `harnesses` in .basalt/manifest.json, which sync reads.\n\n' +
  '  --agents and --design name where an app in a monorepo keeps its AGENTS block and its DESIGN.md\n' +
  '  (apps/console/AGENTS.md, apps/console/DESIGN.md); they write `agents` and `design` in the manifest,\n' +
  '  which sync and doctor read. Default: AGENTS.md and DESIGN.md at the install root. The manifest key\n' +
  "  `report` replaces the block's one sentence on where a defect in basalt-ui goes.\n\n" +
  'sync [--check] [--force]\n' +
  '  Renders every managed file (the basalt-* rules, skills and reviewer for each harness in `harnesses`,\n' +
  '  the AGENTS.md block, the preset files, the hook shim .basalt/hook.mjs and its entries in each\n' +
  "  harness's hook file (none with `hook: false`), every token\n" +
  '  sheet the manifest records) and compares bytes; it rewrites a ledger file of an older format; it refreshes an EXISTING install and never creates one (that\n' +
  '  is init). --check writes nothing and exits 1 on any difference. A managed file you edited is\n' +
  '  left and reported; --force overwrites it. A retired file is deleted if untouched, else left.\n' +
  '  An ejected primitive is three-way merged with the new seed (adopted: base advanced, file kept);\n' +
  '  a conflict leaves diff3 markers, advances the base and exits 1. An added block (add) is merged\n' +
  '  the same way, file by file.\n\n' +
  'remove [--force]\n' +
  '  Takes the agent layer out: every file of the ledger, the AGENTS.md block, the hook entries and the\n' +
  '  shim, and writes `harnesses: []` so sync places nothing back. A file you edited stays (exit 1)\n' +
  '  unless --force. .basalt/, the token sheets and the presets stay: the app still imports basalt-ui.\n\n' +
  'doctor / sync / lint all resolve their project the same way: BASALT_CWD, else the\n' +
  'invocation cwd — nothing inferred, nothing descended into (sync alone looks UP for the manifest\n' +
  'that declares the directory).\n' +
  '\n' +
  '`<command> --help` (or -h) prints that command alone, without running it; a bare --help prints this whole text.\n' +
  '--version / -v prints the resolved package version and exits 0 — the one command that proves\n' +
  'WHICH basalt-ui ran, which a `bunx` cache can otherwise make a lie. An unknown command or an\n' +
  'unrecognized flag exits 1 and names what it did not understand; neither is ever ignored.'

/** The verb list alone: what an unknown command and no command get. */
export const SYNOPSIS = `${USAGE.slice(0, USAGE.indexOf('\n\n'))}\n
\`basalt-ui <command> --help\` prints one command; \`basalt-ui --help\` prints all of them.`

/** The blocks of `USAGE` headed by `command` (`shot` has two), or null when it has none. */
export function commandUsage(command: string): string | null {
  // A block starts at column 0; the closing notes do too, and are cut off first.
  const blocks = USAGE.slice(0, USAGE.indexOf('\n\ndoctor / sync / lint all'))
  const own = blocks
    .split(/\n\n(?=\S)/)
    .slice(1)
    .filter((block) => block.split(/\s/, 1)[0] === command)
  return own.length === 0 ? null : own.join('\n\n')
}
