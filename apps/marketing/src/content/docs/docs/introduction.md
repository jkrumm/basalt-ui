---
title: Introduction
description: What basalt-ui is for, who it is not for, and what comes with it.
---

basalt-ui is an opinionated framework for dashboards, internal tools and content sites built with
React. The primitives sit on Base UI, the styling on Tailwind 4, and the app parts on TanStack. One
token layer gives an app, its docs and its marketing pages the same look in light and dark.

Use it when you want those decisions made already: you pick an accent and a neutral. Spacing,
type, chart styling, loading states and error states come with the parts. It also fits a codebase that coding agents write
in: the rules ship with the package, and a lint run enforces the ones a tool can check.

## Who it is not for

- A product with its own visual language. The knobs are few on purpose.
- A project that cannot use React. Only the [tokens profile](/docs/installation#tokens) applies there.
- A setup other than Vite or Astro, if you expect `init` to wire it.
- A team that does not want lint to fail on a color literal or a hand-built table.

## What is in it

- **Primitives** on Base UI: buttons, forms, dialogs, menus and the rest.
- **App parts**: shell, navigation, pages, cards, data tables and charts, with their states.
- **AI chat parts**: messages, a composer and streamed replies.
- **Static parts** for Astro, rendered to HTML with no client JavaScript until you add an island.
- **Tokens**: the `--basalt-*` layer, usable without React.
- **An agent layer**: rules, skills, a design reviewer and an edit hook. See [Agents](/docs/agents).

Every part has its own page in the package, listed under
[docs/](https://github.com/jkrumm/basalt-ui/blob/master/packages/basalt-ui/docs). The same files install with the package, so
`./node_modules/.bin/basalt-ui docs stat-card` prints the one that matches your version.

## Start here

- [Installation](/docs/installation): pick a profile and set it up.
- [First page](/docs/first-page): from an empty folder to a dashboard.
