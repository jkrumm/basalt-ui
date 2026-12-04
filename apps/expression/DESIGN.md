# @basalt-ui/expression — Design

> Seeded by `basalt-ui init`, then yours: `sync` never rewrites it and no version is stamped here
> (run `basalt-ui doctor` for the version). It records this app's intent and its narrow deltas; the law is in
> `.claude/rules/basalt-*.md`. The managed `AGENTS.md` block states the precedence once and does not
> import this file, so an agent reads it by name before it designs a screen.

## Identity

@basalt-ui/expression inherits the basalt-ui identity. Every color is derived by `basalt-ui tokens:css` from
the flags recorded in `.basalt/manifest.json`, so this region names no value. Silence means "the defaults, unchanged".

- **Accent hue:** blue (one accent, spent where a decision turns on it)
- **Palette flags:** none set. Record a non-default `--accent`, `--neutral`, `--vibrancy` or `--accents` here, with its reason.
- **Density:** the `data-density` default (`dense`, `normal` or `comfortable`) if not `normal`, with its reason. Radius has no knob and the three faces ship in `fonts.css`.

## Direction

_A person writes this: what the app is for, who reads it, the tone it keeps. Agents leave it empty._

## Series

The color of a metric is authored once, as a `{ light, dark }` pair under `series.<group>.<key>` in
src/basalt.tokens.ts; a chart takes the pair, an HTML mark `groupTokens('<group>', …)`'s variable. A
series earns a hue for a trend, a status or a split a reader must tell apart; the rest stay neutral.

| Series                 | Key                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Why it earned a hue                                                |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| One group per scenario | `n95.*`, `n88.*`, `n71.*`, `n65.*`, `n67.*`, `harbour.*`, `sleep.*`, `cut.*`, `schedule.*`, `mem.*`, `wait.*`, `load.*`, `night.*`, `wealth.*`, `wind.*`, `volume.*`, `line.*`, `radio.*`, `model.*`, `spend.*`, `reading.*`, `path.*`, `fitness.*`, `ship.*`, `household.*`, `owner.*`, `bar.*`, `sprint.*`, `task.*`, `router.*`, `frost.*`, `served.*`, `training.*`, `wiki.*`, `projects.*`, `speed.*`, `issue.*`, `container.*`, `walk.*`, `stuck.*`, `budget.*`, `week.*`, `inbox.*`, `month.*`, `charge.*`, `credit.*`, `outage.*`, `homelab.*`, `spotWind.*`, `darksite.*`, `n68.*`, `ride.*`, `n64.*`, `n66.*`, `n63.*`, `n70.*`, `n74.*`, `n72.*`, `n80.*`, `n73.*`, `n76.*`, `n79.*`, `n81.*`, `n82.*`, `n84.*`, `n75.*`, `n85.*`, `n90.*`, `n89.*`, `n93.*`, `n91.*`, `n97.*`, `n98.*`, `n96.*`, `n94.*` | The scenario's page plan says why each of its series is told apart |

## Deviations

A deviation only narrows a default (a smaller set, a stricter limit) and carries its reason on the
same line, set off by `—`, `--`, `because` or `reason:` (`- no dark charts — print needs light`). A deviation that widens the law is an eject or a waiver, recorded where it lives.

- _none yet_
