<!-- covers: 17b092589d03c95e0b0ed0abf5eaed5437b3e295 -->

# Rebuilt from scratch for rich, data-dense apps

basalt-ui 3 is a new framework under the old name. Install it and your app starts with a shell, tables, charts and forms that already look finished, in light and dark — and your coding agent is held to the same bar.

### What you build with it

- **Consoles and dashboards:** one nav declaration drives the rail, the phone bar and the command palette, and every page ships its loading, empty and error state.
- **Tables:** sorting, filtering, saved views and bulk actions, typed from your data.
- **Charts:** lines, bars, heatmaps and sparklines that share one hover with their table.
- **Records, trees and flows:** a record docks beside its table, and right-click opens the same menu everywhere.
- **Forms and chat:** a wizard that keeps its draft, and parts for streamed model output.
- **Sites:** the same look on Astro, where a static page ships 0.5 kB of script.
- **Five languages:** English, German, Spanish, French and Simplified Chinese, built in.

### Built for coding agents

- `init` installs rules, skills, a design reviewer and an editor hook for Claude Code, Codex, OpenCode and Pi.
- Lint flags a hand-picked color, an off-scale spacing value or a raw table while the agent writes it.
- `add` drops in a whole page, and `shot` screenshots every route for the reviewer to score.

### Start

```bash
bun add basalt-ui
./node_modules/.bin/basalt-ui init --profile app
```

- Pick a profile, from tokens-only CSS to the whole app frame: `tokens`, `site`, `bridge`, `parts` or `app`.
- Floors: React 19.3, Tailwind 4.3, Vite 8, TypeScript 5.9 and Node 22.18.

### Coming from 2.x

- 2.x stays on npm, and a pin keeps working.
- `basalt-ui migrate --from <your version> --profile <profile>` lists the work, [MIGRATING.md](../MIGRATING.md) has every renamed or removed name, and the `basalt-app` skill walks your agent through it.

### Still moving

- 3.x keeps changing with the apps built on it: a rename or removal ships with a migration row, and `migrate --from` lists it.
