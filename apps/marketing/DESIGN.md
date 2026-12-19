# marketing — Design

> Seeded by `basalt-ui init`, then yours: `sync` never rewrites it and no version is stamped here
> (run `basalt-ui doctor` for the version). It records this app's intent and its narrow deltas; the law is in
> `.claude/rules/basalt-*.md`. The managed `AGENTS.md` block states the precedence once and does not
> import this file, so an agent reads it by name before it designs a screen.

## Identity

marketing inherits the basalt-ui identity, and every value behind it is derived from the
`basalt()` configuration, so this region names no value. Silence means "the defaults, unchanged".

- **Accent hue:** blue (one accent, spent where a decision turns on it)
- **Knobs:** none set. Record any non-default `derive`, `fonts`, `radius` or `density` here, with its reason.

## Direction

_The owner's words, 2026-12-11 (voice memo, translated); the posture is `docs/archive/landing/CONCEPT.md`._

basalt-ui.com is a landing page for a product that must sell itself: it takes the persuade posture, not the
restraint of an app. Its pages "deliver the key message", are "professional, well animated, good spacing,
great responsiveness" and "ahead of the industry". The components are "already there, good and totally
flexible", so the page is built from the shipped parts with the real product as the picture.

- **Landing, product and feature pages:** full commitment: one promise, the product large on the first screen,
  one bold move, motion that shows the product working. Tokens, both color schemes, contrast, logical
  properties, the budgets and reduced motion still hold.
- **Articles, guides, docs and legal pages:** restraint, as everywhere else.

## Series

The color of a metric is authored once, as a `{ light, dark }` pair in src/basalt.tokens.ts. A
series earns a hue for a trend, a status or a split a reader must tell apart; the rest stay neutral.

| Series     | Key | Why it earned a hue |
| ---------- | --- | ------------------- |
| _none yet_ |     |                     |

## Deviations

A deviation only narrows a default (a smaller set, a stricter limit) and carries its reason on the
same line. A deviation that widens the law is an eject or a waiver, recorded where it lives.

- _none yet_
