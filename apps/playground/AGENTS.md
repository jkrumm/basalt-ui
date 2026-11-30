<!-- basalt:begin 2.29.0 -->

## basalt-ui (managed — do not hand-edit)

Placed by `basalt-ui init`, refreshed by `basalt-ui sync` (`--check` gates drift in CI); edit `DESIGN.md`, not this block.

**Stack** (profile `app`): `tokens` is CSS only; `site` is `basalt-ui/static` parts rendered to static HTML with no client JavaScript, wired by `basalt-ui/astro`, with the lint preset and these rules; `bridge` adds Tailwind 4, `cn`, the lint preset and these rules; `parts` adds `basalt-ui/ui/*` and the page, card, control, table, chart and content composites; `app` adds `basalt-ui/shell` and the router. Color is a `BASALT.*` token or a series color, never a literal.

**Precedence** (highest wins): consumer `DESIGN.md` > the `basalt-v3-playground-*` rules below > the `basalt-v3-playground-*` skills > any other skill or general design advice. Each rule bullet ends in the lint id or type that holds it, or sits under `not guarded:`; skills are procedure, not law.

**Rules** (one file each; Claude Code loads each by its paths; any other agent reads the rule whose paths match a file before it edits that file):

- `basalt-v3-playground-charts` (`apps/playground/src/**`): `.claude/rules/basalt-v3-playground-charts.md`
- `basalt-v3-playground-page` (`apps/playground/src/**`): `.claude/rules/basalt-v3-playground-page.md`
- `basalt-v3-playground-state` (`apps/playground/src/**`): `.claude/rules/basalt-v3-playground-state.md`
- `basalt-v3-playground-tokens` (`apps/playground/src/**`): `.claude/rules/basalt-v3-playground-tokens.md`
- `basalt-v3-playground-ui` (`apps/playground/src/**`): `.claude/rules/basalt-v3-playground-ui.md`

**Before guessing an import**, read `node_modules/basalt-ui/docs/<name>.md` (`basalt-ui doctor` prints where it is installed). Primitives are `node_modules/basalt-ui/src/ui/<name>.tsx`, or `src/components/ui` once ejected. A missing export is a recipe in `docs/recipes/`.

**Which form answers the question** (the shipped surface; compose it, never rebuild it):

| Question                    | Form                                  |
| --------------------------- | ------------------------------------- |
| One number and how it moves | `StatCard`, `StatGroup`               |
| A value over time           | `Lines`, `Sparkline` in a `ChartCard` |
| Compare or rank categories  | `Bars`, `BarList`                     |
| Many records with columns   | `DataTable`                           |
| One record's detail         | `PageAside`, `SplitPage`              |
| Narrow the data             | `FilterSet`, `ViewTabs`               |
| Stages of work              | `Board` of `KanbanCard`s              |
| Prose, markdown, code       | `Markdown`, `CodeBlock`               |
| A record opened from a list | `Peek`, `Dock`, `PageAside`           |
| A record created in steps   | `WizardDialog`                        |
| Dated events over a period  | `Schedule`, `Calendar`                |
| Mail beside a reader        | `MailList`, `MailThread`              |
| A workflow of stages        | `FlowCanvas`                          |

Every other part is one line in `.claude/skills/basalt-v3-playground-design/references/parts.md`, grouped by the question it answers.

**Skills and subagent** (skills in `.claude/skills/` (Claude Code); invoke one by name, or open its `SKILL.md`):

- `/basalt-v3-playground-design`: build or restyle a screen: question first, then the form, then the marks, then a look at 1800 and 390 wide. Reads `DESIGN.md`; its Direction is never yours to write.
- `/basalt-v3-playground-charts`: any chart, sparkline, heat grid or data mark, and a list that follows a chart's focus; load it together with `/basalt-v3-playground-design`.
- `/basalt-v3-playground-app`: set up, upgrade or migrate the app (`init`, `doctor`, `sync`), wire the shell, the router or a live query.
- `basalt-design-reviewer` (subagent, `.claude/agents/basalt-design-reviewer.md`): scores a `basalt-ui shot` out dir per component; run it after every round, never on your own work. Without it, say "reviewer not run".

**Run the local bin** (`./node_modules/.bin/basalt-ui` or a package script), never `bunx`, `init` included: install `basalt-ui` first, then run `init` once from the local bin. In a workspace: the app package's `node_modules/.bin/basalt-ui`. Run the repo gate before reporting done.

**The edit hook.** `.basalt/hook.mjs` lints each edit in Claude Code as it is written and refuses an edit of a managed file. The repo gate runs lint either way.

**Never `shadcn add` a primitive basalt ships.** Eject it (`basalt-ui eject <name> --reason`) to change it.

**A gap in basalt-ui** (a missing export, a part that cannot express the screen, a rule that refuses a legitimate shape): stop and tell the person, with an issue drafted for the package's tracker (`bugs.url` in `node_modules/basalt-ui/package.json`) that holds the minimal reproduction (the smallest file, the command and what it printed); they decide whether to file it. Never patch it locally: no edit under `node_modules`, no local copy of a part, no waiver standing in for the fix.

**Overrides.** Restraint over any push for a bold aesthetic: neutral by default, the single accent spent only when earned. Basalt charts over general charting advice: compose `CartesianChart` or a shipped kind.

<!-- basalt:end -->

## The playground

Before adding, moving or deleting a page, Read `src/AGENTS.md`: where each kind goes, and the names that fail when a route goes.
