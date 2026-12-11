---
title: Installation
description: Set up each basalt-ui profile, from an Astro site or a Vite app down to the tokens alone.
---

Install the package, then run `init` from the local bin with a profile. The commands below use Bun;
`init` installs the profile's peers with the package manager of your lockfile. Do not run the CLI
through `bunx`: its cache can start another version than the one you installed.

| Profile  | Your project                             | What you get                                          |
| -------- | ---------------------------------------- | ----------------------------------------------------- |
| `site`   | A static content site on Astro           | Static parts, the stylesheet, lint rules, agent layer |
| `app`    | A multi-page React app on the shell      | Shell, router scaffold and every part                 |
| `parts`  | A React app with its own frame           | The primitives and parts, without the shell           |
| `bridge` | A React app that keeps its own parts     | Tailwind 4, `cn`, lint rules, agent layer             |
| `tokens` | Anything else: plain HTML, email, canvas | The CSS variables and fonts                           |

The profile is always named, never guessed. `--root` names the source folder its checks apply to.

## site

```bash
bun create astro@latest my-site --template minimal --no-git --install --yes
cd my-site
bun add basalt-ui
./node_modules/.bin/basalt-ui init --profile site --root src
bun run check
```

In a stock Astro project, `init` adds `react()` and `basaltAstro()` to the config, writes a layout and
turns `check` into lint, type check and build. It leaves one line to you: set `site` in
`astro.config.mjs` to your deployed URL, or the pages get no canonical link.

## app

```bash
bun create vite my-app --template react-ts --no-interactive
cd my-app
bun install
bun add basalt-ui
./node_modules/.bin/basalt-ui init --profile app --root src
bun run check
```

`init` replaces the untouched Vite demo with a TanStack Router entry, the shell layout, a navigation
file and a start page. Files you have changed are kept, and `doctor` names the step that wires each one.
The [first page](/docs/first-page) continues from here.

## parts

For a React app on Vite that keeps its own entry, routes and frame and uses the shipped parts:

```bash
bun add basalt-ui
./node_modules/.bin/basalt-ui init --profile parts --root src
./node_modules/.bin/basalt-ui lint --baseline
bun run check
```

`init` wires the Vite plugin and the stylesheet entry. Screens written before basalt-ui will have lint
findings, the stock Vite demo included. `lint --baseline` records them in `.basalt/baseline.json`, so
the check passes and fails only on what you add. Commit the file.

## bridge

For an app that keeps its own components and wants the tokens, the lint rules and the agent layer:

```bash
bun add basalt-ui
./node_modules/.bin/basalt-ui init --profile bridge --root src
./node_modules/.bin/basalt-ui lint --baseline
bun run check
```

If your components use Tailwind's default class names or shadcn's, import `basalt-ui/bridge.css`
directly after `basalt-ui/tailwind.css`.

## tokens

In a project with a `package.json` and a `src` folder:

```bash
bun add basalt-ui
./node_modules/.bin/basalt-ui init --profile tokens --root src
printf "@import './tokens.css';\n" > src/index.css
npm pkg set scripts.lint='basalt-ui lint'
./node_modules/.bin/basalt-ui doctor
```

`init` writes `src/tokens.css` and ends with one failing check until a stylesheet imports it and a
script runs `basalt-ui lint`. The `printf` and `npm pkg set` lines do that. `printf` writes
`src/index.css`; if you already have a stylesheet, add the `@import` line to it instead.

## After init

```bash
./node_modules/.bin/basalt-ui doctor
```

`doctor` checks the install and names the fix for each failing line. After an upgrade, run
`./node_modules/.bin/basalt-ui sync` and then `doctor`. The full behaviour of every command is in the
[package README](https://github.com/jkrumm/basalt-ui/blob/master/packages/basalt-ui/README.md).
