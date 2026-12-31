/**
 * `docs/vite.md` is generated from this text (`renderViteDoc`) and a test pins the two; edit here.
 * Regenerate: bun packages/basalt-ui/src/vite/doc.ts
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const VITE_DOC = `Usage (vite.config.ts):

  import tailwindcss from '@tailwindcss/vite'
  import { basalt } from 'basalt-ui/vite'
  export default { plugins: [react(), tailwindcss(), basalt()] }

  /* src/index.css: the one stylesheet entry, in this order. \`init\` writes it in a stock app. */
  @import 'basalt-ui/tailwind.css';
  @import './tokens.css';
  @import './basalt.tokens.css';
  @import '../.basalt/sources.css';

  tailwind.css imports tailwindcss, the shipped tokens and fonts, so none of them is imported again.
  ./tokens.css is the app's own \`tokens:css --out\` output; it follows tailwind.css so a retune wins.
  Without a retune, leave it out. ./basalt.tokens.css is the series sheet \`tokens:css --extra\` writes from src/basalt.tokens.ts (\`init\` seeds both).
  The sources path is relative to this file and ends at the Vite root.

  TanStack Start host (\`init --profile app --start\`): the router plugin is Start's, first in the list, before the React plugin.
  export default { plugins: [tanstackStart({ router: { autoCodeSplitting: true } }), viteReact(), tailwindcss(), basalt()] }
  There is no index.html: the root route's shellComponent is the document, and \`basalt()\` has nothing to inject into, so the
  scheme script runs from the root route (\`ScriptOnce\` with \`themeScript()\` from \`basalt-ui/theme-script\`).

At buildStart, in dev and in every build (deploy builds run where CI does not), basalt() fails
naming the one command that fixes it:
  missing peer      an imported subpath (or a primitive or composite it reaches) needs a peer
                    that is not installed: "Run: bun add <peers>". The peers come from the
                    subpath allotment; the engines under a subpath or a primitive ship with basalt-ui.
  stale seed        an ejected file's recorded seedDigest differs from the installed seed plus
                    guard: "Run: basalt-ui sync". A release that does not touch the seed asks
                    nothing. origin "local" records no digest and is skipped.

One copy: resolve.dedupe names 'basalt-ui' when the Vite root resolves it, so an import from a
workspace package gets the app's copy. An isolated linker installs one copy per optional-peer set,
and two of them in one bundle mean duplicated parts and React contexts. basaltAstro() adds the same
entry from the site root.

With ejects (manifest.ejected rows whose root lies inside this Vite root) it adds:
  resolve.alias          ^basalt-ui/ui/<name>$ -> the local file, so npm composites follow it
  ssr.noExternal         ['basalt-ui'], so the SSR build applies the alias (ERR_MODULE_NOT_FOUND
                         without it)
  optimizeDeps.exclude   the composite subpaths (basalt-ui/page, cards, ...), so no ejected file
                         is frozen into .vite/deps
With no ejects it adds none of these.

In a client build the first load (what the entry imports statically) is a handful of files: react-*.js
(React and react-dom, about 220 kB raw), engines-*.js (Base UI, UI SDK, Floating UI, the TanStack chart, table and
virtual engines, d3), charts-*.js (basalt-ui's tokens and charts) and initial-*.js (the rest of it), so an
app with many lazy routes does not preload hundreds of small files. A first app build with a chart and a
table stays under Vite's 500 kB chunk warning, and an app release leaves the vendor chunks cached. Parts
that load on demand stay out of the first load, their engines and charts split by who imports them; so does
a module only such a part runs, even where a first-load module names it in an import the build drops. A
vendor chunk also holds the modules its vendors import, so no first-load chunks import each other. A module
with a top-level await, and every module that imports it, is left out of these chunks: a part loaded on
demand imports from them, so an entry awaiting one would never finish. The entry's own module is left out
too, so the Vite build manifest keeps the entry chunk (index.html, isEntry) for a host that reads it. A Vite
release whose rolldown is a release candidate (8.0.0) gets the vendor groups alone. An app that sets
build.rolldownOptions.output.codeSplitting or manualChunks keeps its own, and a library build (build.lib)
is left alone.

Every run it rewrites <root>/.basalt/sources.css (gitignored) when its bytes change, from the
imports of this root, of the workspace libraries it depends on (linked packages outside node_modules)
and of the installed packages composing basalt-ui (below).
A build lists files, so the stylesheet carries only the parts the app draws:
  @source not "<basalt-ui>"             first: Tailwind would scan every sibling of a listed file in a
                                       node_modules below the Vite root, and the last matching line wins
  @source "<basalt-ui>/<dir>/<file>.js" per module those imports run: a named import is followed through
                                       a barrel to the module that declares it, and on through every
                                       import of that module, lazy ones included. A relative import
                                       that leaves the scanned directories is followed file by file; a
                                       path alias to a directory outside them is not
  @source not "<basalt-ui>/ui/<name>.*" per ejected primitive (its local file is the app's own source)
The dev server and basalt-ui lint list directories, so a part added from a subpath already in use is
styled without a restart:
  @source "<basalt-ui>/<dir>"           per reached subpath, closed over declared edges,
                                       the primitives its modules run (through core too)
  @source not "<basalt-ui>/ui/<name>.*" per shipped primitive not reached, and per ejected one
Both add:
  @source not "../.stylelintrc.basalt.json" and the oxlint preset: the placed presets at the root,
                                       whose strings would otherwise become utilities
An import added in dev is picked up on the next start. sources: false skips the file.

Table tiers: a module of the app that imports basalt-ui/table gets \`import 'basalt-ui/table.css'\`
appended (the tier sheet: cards below the phone width, in @layer basalt.table), so the app adds no
import of its own. A module that already imports the sheet, and anything under node_modules, is left
alone. Without basalt() the app imports basalt-ui/table.css itself.

Prose sheet: a module of the app that imports Prose or ArticleLayout from basalt-ui/page, or partView
from basalt-ui/ai, gets
\`import 'basalt-ui/prose.css'\` appended, so the stock stylesheet (basalt-ui/tailwind.css) styles
.basalt-prose with no import of its own. A module that already imports the sheet, and anything under
node_modules, is left alone. Without basalt() the app imports basalt-ui/prose.css itself.

Installed packages: a dependency under node_modules whose peerDependencies name basalt-ui (and such
dependencies of its own) is read for what it imports from basalt-ui. Those subpaths enter sources.css,
and an app module importing the package gets the table and prose sheets they need. The peer gate
stays on the app's own imports.

Code grammars: CodeBlock loads each grammar with its own dynamic import, so an app's build emits
every one of them, about 1 MB of minified JavaScript, whatever it shows. basalt({ codeLanguages:
['sql', 'bash'] }) ships only the named ones; a fence in another language renders plain. Names are
typescript, tsx, javascript, jsx, json, jsonc, bash (with sh and zsh), css, html, yaml, markdown,
sql, python, go, rust, diff, toml and dockerfile, or a fence alias such as ts or yml; another name
fails the config. html brings css and javascript with it. The narrowing applies to the dev server as
to the build, and with it basalt() adds ssr.noExternal ['basalt-ui'], so a server render colors the
same fences the browser does. A Vite app only: basaltAstro() has no such option.

The head (transformIndexHtml), replacing 2.x basaltAppPlugin:
  <meta charset> hoisted first, a viewport meta when the shell has none, the theme script from
  basalt-ui/theme-script (once; options: themeScript, false to omit), and the theme-color pair
  (themeColor: 'auto' = the default palette's canvas, a { light, dark } pair, or false).
  setScheme and a mounted BasaltProvider give the browser bar the color of a picked scheme.
  themeScript takes the script's own options (key: the storage key it reads, default basalt:scheme;
  attribute, default, cookie, appearance, zoom) and file: true, which emits the script as
  basalt-theme.<hash>.js and loads it with a blocking <script src> in the head instead of inline,
  for a page under script-src 'self' (no hash, no 'unsafe-inline'). A string names a directory under the out dir
  instead (\`file: 'assets/theme'\`), so a host that serves only /assets/* and / needs no extra route.
  There is no anti-FOUC <style>: the script stamps data-theme before paint, tokens.css paints.
  app: { name, shortName, description, display, startUrl, scope, id, backgroundColor, icons,
         darkreader, seo, manifest, serviceWorker } adds site.webmanifest, its link, the icons
  that name rel, the apple and darkreader metas, SEO tags, and the service worker.

app.serviceWorker (off by default):
  'shell'         basalt's own worker, no dependency. A build emits sw.js and registers it from
                  index.html; a dev server gets neither. It precaches the page and the built scripts,
                  styles, fonts and images. The page is network first, the precached copy offline; a
                  precached asset is cache first. Every other request, public/ files and /api
                  included, is left to the browser, and nothing is cached at runtime. A new build's
                  worker takes over once the app's tabs are closed. An app that has its own
                  public/sw.js deletes it and its register() call.
  true | object   workbox through the optional peer vite-plugin-pwa; the object is merged over the
                  defaults. Absent peer: one warning, no worker.

Open: F9 (HMR on an edited ejected file in a real dev server, with optimizeDeps.exclude) is not
claimed here; it is recorded open for v3-spike-f3-eject. Until it passes, restart the dev server
after editing an ejected file if the edit does not show.

basalt() replaces the 2.x basaltAppPlugin and basaltViteConfig on basalt-ui/vite.
Options type: Parameters<typeof basalt>[0].`

export function renderViteDoc(): string {
  return (
    '# basalt-ui/vite: basalt()\n\n' +
    'Generated from `src/vite/doc.ts`; edit it there.\n\n' +
    '```text\n' +
    `${VITE_DOC}\n` +
    '```\n'
  )
}

export const VITE_DOC_PATH = fileURLToPath(new URL('../../docs/vite.md', import.meta.url))

if (import.meta.main) writeFileSync(VITE_DOC_PATH, renderViteDoc())
