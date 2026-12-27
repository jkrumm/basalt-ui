#!/usr/bin/env node
// Dist-layering guard: walks the built dist/ graph of the UI-free subpaths, holds each to its
// external import set (./tokens: none; ./charts: the engine's subpaths, d3, react), and asserts the root
// barrel (dist/index.js) never RE-EXPORTS the ./charts or ./tokens entry.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const DIST = resolve(process.cwd(), 'dist')
let failed = false
const fail = (msg) => {
  console.error('GUARD FAIL:', msg)
  failed = true
}

// `from` / `import` as a KEYWORD only: never after a quote, dot, word char or `$`, so the string
// "from" in `{ y1: "from", y2: "to" }` or a `.from(…)` call is not an import clause.
const SPECIFIER = /(?<![\w$.'"])(?:from|import)\b\s*\(?\s*['"]([^'"]+)['"]/g
const matchSpecifiers = (src) => [...src.matchAll(SPECIFIER)].map((m) => m[1])

// Self-check: the keyword forms match, a string that merely says "from" does not.
const sample = [
  [`import { a } from "./a.js"`, ['./a.js']],
  [`export * from '../b.js'`, ['../b.js']],
  [`import "./side.js"`, ['./side.js']],
  [`const m = await import("@tanstack/charts/line")`, ['@tanstack/charts/line']],
  [`rect(r, { y1: "from", y2: "to" })`, []],
  [`rect(r, { y1: 'from', y2: 'to' })`, []],
  [`Array.from("abc")`, []],
]
for (const [src, want] of sample) {
  if (JSON.stringify(matchSpecifiers(src)) !== JSON.stringify(want))
    throw new Error(`check-dist-layering self-check failed on: ${src}`)
}

// All relative + bare specifiers in a JS module (from '…' | import('…') | import '…').
const specifiers = (file) => matchSpecifiers(readFileSync(file, 'utf8'))

// The STATIC ones only: `from '…'` and `import '…'`, never `import('…')`. A dynamic import is a lazy
// edge, so it is not part of what a consumer's bundle loads up front.
const STATIC_SPECIFIER = /(?<![\w$.'"])(?:from\b\s*|import\b\s*(?!\())['"]([^'"]+)['"]/g
const staticSpecifiers = (file) =>
  [...readFileSync(file, 'utf8').matchAll(STATIC_SPECIFIER)].map((m) => m[1])
for (const [src, want] of [
  [`import { a } from "./a.js"`, ['./a.js']],
  [`import "./side.js"`, ['./side.js']],
  [`const m = await import("react-day-picker")`, []],
  [`export * from '../b.js'`, ['../b.js']],
]) {
  if (JSON.stringify([...src.matchAll(STATIC_SPECIFIER)].map((m) => m[1])) !== JSON.stringify(want))
    throw new Error(`check-dist-layering static self-check failed on: ${src}`)
}

// Transitive graph over relative specifiers; collects the bare (external) specifiers reached.
// `staticOnly` follows and reports static imports only.
function walkGraph(entry, { staticOnly = false } = {}) {
  const seen = new Set()
  const bare = new Set()
  const stack = [entry]
  while (stack.length) {
    const file = stack.pop()
    if (seen.has(file)) continue
    seen.add(file)
    for (const spec of staticOnly ? staticSpecifiers(file) : specifiers(file)) {
      if (spec.startsWith('./') || spec.startsWith('../')) {
        const target = resolve(dirname(file), spec)
        if (existsSync(target)) stack.push(target)
      } else {
        bare.add(spec)
      }
    }
  }
  return { files: seen, bare }
}

// UI-free Layer-0 subpath dist entries (2.0: `./agent` left the set — the chat UI ships in it; its runtime
// half stays UI-free as a repo-local lint boundary).
// `onlyBare` pins a graph's external imports to a set; the tokens graph has none.
// The v3 `ChartCard` (v3 state-1 wiring) composes `ui/badge` (cva + `cn`, no Base UI) and `cn`'s `clsx`.
// The bare `react-dom` module is allowed for `createPortal`: a pane's `RangeNavigator` draws its presets
// on the legend row above. The guard reads specifiers, so it cannot hold the named import.
const CHART_BARE = [
  /^@tanstack\/charts\//,
  /^d3-hierarchy$/,
  /^d3-scale$/,
  /^react(\/jsx-runtime)?$/,
  /^react-dom$/,
  /^basalt-ui\/ui\/badge$/,
  /^clsx$/,
]
const subpaths = [
  { rel: 'tokens/index.js', onlyBare: [] },
  { rel: 'charts/index.js', onlyBare: CHART_BARE },
]
for (const { rel, onlyBare } of subpaths) {
  const entry = resolve(DIST, rel)
  if (!existsSync(entry)) {
    fail(`missing dist entry: ${rel}`)
    continue
  }
  const { files, bare } = walkGraph(entry)
  let subpathFailed = false
  for (const spec of bare) {
    if (!spec.endsWith('.css') && !onlyBare.some((re) => re.test(spec))) {
      fail(`${rel} graph reaches ${spec}, outside its allowed import set`)
      subpathFailed = true
    }
  }
  if (!subpathFailed) console.log(`UI-free OK: ${rel} (${files.size} files in graph)`)
}

// A package owned by one entry (`react-day-picker` by `ui/date-picker`, which `ui/calendar` shares
// through `ui/calendar-grid` inside the same `./ui/*` export, docs/v3/ARCHITECTURE.md section 3; `react-resizable-panels` by `ui/resizable`; `@atlaskit/pragmatic-drag-and-drop` by `ui/sortable-list`; `@headless-tree/core` by `ui/tree`; `@tanstack/react-form` by `./form`;
// `@tanstack/react-hotkeys` by `./shell`, docs/v3/verdicts/tanstack-map.md). No other published entry may load it up front, so an app pays its bytes only where it uses it: every export of
// package.json except the owner's own export key is walked over its static imports (a dynamic
// `import()` is the lazy edge `./controls` may use), and the owner's dist file must still reach it,
// so this check cannot pass by walking the wrong files.
for (const { PKG, OWNER, EXPORT } of [
  { PKG: 'react-day-picker', OWNER: 'ui/date-picker.js', EXPORT: './ui/*' },
  { PKG: 'react-resizable-panels', OWNER: 'ui/resizable.js', EXPORT: './ui/*' },
  { PKG: '@atlaskit/pragmatic-drag-and-drop', OWNER: 'ui/sortable-list.js', EXPORT: './ui/*' },
  { PKG: '@headless-tree/core', OWNER: 'ui/tree.js', EXPORT: './ui/*' },
  { PKG: '@tanstack/react-form', OWNER: 'form/index.js', EXPORT: './form' },
  { PKG: '@tanstack/react-hotkeys', OWNER: 'shell/index.js', EXPORT: './shell' },
]) {
  const exportsMap = JSON.parse(readFileSync(resolve(DIST, '..', 'package.json'), 'utf8')).exports
  const entries = new Set()
  for (const [key, value] of Object.entries(exportsMap)) {
    const target = typeof value === 'object' && value !== null ? value.import : undefined
    if (key === EXPORT || typeof target !== 'string' || !target.endsWith('.js')) continue
    if (!target.includes('*')) {
      entries.add(resolve(DIST, '..', target))
      continue
    }
    const dir = resolve(DIST, '..', target.slice(0, target.lastIndexOf('/')))
    if (existsSync(dir))
      for (const f of readdirSync(dir)) if (f.endsWith('.js')) entries.add(resolve(dir, f))
  }
  entries.add(resolve(DIST, 'index.js'))
  let eagerFailed = false
  let reached = 0
  for (const entry of entries) {
    if (!existsSync(entry)) continue
    const { bare } = walkGraph(entry, { staticOnly: true })
    reached += 1
    if ([...bare].some((spec) => spec === PKG || spec.startsWith(`${PKG}/`))) {
      fail(`${entry.slice(DIST.length + 1)} eagerly reaches ${PKG}, which ${OWNER} alone may load`)
      eagerFailed = true
    }
  }
  const owner = resolve(DIST, OWNER)
  if (!existsSync(owner)) {
    fail(`missing dist entry: ${OWNER}`)
  } else if (
    // The owner may load its package lazily (`ui/sortable-list` imports the drag engine on first use).
    ![...walkGraph(owner).bare].some((spec) => spec === PKG || spec.startsWith(`${PKG}/`))
  ) {
    fail(`${OWNER} no longer reaches ${PKG}: the eager check above proves nothing`)
    eagerFailed = true
  }
  if (!eagerFailed)
    console.log(`one-owner package OK: ${PKG} is in no eager graph (${reached} entries)`)
}

// Core reaches Base UI and UI SDK only through the `ui/base-<primitive>` seam (docs/v3/ARCHITECTURE.md, the
// declared L1 exceptions), each seam re-exporting its one primitive. Read from the `.d.ts` too, so a
// type-only import counts.
const LIBRARY = /^@(?:base-ui\/react|ui-sdk\/(?:react|core))(\/|$)/
for (const [spec, want] of [
  ['@base-ui/react/menu', true],
  ['@ui-sdk/react/menu', true],
  ['@ui-sdk/core/overlays', true],
  ['../ui/base-menu.js', false],
]) {
  if (LIBRARY.test(spec) !== want)
    throw new Error(`check-dist-layering library self-check failed on: ${spec}`)
}
const built = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { recursive: true, encoding: 'utf8' })
        .filter((f) => f.endsWith('.js') || f.endsWith('.d.ts'))
        .map((f) => ({ rel: f, file: resolve(dir, f) }))
    : []
{
  let seamFailed = false
  const core = built(resolve(DIST, 'core'))
  if (core.length === 0) fail('missing dist/core')
  for (const { rel, file } of core) {
    for (const spec of specifiers(file).filter((s) => LIBRARY.test(s))) {
      fail(`core/${rel} imports ${spec}: reach the library through ui/base-<primitive>`)
      seamFailed = true
    }
  }
  for (const { rel, file } of built(resolve(DIST, 'ui')).filter((f) =>
    /^base-[a-z-]+\./.test(f.rel),
  )) {
    const primitive = rel.replace(/^base-/, '').replace(/\.(d\.ts|js)$/, '')
    const found = specifiers(file)
    const want = found.includes(`@ui-sdk/react/${primitive}`)
      ? `@ui-sdk/react/${primitive}`
      : `@base-ui/react/${primitive}`
    const extra = found.filter((s) => s !== want)
    if (extra.length > 0) {
      fail(`ui/${rel} reaches ${extra.join(', ')} beside ${want}`)
      seamFailed = true
    }
  }
  if (!seamFailed)
    console.log('core library seam OK: core reaches Base UI and UI SDK through ui/base-* only')
}

// Root-barrel re-export guard.
const barrel = resolve(DIST, 'index.js')
if (!existsSync(barrel)) {
  fail('missing dist/index.js')
} else {
  let barrelFailed = false
  for (const spec of specifiers(barrel)) {
    if (
      /(^|\/)(charts|tokens)(\/index)?\.js$/.test(spec) ||
      spec === './charts' ||
      spec === './tokens'
    ) {
      fail(`root barrel re-exports a free-layer entry: ${spec}`)
      barrelFailed = true
    }
    if (spec.startsWith('@mantine/') || spec.startsWith('@visx/')) {
      fail(`root barrel directly imports ${spec}`)
      barrelFailed = true
    }
  }
  if (!barrelFailed) console.log('root-barrel re-export guard OK')
}

if (failed) {
  console.error('DIST LAYERING GUARD FAILED')
  process.exit(1)
}
console.log('dist layering guard PASSED')
