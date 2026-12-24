<!-- prettier-ignore-start -->
<!-- about:start -->
# Basalt UI

UI framework for agents. Dashboards, docs and landing pages in one design language.

[![CI](https://github.com/jkrumm/basalt-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/jkrumm/basalt-ui/actions/workflows/ci.yml) [![Scan](https://github.com/jkrumm/basalt-ui/actions/workflows/security.yml/badge.svg)](https://github.com/jkrumm/basalt-ui/actions/workflows/security.yml) [![npm](https://img.shields.io/npm/v/basalt-ui)](https://www.npmjs.com/package/basalt-ui) [![Licence](https://img.shields.io/github/license/jkrumm/basalt-ui)](https://github.com/jkrumm/basalt-ui)

[Website](https://basalt-ui.com) · [GitHub](https://github.com/jkrumm/basalt-ui)

Built with [RollHook](https://rollhook.com).
<!-- about:end -->
<!-- prettier-ignore-end -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/marketing/src/assets/proof/board-desktop-dark.webp">
  <img src="apps/marketing/src/assets/proof/board-desktop-light.webp" alt="A Basalt UI parts page: stat cards above a kanban board, inside the app shell">
</picture>

- Built on Base UI primitives and Tailwind 4, with TanStack Router, Charts and Table.
- Charts, an app shell, forms, data tables and an agent-chat composer.
- basalt-ui init writes Claude Code rules, skills and an AGENTS.md block into your app.
- Beta: breaking changes ship on 3.x.

Agent: `llms.txt` in the package indexes every export.

## Install

```bash
bun add basalt-ui
# basalt-ui ships its engines; install the framework you build on (every peer is optional)
bun add react react-dom tailwindcss @tanstack/react-router @tanstack/react-query
```

Scaffold the repo doctrine (Claude Code rules + skills, `AGENTS.md` block, `DESIGN.md` seed, toolchain seeds):

```bash
./node_modules/.bin/basalt-ui init --profile app --root src
```

The [package README](./packages/basalt-ui/README.md) holds the quick start, every subpath export, the token system and the adapters, and anyone upgrading from 2.x should read section 3.0.0 of [MIGRATING.md](./packages/basalt-ui/MIGRATING.md). If your app is not React, the token system works without React and without a bundler:

```bash
./node_modules/.bin/basalt-ui tokens:css --out src/tokens.css
```

## Repository Structure

```
basalt-ui/
├── packages/basalt-ui/    # the published npm package (basalt-ui)
├── apps/playground/       # @basalt-ui/playground — workspace:* consumer, everyday iteration surface
├── apps/expression/       # @basalt-ui/expression — the expression trial scenarios
└── apps/marketing/        # basalt-ui.com, the site
```

## Development

```bash
bun install
bun run dev              # = dev:playground
```

## License

Apache 2.0
