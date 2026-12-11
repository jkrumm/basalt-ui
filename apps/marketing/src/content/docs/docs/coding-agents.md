---
title: Agents
description: The prompt to paste, and what basalt-ui places for Claude Code, Codex, OpenCode and Pi.
slug: docs/agents
---

`init` sets a repository up for coding agents as well as for you: rules that load with the files they
apply to, skills for the longer procedures, and a hook that lints the agent's edits.

## The prompt

Paste this into your agent in a fresh Vite React app, and change step 3 to the page you want:

```text wrap
Set up basalt-ui in this project, a React app on Vite.

1. Run `bun add basalt-ui`, then `./node_modules/.bin/basalt-ui init --profile app --root src`. Never run the CLI through bunx.
2. Read what init prints and do what it says, until `./node_modules/.bin/basalt-ui doctor` passes every check.
3. Then build the start page: one stat card, one chart and one table with sample data.
4. Finish with `bun run check` and fix every finding at its source.
```

For an Astro content site, say so in the first line and use `--profile site`.

## What init places

`init` picks the harnesses already set up in the repository (their config folders, such as `.codex/`), else Claude Code. Name them
yourself with `--harness`:

```bash
./node_modules/.bin/basalt-ui init --profile app --root src --harness claude-code,codex,opencode,pi
```

| Harness     | Skills            | Design reviewer     | Edit hook               |
| ----------- | ----------------- | ------------------- | ----------------------- |
| Claude Code | `.claude/skills/` | `.claude/agents/`   | `.claude/settings.json` |
| Codex       | `.agents/skills/` | `.codex/agents/`    | `.codex/hooks.json`     |
| OpenCode    | see below         | `.opencode/agents/` | `.opencode/plugins/`    |
| Pi          | `.agents/skills/` | none                | `.pi/extensions/`       |

OpenCode reads `.claude/skills/` when Claude Code is in the list, and `.agents/skills/` otherwise. The
rules go to `.claude/rules/` when Claude Code is in the list, else to `.agents/rules/`. A managed block
in `AGENTS.md` tells every agent where they are.

| Profile                  | Rules                                                                        | Skills                                         |
| ------------------------ | ---------------------------------------------------------------------------- | ---------------------------------------------- |
| `app`, `parts`, `bridge` | `basalt-ui`, `basalt-page`, `basalt-charts`, `basalt-state`, `basalt-tokens` | `basalt-app`, `basalt-design`, `basalt-charts` |
| `site`                   | `basalt-site`, `basalt-tokens`                                               | `basalt-site`, `basalt-landing`                |
| `tokens`                 | none                                                                         | none                                           |

## The edit hook

The hook runs around the agent's edits. After a write it lints the file and hands a finding back with
its fix. A raw color comes back like this, shortened:

```text wrap
src/lib/bad.ts:1 basalt/color-literal: `#ff0000`: A BASALT.* token, alpha(BASALT.x, n) or the series file (src/basalt.tokens.ts)
```

Before a write it refuses a change to a file basalt-ui manages, since the next `sync` would rewrite it. Codex runs
the hook once you trust it in `/hooks`, Pi once you trust the project. OpenCode 1 loads no hook and
OpenCode 2 has no end-of-turn check, so there the agent runs the lint itself:

```bash
./node_modules/.bin/basalt-ui lint --changed
```

## doctor and sync

```bash
./node_modules/.bin/basalt-ui doctor
./node_modules/.bin/basalt-ui sync --check
```

`doctor` checks the install, among other things that the rules and skills are in place and that the
hook reports a seeded mistake. `sync --check` fails when a managed file differs from the installed version;
`sync` rewrites them after an upgrade. `./node_modules/.bin/basalt-ui remove` takes the agent layer out
again and keeps the app.

## Agent Skills discovery

The skills basalt-ui ships are also published for agents that find skills over HTTP: the index is at
`/.well-known/agent-skills/index.json` on basalt-ui.com, following the Agent Skills Discovery draft (0.2.0).
Each entry names a `SKILL.md`, or a `.tar.gz` of its directory when the skill has supporting files, with the
`sha256` digest of that file.
