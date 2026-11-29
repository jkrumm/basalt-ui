# Set up a basalt-ui app

The CLI places files and checks; you make the edits. `init` writes what does not exist yet, and edits a file the app owns only while that file is still untouched stock: create-vite 9 `react-ts`, create-astro `minimal` or `framework-react`, or what `init` itself wrote before. It leaves any other file as it is and prints a `kept` line for it. Two edits are structural instead: an ignore file gains the lines it lacks, and a strict-JSON `.oxlintrc.json` or `.oxfmtrc.json` gains the keys it lacks; a commented one is left, with a `to do` line. `doctor` then names each step still open. Never edit a file back to the stock form so that `init` patches it.

## 1. Install and init

1. `bun add basalt-ui`, then `./node_modules/.bin/basalt-ui init --profile <profile> [--root src]` once, at the git or workspace root. Never run it through `bunx`, `init` included. In a workspace, use the app package's own `node_modules/.bin/basalt-ui`. `--no-install` writes the files and prints the install commands instead of running them.
2. `init` installs the profile's peers at the pins it prints. Install the peers of each further subpath you import: the generated doc of the export names its `peers`, and `llms.txt` lists them per subpath. A submit form is `basalt-ui/form`, which takes `@tanstack/react-form`.
3. `init` writes `tokens.css` (`tokens:css --out`, in the first `--root`) and the series file `src/basalt.tokens.ts`. Both belong to the app and are committed. A `tokens` app imports `tokens.css` and stops here. To retune, run `tokens:css` again with `--accent` or `--neutral`. To change the font stacks, write `fonts:css --out` beside it, imported after `tokens.css`.
4. Read `init` to its last line. It runs `doctor` and ends by sending you here.

## 2. The doctor loop

Run `./node_modules/.bin/basalt-ui doctor` and read every line. Each failing line ends in `(basalt-app setup: <step>)`, and the heading of that name below is the fix. Make the edit, then run `doctor` again. `SKIPPED` fails too. You are done when it prints that all checks passed. A line with no step names its own command (`sync`, an install line): run that command.

### Vite plugins

`plugins: [tanstackRouter({ target: 'react', autoCodeSplitting: true }), react(), tailwindcss(), basalt()]`, with `tanstackRouter` from `@tanstack/router-plugin/vite`, `tailwindcss` from `@tailwindcss/vite` and `basalt` from `basalt-ui/vite`. The router plugin goes first, and only at `app` with file routes. Below `app` the list is `[react(), tailwindcss(), basalt()]`. A TanStack Start host puts `tanstackStart({ router: { autoCodeSplitting: true } })` first instead. Keep every other plugin and option the config has. The reasons are in [vite](node_modules/basalt-ui/docs/vite.md).

### Stylesheet entry

The app has one entry, which its main module imports. It begins exactly like this, with paths relative to the entry file:

```css
@import 'basalt-ui/tailwind.css';
@import './tokens.css';
@import './basalt.tokens.css';
@import '../.basalt/sources.css';
```

`tailwind.css` already brings `tailwindcss`, the shipped tokens and the fonts, so import none of them again. The sources path ends at the Vite root. The app's own rules follow the imports. Outside Vite, list your own Tailwind sources.

### Viewport

`index.html` carries `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />`: the safe-area insets need `viewport-fit=cover`, and the page never locks zoom.

### Router entry

`app` profile. The entry mounts `BasaltProvider` from `basalt-ui/router` once, with the router built from `routerDefaults` and the `Register` interface declared ([basalt-provider](node_modules/basalt-ui/docs/basalt-provider.md)). The seeds are in `node_modules/basalt-ui/agent/templates/`: `main.tpl` for the entry, `__root.tpl` and `_app.tpl` for the routes. Mount the frame once in the `_app` layout route ([app-shell recipe](recipes.md)) and declare `NAV` once with [defineNav](node_modules/basalt-ui/docs/define-nav.md). Gate an authenticated app in the `beforeLoad` of the `_app` layout route, never in the root's, since `login` sits outside `_app` and loaders fire before any gate component renders. A TanStack Start host is `init --profile app --start`. The app owns `@tanstack/react-start` (`bun add` it) and reads `window` and storage only in effects or behind `ClientOnly`.

### Lint script

Something runs `basalt-ui lint`, for example `"lint": "<what it ran> && basalt-ui lint"` in `package.json`, lefthook or `make check`.

### Build order

A file-routed app's `build` runs Vite before `tsc`: `vite build && tsc -b`. `tsc` reads the route tree that the router plugin writes, so a `tsc` that runs first fails on every new route.

### Astro integration

`integrations: [react(), basaltAstro()]`, with `basaltAstro` from `basalt-ui/astro` placed after `react()`. It owns Tailwind, the sources sheet and the head scripts, so a site adds none of them by hand.

## 3. After doctor passes

Fill in `DESIGN.md` (identity, series dictionary, deviations), then run the repo gate, which runs lint, typecheck and the build, and fix each finding at its source. In CI, `sync --check`, `doctor` and `tokens:css --out <file> --check` each fail on a stale file.
