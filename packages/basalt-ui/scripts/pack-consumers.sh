#!/usr/bin/env bash
#
# The install path a consumer takes, from the packed tarball in an empty directory (pack-test.sh runs
# it; on its own: scripts/pack-consumers.sh <absolute path to basalt-ui-*.tgz>):
#
# 1. app: create-vite 9.4's react-ts files (tests/fixtures/stock), then `init --profile app`, which
#    replaces the stock files whole, then `doctor` passes and `bun run build` runs with NO further
#    install, then a server render of the start page the router seeds write. The app declares no engine,
#    and a frozen reinstall from its lockfile builds and passes again, as do the tokens and site apps.
# 1b. non-stock: the same app with its own vite.config option: `init` leaves the file byte for byte,
#    `doctor` exits non-zero naming the setup step, and after the agent's edit the line is gone.
# 2. eject: the same app ejects `button`, edits it, builds (the edit reaches the bundle through the
#    alias `basalt()` sets) and passes `doctor`.
# 3. a missing peer: with a framework peer removed, `doctor` fails naming it and the build fails in
#    `basalt()`'s gate on a line that adds it at its declared range; that line, run, makes the build pass.
# 4. site: a stock Astro project, then `init --profile site --root src` (it wires astro.config, writes the
#    layout, moves the stock page onto it and installs the type check: no hand edit but `site`), then `bun run check`
#    (a page with a wrong layout prop fails it) and `astro build`: the static page ships no module script, the island page
#    hydrates exactly one island, and `doctor` passes. A Dialog placed with no directive fails the
#    build naming the part and the fix.
# 5. 2.x: an install the published 2.29.0 made, then `init --profile app` from the tarball: the 3.x
#    manifest, the unedited 2.x files retired (also on a copy that lost `.basalt/`), `doctor` naming
#    each remaining step, exit 0 after them.
#
# A file the tarball lacks (a template `init` writes from, a preset `sync` renders) fails a step here.
set -euo pipefail

TGZ=${1:?usage: pack-consumers.sh <absolute path to basalt-ui-*.tgz>}
case "$TGZ" in /*) ;; *) echo "pack-consumers: the tarball path must be absolute"; exit 1 ;; esac
cd "$(dirname "$0")/.."
PKG="$PWD"
REPO="$PKG/../.."
pin() { node -p "require('$1').$2['$3']"; }
# The versions this repo builds and tests with, so the gate grades the artifact and not a registry
# release of minutes ago (vite as in pack-test.sh).
VITE=8.0.16
# The TypeScript `init` installs for a new app that declares none.
TS=$(pin "$PKG/package.json" devDependencies @typescript/native)
TS=${TS##*@}
TYPES_REACT=$(pin "$PKG/package.json" devDependencies @types/react)
REACT=$(pin "$REPO/apps/playground/package.json" dependencies react)
PLUGIN_REACT=$(pin "$REPO/apps/playground/package.json" devDependencies @vitejs/plugin-react)
ASTRO=$(pin "$REPO/apps/playground-astro/package.json" dependencies astro)
ASTRO_REACT=$(pin "$REPO/apps/playground-astro/package.json" dependencies @astrojs/react)
SITEMAP=$(pin "$REPO/apps/marketing/package.json" dependencies @astrojs/sitemap)

STOCK="$PKG/tests/fixtures/stock/create-vite-react-ts"
# bun extracts each warm install into $TMPDIR and never removes it: keep the extractions in this run's scratch.
RUN_TMP=$(mktemp -d)
export BUN_TMPDIR="$RUN_TMP"
# A fresh install resolves under a three-day release cooldown, so the gate grades the artifact and not a
# transitive release of minutes ago (`@astrojs/vite-plugin-astro` 0.1.5 broke the pinned astro 7.4.13).
# Every install here goes through `cooldown_bun`, and every command that installs by itself through
# `cooldown_run` (cooldown-install.sh).
. scripts/cooldown-install.sh
export XDG_CONFIG_HOME="$RUN_TMP"
APP=$(mktemp -d)
ODD=$(mktemp -d)
SITE=$(mktemp -d)
OLD=$(mktemp -d)
LOST=$(mktemp -d)
TOKENS=$(mktemp -d)
FIRST=$(mktemp -d)
trap 'rm -rf "$RUN_TMP" "$APP" "$ODD" "$SITE" "$OLD" "$LOST" "$TOKENS" "$FIRST"' EXIT

# Quiet on success, the whole log on failure: a silent red step says nothing about the artifact.
quiet() {
  local log
  log=$(mktemp)
  if ! "$@" >"$log" 2>&1; then
    echo "pack-consumers: FAILED: $*"
    cat "$log"
    rm -f "$log"
    exit 1
  fi
  rm -f "$log"
}

# The app's own package.json names basalt-ui and the framework: no engine, which basalt-ui ships.
no_engine() {
  node -e "
    const app = require('$PWD/package.json')
    const engines = Object.keys(require('$PKG/package.json').dependencies)
    const named = Object.keys({ ...app.dependencies, ...app.devDependencies }).filter((n) => engines.includes(n))
    if (named.length > 0) { console.error('FAILED: the app declares an engine: ' + named.join(' ')); process.exit(1) }
  "
}
# What CI and a deploy do: the tree thrown away and installed from the lockfile alone.
frozen() {
  rm -rf node_modules
  quiet cooldown_bun install --frozen-lockfile
}

echo "==> tokens: a bare app, init --profile tokens, frozen reinstall, doctor"
cd "$TOKENS"
git init -q
echo '{ "name": "pack-tokens", "private": true, "type": "module", "scripts": { "lint": "basalt-ui lint" } }' >package.json
# The app a tokens install is: one stylesheet of its own over the shipped sheet.
mkdir -p src && printf "@import './tokens.css';\n" >src/app.css
quiet cooldown_bun add "$TGZ"
quiet cooldown_run ./node_modules/.bin/basalt-ui init --profile tokens --root src
no_engine
frozen
quiet ./node_modules/.bin/basalt-ui doctor
echo "tokens: basalt-ui alone installs frozen and passes doctor"

echo "==> app: create-vite React app, init --profile app, build with no further install"
cd "$APP"
git init -q
cat >package.json <<'JSON'
{
  "name": "pack-app",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": { "dev": "vite", "build": "tsc -b && vite build", "lint": "oxlint" }
}
JSON
# create-vite 9.4's react-ts files, verbatim (tests/fixtures/stock): the stock form init recognises.
cp -R "$STOCK/." .
# create-vite's ignore file, which the fixture leaves out: without it the app's bare `oxlint` walks node_modules.
printf 'node_modules\ndist\ndist-render\n' >.gitignore
cat >tsconfig.json <<'JSON'
{ "files": [], "references": [{ "path": "./tsconfig.app.json" }, { "path": "./tsconfig.node.json" }] }
JSON
cat >tsconfig.app.json <<'JSON'
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.app.tsbuildinfo",
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "types": ["vite/client"],
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true
  },
  "include": ["src"]
}
JSON
cat >tsconfig.node.json <<'JSON'
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.node.tsbuildinfo",
    "target": "ES2023",
    "lib": ["ES2023"],
    "module": "ESNext",
    "types": [],
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,
    "strict": true
  },
  "include": ["vite.config.ts"]
}
JSON
quiet cooldown_bun add "react@$REACT" "react-dom@$REACT"
# No typescript here: `init` installs it, and the build below compiles with that one.
quiet cooldown_bun add --dev "vite@$VITE" "@vitejs/plugin-react@$PLUGIN_REACT" \
  "@types/react@$TYPES_REACT" "@types/react-dom@$TYPES_REACT"
quiet cooldown_bun add "$TGZ"
quiet cooldown_run ./node_modules/.bin/basalt-ui init --profile app --root src
[ "$(./node_modules/.bin/tsc -v)" = "Version $TS" ] || { echo "FAILED: init did not install TypeScript $TS"; ./node_modules/.bin/tsc -v; exit 1; }
[ -f src/routes/_app/index.tsx ] || { echo "FAILED: init wrote no start page"; exit 1; }
for gone in src/App.tsx src/App.css; do [ ! -e "$gone" ] || { echo "FAILED: init kept create-vite's $gone"; exit 1; }; done
grep -qF 'viewport-fit=cover' index.html || { echo "FAILED: init did not set the viewport meta"; exit 1; }
no_engine
frozen
# The doctor loop on a stock app: init made every edit, so doctor passes with nothing left to do.
quiet ./node_modules/.bin/basalt-ui doctor
# The gate `init` named `check` (lint, then the build it wired), with nothing installed after it: a peer
# it missed fails basalt()'s gate here.
grep -qF '"check": "bun run lint && bun run build"' package.json || { echo "FAILED: init wrote no check script"; exit 1; }
check_out=$(bun run check 2>&1) || { echo "FAILED: the app's check"; echo "$check_out"; exit 1; }
[ -f dist/index.html ] || { echo "FAILED: no dist/index.html"; exit 1; }
# The first build has no chunk over Vite's warning size (500 kB), and none over the budget here: basalt()
# splits React into a chunk of its own, so the entry chunk keeps room to grow (rc-t3-weight).
APP_CHUNK_MAX_BYTES=330000
if grep -qF 'chunks are larger than' <<<"$check_out"; then echo "FAILED: the first app build warns about chunk size"; echo "$check_out"; exit 1; fi
big=$(find dist/assets -name '*.js' -exec wc -c {} + | awk '$2 != "total" && $1 > m { m = $1; f = $2 } END { print m, f }')
[ "${big%% *}" -le "$APP_CHUNK_MAX_BYTES" ] || { echo "FAILED: the largest app chunk is over $APP_CHUNK_MAX_BYTES B: $big"; exit 1; }
ls dist/assets/react-*.js >/dev/null 2>&1 || { echo "FAILED: the build wrote no react chunk"; exit 1; }
echo "app: largest chunk ${big%% *} B, no chunk warning"

echo "==> app: the docs' first page (a card, a chart and a table) builds with no chunk warning"
# The page basalt-ui.com/docs/first-page tells a visitor to write, read from that doc, on a copy of the app.
# On the Vite a new app gets: the pinned $VITE splits this route by itself, $VITE_FIRST put it in one 830 kB chunk.
VITE_FIRST=8.4.2
cp -R "$APP/." "$FIRST"
cd "$FIRST"
node -e "
  const fs = require('node:fs')
  const doc = fs.readFileSync('$REPO/apps/marketing/src/content/docs/docs/first-page.mdx', 'utf8')
  for (const file of ['src/basalt.tokens.ts', 'src/routes/_app/index.tsx']) {
    const block = doc.split(' title=\"' + file + '\"\\n')[1]?.split('\\n\`\`\`')[0]
    if (!block) { console.error('FAILED: first-page.mdx has no code block for ' + file); process.exit(1) }
    fs.writeFileSync(file, block + '\\n')
  }
"
quiet cooldown_bun add --dev --exact "vite@$VITE_FIRST"
quiet ./node_modules/.bin/basalt-ui tokens:css --extra src/basalt.tokens.ts --out src/basalt.tokens.css
out=$(bun run build 2>&1) || { echo "FAILED: the first page does not build"; echo "$out"; exit 1; }
if grep -qF 'chunks are larger than' <<<"$out"; then echo "FAILED: the first page build warns about chunk size"; echo "$out"; exit 1; fi
echo "first page: builds on vite $VITE_FIRST, no chunk warning"
cd "$APP"

echo "==> app: server render of the start page"
# The router the seeds build, on a memory history, rendered to a string. Bundled for the server with
# basalt-ui inlined, as basalt() does for an app with ejects, so its CSS imports go through Vite.
cat >render.tsx <<'TSX'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createMemoryHistory, createRouter } from '@tanstack/react-router'
import { BasaltProvider, routerDefaults } from 'basalt-ui/router'
import type { ReactNode } from 'react'
import { renderToString } from 'react-dom/server'
import { routeTree } from './src/routeTree.gen'

export async function render(url: string): Promise<string> {
  const queryClient = new QueryClient()
  const defaults = routerDefaults()
  const router = createRouter({
    routeTree,
    context: { queryClient },
    ...defaults.options,
    history: createMemoryHistory({ initialEntries: [url] }),
    Wrap: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  })
  defaults.bind(router)
  await router.load()
  return renderToString(
    <BasaltProvider link={defaults.link}>
      <RouterProvider router={router} />
    </BasaltProvider>,
  )
}
TSX
cat >vite.render.config.ts <<'TS'
import { defineConfig, mergeConfig } from 'vite'
import app from './vite.config'

export default mergeConfig(app, defineConfig({ ssr: { noExternal: ['basalt-ui'] } }))
TS
quiet ./node_modules/.bin/vite build --config vite.render.config.ts --ssr render.tsx --outDir dist-render
node --input-type=module -e "
  const { render } = await import('$APP/dist-render/render.js')
  const html = await render('/')
  for (const want of ['Nothing here yet', 'data-slot=\"page\"']) {
    if (!html.includes(want)) { console.error('FAILED: the start page render lacks ' + want); process.exit(1) }
  }
  console.log('start page rendered: ' + html.length + ' bytes')
"

echo "==> app: eject button, edit it, build, doctor"
out=$(./node_modules/.bin/basalt-ui eject button --reason "pack-test: the eject round trip" 2>&1) || { echo "FAILED: eject"; echo "$out"; exit 1; }
grep -qF 'declare what your source imports' <<<"$out" && grep -qF '@base-ui/react@' <<<"$out" ||
  { echo "FAILED: eject did not name the engine the ejected button imports"; echo "$out"; exit 1; }
EJECTED=src/components/ui/button.tsx
[ -f "$EJECTED" ] || { echo "FAILED: eject wrote no $EJECTED"; exit 1; }
node -e "
  const fs = require('node:fs')
  const text = fs.readFileSync('$EJECTED', 'utf8')
  if (!text.includes('data-slot=\"button\"')) { console.error('FAILED: the seed has no data-slot=\"button\"'); process.exit(1) }
  fs.writeFileSync('$EJECTED', text.replace('data-slot=\"button\"', 'data-slot=\"button\"\n      data-pack-ejected=\"edited\"'))
"
quiet bun run build
grep -rqF 'data-pack-ejected' dist/assets || { echo "FAILED: the edited ejected button is not in the bundle"; exit 1; }
quiet ./node_modules/.bin/basalt-ui doctor
echo "eject round trip: the edit is in the bundle and doctor passes"

echo "==> app: a missing framework peer fails doctor and the build gate, and the gate's line restores it"
QUERY=@tanstack/react-query
quiet bun remove "$QUERY"
if out=$(./node_modules/.bin/basalt-ui doctor 2>&1); then echo "FAILED: doctor passed without $QUERY"; exit 1; fi
grep -qF "$QUERY" <<<"$out" || { echo "FAILED: doctor did not name $QUERY"; echo "$out"; exit 1; }
if out=$(bun run build 2>&1); then echo "FAILED: the build passed without $QUERY"; exit 1; fi
fix=$(grep -o "Run: .*" <<<"$out" | head -1 | sed 's/^Run: //')
case "$fix" in
  *"$QUERY@$(pin "$PKG/package.json" peerDependencies "$QUERY")"*) ;;
  *) echo "FAILED: the gate's line does not add $QUERY at its declared range: $fix"; echo "$out"; exit 1 ;;
esac
case "$fix" in *--exact*) echo "FAILED: the gate's line saves a range with --exact: $fix"; exit 1 ;; esac
quiet cooldown_run bash -c "$fix"
quiet bun run build
echo "missing peer: doctor and the gate name it; the gate's line ($fix) restores the build"

echo "==> app: a vite config that is not stock is left alone, and doctor names the step"
cd "$ODD"
git init -q
cp -R "$STOCK/." .
cp "$APP/tsconfig.json" "$APP/tsconfig.app.json" "$APP/tsconfig.node.json" .
echo '{ "name": "pack-odd", "private": true, "type": "module", "scripts": { "build": "tsc -b && vite build" } }' >package.json
cat >vite.config.ts <<'TS'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: { port: 5199 },
})
TS
cp vite.config.ts vite.config.before
quiet cooldown_bun add "$TGZ"
quiet ./node_modules/.bin/basalt-ui init --profile app --root src --no-install
cmp -s vite.config.ts vite.config.before || { echo "FAILED: init edited a vite config that is not stock"; diff vite.config.before vite.config.ts; exit 1; }
if out=$(./node_modules/.bin/basalt-ui doctor 2>&1); then echo "FAILED: doctor passed with the plugins missing"; exit 1; fi
grep -qF 'vite.config.ts: the plugins must be' <<<"$out" && grep -qF '(basalt-app setup: Vite plugins)' <<<"$out" \
  || { echo "FAILED: doctor did not name the Vite plugins step"; echo "$out"; exit 1; }
# The agent's edit, from the setup step, keeps the app's own option; the line goes.
cat >vite.config.ts <<'TS'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { basalt } from 'basalt-ui/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [tanstackRouter({ target: 'react', autoCodeSplitting: true }), react(), tailwindcss(), basalt()],
  server: { port: 5199 },
})
TS
out=$(./node_modules/.bin/basalt-ui doctor 2>&1 || true)
if grep -qF '(basalt-app setup: Vite plugins)' <<<"$out"; then echo "FAILED: doctor still names the Vite plugins step"; echo "$out"; exit 1; fi
echo "non-stock: init left vite.config.ts byte for byte, doctor named the step and dropped it after the fix"

echo "==> site: Astro project, init --profile site, astro build"
cd "$SITE"
git init -q
# What `npm create astro` writes for the minimal template (withastro/astro examples/minimal): `init` wires it,
# nothing else does.
cat >package.json <<'JSON'
{
  "name": "pack-site",
  "type": "module",
  "version": "0.0.1",
  "private": true,
  "scripts": { "dev": "astro dev", "build": "astro build", "preview": "astro preview", "astro": "astro" }
}
JSON
quiet cooldown_bun add "astro@$ASTRO"
quiet cooldown_bun add "@astrojs/react@$ASTRO_REACT" "react@$REACT" "react-dom@$REACT"
quiet cooldown_bun add "$TGZ"
cp "$PKG/tests/fixtures/stock/create-astro/minimal.astro.config.mjs" astro.config.mjs
mkdir -p src/pages public
cp "$PKG/tests/fixtures/stock/create-astro/minimal.index.astro" src/pages/index.astro
echo '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>' >public/favicon.svg
printf '{\n  "extends": "astro/tsconfigs/strict",\n  "include": [".astro/types.d.ts", "**/*"],\n  "exclude": ["dist"]\n}\n' >tsconfig.json
quiet cooldown_run ./node_modules/.bin/basalt-ui init --profile site --root src
grep -qF 'react(), basaltAstro()' astro.config.mjs || { echo "FAILED: init did not wire basaltAstro()"; cat astro.config.mjs; exit 1; }
head -1 astro.config.mjs | grep -qxF '// @ts-check' || { echo "FAILED: init dropped the // @ts-check line"; exit 1; }
[ -f src/layouts/Layout.astro ] || { echo "FAILED: init wrote no layout"; exit 1; }
grep -q '<html' src/pages/index.astro && { echo "FAILED: init left the stock index.astro with its own <html>"; exit 1; }
grep -qF '"check": "bun run lint && astro check && bun run build"' package.json || { echo "FAILED: init wrote no type-checking check script on a site"; cat package.json; exit 1; }
node -e "
  const deps = Object.keys({ ...require('./package.json').dependencies, ...require('./package.json').devDependencies })
  const missing = ['@astrojs/check', '@astrojs/mdx', 'typescript'].filter((n) => !deps.includes(n))
  if (missing.length > 0) { console.error('FAILED: init did not install ' + missing.join(' ')); process.exit(1) }
"
quiet bun run check
grep -qF 'href="/favicon.svg"' dist/index.html || { echo "FAILED: the favicon did not survive the move onto the layout"; exit 1; }
# The gate type-checks: a wrong prop on the layout fails `check`.
cp src/pages/index.astro "$RUN_TMP/index.astro"
sed -i.bak 's/title="Astro"/title={5} nope="x"/' src/pages/index.astro && rm src/pages/index.astro.bak
if bun run check >"$RUN_TMP/typed.log" 2>&1; then echo "FAILED: check passed a page with title={5}"; exit 1; fi
cp "$RUN_TMP/index.astro" src/pages/index.astro
mkdir -p src/islands
quiet ./node_modules/.bin/basalt-ui tokens:css --out src/faces.css
cat >src/pages/index.astro <<'ASTRO'
---
import { SiteArticle, SiteCallout } from 'basalt-ui/static'
import Layout from '../layouts/Layout.astro'
import '../faces.css'
---
<Layout title="Static" description="Static parts only.">
  <SiteArticle title="Static" description="Static parts only.">
    <SiteCallout tone="info" title="No island">This page ships no client JavaScript.</SiteCallout>
  </SiteArticle>
</Layout>
ASTRO
cat >src/islands/Counter.tsx <<'TSX'
import { useState } from 'react'
import { Button } from 'basalt-ui/ui/button'

export function Counter() {
  const [count, setCount] = useState(0)
  return <Button onClick={() => setCount(count + 1)}>Clicked {count}</Button>
}
TSX
cat >src/pages/island.astro <<'ASTRO'
---
import { SiteArticle } from 'basalt-ui/static'
import Layout from '../layouts/Layout.astro'
import { Counter } from '../islands/Counter'
---
<Layout title="Island" description="One hydrated part.">
  <SiteArticle title="Island" description="One hydrated part.">
    <Counter client:load />
  </SiteArticle>
</Layout>
ASTRO
quiet ./node_modules/.bin/astro build
node -e "
  const fs = require('node:fs')
  const read = (f) => fs.readFileSync('dist/' + f, 'utf8')
  const modules = (html) => (html.match(/<script[^>]*type=\"module\"/g) ?? []).length
  const islands = (html) => (html.match(/<astro-island/g) ?? []).length
  const page = read('index.html'), island = read('island/index.html')
  if (modules(page) !== 0) { console.error('FAILED: the static page has a module script'); process.exit(1) }
  if (islands(page) !== 0) { console.error('FAILED: the static page has an island'); process.exit(1) }
  if (islands(island) !== 1) { console.error('FAILED: the island page has ' + islands(island) + ' islands, want 1'); process.exit(1) }
  if (!island.includes('data-slot=\"button\"')) { console.error('FAILED: the island did not render on the server'); process.exit(1) }
  console.log('site: static page 0 module scripts, island page 1 island')
"
# The static page carries the theme boot alone: no listener of a part it does not render, and no
# client bundle that no page names (Astro writes its client runtime even where no island uses it).
node -e "
  const html = require('node:fs').readFileSync('dist/index.html', 'utf8')
  const inline = [...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)].map((m) => m[1])
  if (inline.length !== 1 || /data-basalt-(js|copy|tabs|top)/.test(inline[0])) { console.error('FAILED: the static page carries more than the theme boot'); process.exit(1) }
  if (inline[0].length > 1500) { console.error('FAILED: the theme boot is ' + inline[0].length + ' B, over 1500'); process.exit(1) }
  console.log('site: the static page carries the theme boot alone (' + inline[0].length + ' B)')
"
node "$PKG/scripts/check-site-fonts.mjs" dist
for bundle in dist/_astro/*.js; do
  name=${bundle##*/}
  grep -rlF "$name" dist --exclude="$name" >/dev/null || { echo "FAILED: dist/_astro/$name is built and no page reaches it"; exit 1; }
done
[ -f .basalt/sources.css ] || { echo "FAILED: basaltAstro() wrote no .basalt/sources.css"; exit 1; }
# The island imports ui/button: a build sources that file, never the ui folder.
grep -qE '^@source "[^"]*/dist/ui/button\.js";$' .basalt/sources.css && ! grep -qE '^@source "[^"]*/dist/ui";$' .basalt/sources.css \
  || { echo "FAILED: the island's button is not a source"; cat .basalt/sources.css; exit 1; }
no_engine
frozen
quiet ./node_modules/.bin/astro build
# doctor asks a site for three things init does not write: the deployed address, @astrojs/sitemap and crawl
# (basaltAstro() then writes robots.txt and sitemap.xml). The consumer adds them, then doctor passes.
quiet cooldown_bun add "@astrojs/sitemap@$SITEMAP"
cat >astro.config.mjs <<'ASTRO'
// @ts-check
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import { defineConfig } from 'astro/config'
import { basaltAstro } from 'basalt-ui/astro'

// https://astro.build/config
export default defineConfig({
  site: 'https://example.com',
  integrations: [react(), basaltAstro({ crawl: {} }), sitemap()],
})
ASTRO
quiet ./node_modules/.bin/astro build
grep -qF '<loc>https://example.com/sitemap-0.xml</loc>' dist/sitemap.xml || { echo "FAILED: basaltAstro() wrote no sitemap.xml index over the sitemap files"; exit 1; }
cmp -s dist/sitemap.xml dist/sitemap-index.xml || { echo "FAILED: sitemap.xml is not the index @astrojs/sitemap wrote, which comes after basaltAstro() in integrations"; exit 1; }
quiet ./node_modules/.bin/basalt-ui doctor
grep -qF '"check": "bun run lint && astro check && bun run build"' package.json || { echo "FAILED: init wrote no check script on a site"; exit 1; }
echo "site: init wired it; the consumer adds site, sitemap and crawl; the frozen reinstall builds, sitemap.xml names the sitemap, doctor passes"

echo "==> site: a Dialog outside an island fails the build, naming the part and the fix"
# The silent case: a component of the site's own that composes the Dialog, placed with no directive,
# renders its trigger to HTML and ships no JavaScript to open it.
mkdir -p src/components
cat >src/components/Details.tsx <<'TSX'
import { Dialog, DialogContent, DialogTrigger } from 'basalt-ui/ui/dialog'

export function Details() {
  return (
    <Dialog>
      <DialogTrigger>Open</DialogTrigger>
      <DialogContent title="Details">Never opens: no island.</DialogContent>
    </Dialog>
  )
}
TSX
cat >src/pages/dead.astro <<'ASTRO'
---
import Layout from '../layouts/Layout.astro'
import { Details } from '../components/Details'
---
<Layout title="Dead" description="A part outside an island.">
  <Details />
</Layout>
ASTRO
if out=$(./node_modules/.bin/astro build 2>&1); then echo "FAILED: the build passed with a dead Dialog"; exit 1; fi
for want in 'Dialog (data-slot="dialog-trigger") on /dead/index.html' 'client:visible'; do
  grep -qF "$want" <<<"$out" || { echo "FAILED: the build error does not say: $want"; echo "$out"; exit 1; }
done
rm src/pages/dead.astro src/components/Details.tsx
echo "dead island: the build fails naming Dialog, its page and the fix"

echo "==> 2.x: an install the published 2.29.0 made becomes a 3.x one"
cd "$OLD"
git init -q
cp -R "$STOCK/." .
cp "$APP/tsconfig.json" "$APP/tsconfig.app.json" "$APP/tsconfig.node.json" .
echo '{ "name": "pack-old", "private": true, "type": "module", "scripts": { "build": "tsc -b && vite build", "lint": "oxlint" } }' >package.json
quiet cooldown_bun add "react@$REACT" "react-dom@$REACT"
# The fixture is the real thing: 2.x's own `init`, from the one 2.x release the registry cannot change.
quiet cooldown_bun add --exact basalt-ui@2.29.0
quiet ./node_modules/.bin/basalt-ui init --no-install
# The hook 2.x told the repo to add by hand, and one edit of the app's own in a 2.x rule.
mkdir -p .claude
cat >.claude/settings.json <<'JSON'
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Write|Edit|MultiEdit",
        "hooks": [{ "type": "command", "command": "node_modules/.bin/basalt-ui guard-hook" }]
      }
    ]
  }
}
JSON
echo "- the app's own line" >>.claude/rules/basalt-mantine.md
quiet cooldown_bun add --dev "vite@$VITE" "@vitejs/plugin-react@$PLUGIN_REACT" "typescript@$TS" \
  "@types/react@$TYPES_REACT" "@types/react-dom@$TYPES_REACT"
# A copy that loses .basalt/: the catalog alone knows the real 2.x files, rendered rule paths and all.
cp -R "$OLD/." "$LOST/"
quiet cooldown_bun add --exact "$TGZ"
quiet cooldown_run ./node_modules/.bin/basalt-ui init --profile app
(
  cd "$LOST"
  rm -rf .basalt node_modules
  quiet cooldown_bun add --exact "$TGZ"
  quiet ./node_modules/.bin/basalt-ui init --profile app --no-install
  node -e "if (!('src' in JSON.parse(require('node:fs').readFileSync('.basalt/manifest.json', 'utf8')).roots)) process.exit(1)" ||
    { echo "FAILED: without .basalt/ init did not take the 2.x basalt.roots"; exit 1; }
  [ ! -e .claude/rules/basalt-batteries.md ] || { echo "FAILED: without .basalt/ init kept an unedited 2.x rule"; exit 1; }
  out=$(./node_modules/.bin/basalt-ui doctor 2>&1) || true
  left=$(grep -F '(basalt-app setup: 2.x file)' <<<"$out" || true)
  [ "$(grep -c . <<<"$left")" = 1 ] && grep -qF basalt-mantine.md <<<"$left" ||
    { echo "FAILED: without .basalt/ only the edited 2.x rule may be left"; echo "$out"; exit 1; }
)
node -e "
  const fs = require('node:fs')
  const fail = (why) => { console.error('FAILED: ' + why); process.exit(1) }
  const manifest = JSON.parse(fs.readFileSync('.basalt/manifest.json', 'utf8'))
  if (manifest.profile !== 'app' || manifest.files !== undefined) fail('the manifest is not the 3.x one')
  if (!('src' in manifest.roots)) fail('init did not take the 2.x basalt.roots')
  for (const gone of ['.claude/rules/basalt-batteries.md', '.claude/rules/basalt-controls.md']) {
    if (fs.existsSync(gone)) fail('init kept the unedited ' + gone)
  }
  if (!fs.readFileSync('.claude/rules/basalt-mantine.md', 'utf8').includes('the app\'s own line')) fail('init lost an edited 2.x rule')
  if (!fs.existsSync('.claude/rules/basalt-page.md')) fail('the 3.x rules were not placed')
  const settings = fs.readFileSync('.claude/settings.json', 'utf8')
  if (settings.includes('guard-hook') || !settings.includes('.basalt/hook.mjs')) fail('the hook entries are not the 3.x ones')
  if (/mantine/i.test(fs.readFileSync('DESIGN.md', 'utf8'))) fail('the unedited 2.x DESIGN.md was not reseeded')
"
if out=$(./node_modules/.bin/basalt-ui doctor 2>&1); then echo "FAILED: doctor passed over 2.x leftovers"; exit 1; fi
for want in \
  '.claude/rules/basalt-mantine.md: a 2.x file' '(basalt-app setup: 2.x file)' \
  'package.json: still runs the removed' 'lefthook.yml: still runs the removed' '(basalt-app setup: 2.x command)' \
  '.oxlintrc.json: extends basalt-ui/configs/oxlint.json' '(basalt-app setup: 2.x lint config)' \
  '(basalt-app setup: Router entry)' '(basalt-app setup: Vite plugins)'; do
  grep -qF "$want" <<<"$out" || { echo "FAILED: doctor does not name: $want"; echo "$out"; exit 1; }
done
# The agent's edits, each as its setup step says.
rm .claude/rules/basalt-mantine.md
node -e '
  const fs = require("node:fs")
  const edit = (file, change) => fs.writeFileSync(file, change(fs.readFileSync(file, "utf8")))
  edit("package.json", (t) => { const p = JSON.parse(t); delete p.scripts["lint:basalt"]; return JSON.stringify(p, null, 2) + "\n" })
  edit("lefthook.yml", (t) => t.slice(0, t.indexOf("\n# The theme guard runs")) + "\n")
  edit(".github/workflows/check.yml", (t) => t.replaceAll("basalt-ui check-theme", "basalt-ui lint"))
  edit(".oxlintrc.json", (t) => { const c = JSON.parse(t); c.extends = c.extends.filter((e) => !e.includes("basalt-ui/configs/")); return JSON.stringify(c, null, 2) + "\n" })
'
if out=$(./node_modules/.bin/basalt-ui doctor 2>&1); then echo "FAILED: doctor passed with the 2.x wiring"; exit 1; fi
if grep -qF '✖ 13' <<<"$out"; then echo "FAILED: a 2.x leftover remains after its step"; echo "$out"; exit 1; fi
# The 2.x scaffold nobody edited: deleted, the two stock files back, and init writes the 3.x one.
rm -rf src/main.tsx src/routes src/lib/nav.tsx src/routeTree.gen.ts
cp "$STOCK/vite.config.ts" vite.config.ts
cp "$STOCK/src/main.tsx" src/main.tsx
quiet cooldown_run ./node_modules/.bin/basalt-ui init --profile app
quiet ./node_modules/.bin/basalt-ui doctor
quiet ./node_modules/.bin/basalt-ui sync --check
echo "2.x: init took the 2.x manifest, doctor named each step and passes once none is left"

echo "PACK CONSUMERS PASSED"
