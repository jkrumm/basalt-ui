# {{APP_NAME}} — Design

> Seeded by `basalt-ui init`, then yours: `sync` never rewrites it and no version is stamped here
> (run `basalt-ui doctor` for the version). It records this app's intent and its narrow deltas; the law is in
> the `basalt-*` rules the `AGENTS.md` block points at. The managed `AGENTS.md` block states the precedence once and does not
> import this file, so an agent reads it by name before it designs a screen.

## Identity

{{APP_NAME}} inherits the basalt-ui identity. Every color is derived by `basalt-ui tokens:css` from
the flags recorded in `.basalt/manifest.json`, so this region names no value. Silence means "the defaults, unchanged".

- **Accent hue:** set by `--accent` in the `tokens` rows of `.basalt/manifest.json`, the default where none is (one accent, spent where a decision turns on it)
- **Palette flags:** for each non-default `--accent`, `--neutral`, `--vibrancy` or `--accents` there, record the reason here and no value.
- **Density:** the `data-density` default (`dense`, `normal` or `comfortable`) if not `normal`, with its reason. Radius has no knob and the three faces ship in `fonts.css`.
- **Instead of:** what the reader uses today, named: a product, a stack of tools, nothing.
- **Their words:** how that reader says the job, quoted from a source.
- **Taken:** the angle this product takes that the alternative does not, in one line.
- **checked:** the date each field above was last checked against its source.
- **References:** shelf ids, rows of the repo root's `docs/design/shelf.md`, that a person picked for this look.

A person's verdicts on this product's look and words are in `docs/design/verdicts.md` beside this file, which the first sitting creates: one row per point with where it is, his words, what is true now, its status, the change and a crop. No agent writes a rule from one note.

## Direction

_What the app is for, who reads it, the tone it keeps. A person's words; a sitting may draft it from their dictation and they correct it._

## Series

The color of a metric is authored once, as a `{ light, dark }` pair under `series.<group>.<key>` in
{{SERIES_MODULE_PATH}}; a chart takes the pair, an HTML mark `groupTokens('<group>', …)`'s variable. A
series earns a hue for a trend, a status or a split a reader must tell apart; the rest stay neutral.

| Series     | Key | Why it earned a hue |
| ---------- | --- | ------------------- |
| _none yet_ |     |                     |

## Deviations

A deviation only narrows a default (a smaller set, a stricter limit) and carries its reason on the
same line, set off by " — ", " -- ", " because " or "reason:" (`- no dark charts — print needs light`). A deviation that widens the law is an eject or a waiver, recorded where it lives.

- _none yet_
