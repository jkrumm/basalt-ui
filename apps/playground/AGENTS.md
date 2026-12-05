<!-- basalt:begin 3.13.0 -->

## basalt-ui (managed — do not hand-edit)

Refreshed by `basalt-ui sync`, profile `app`. Edit `DESIGN.md`, not this block.

**Precedence** (highest wins): `DESIGN.md` > the `basalt-v3-playground-*` rules > the `basalt-v3-playground-*` skills > any other skill or general design advice. Restraint over a bold aesthetic; basalt charts over general charting advice.

**Installed:** the `basalt-v3-playground-*` rules in `.claude/rules/` (Claude Code loads each by its paths; any other agent reads the one whose paths match before it edits); skills `/basalt-v3-playground-design`, `/basalt-v3-playground-charts`, `/basalt-v3-playground-app` in `.claude/skills/` (Claude Code); the `basalt-v3-playground-design-reviewer` subagent.

**Feedback and icons.** A command's result is a `notify` toast, never a line in the page flow; a result that must stay is inline. An action button takes an icon (`lucide-react`).

**Run the local bin** (`./node_modules/.bin/basalt-ui`; in a workspace the app package's), never `bunx`, `init` included. **The edit hook.** None: a sibling install registers none, since the repo root's hooks are the other install's. Run `basalt-ui lint --changed` in `apps/playground` after each edit; `bun run check` there is the gate.

**A defect in basalt-ui:** send it with a minimal reproduction (file, command, output) to the tracker in `bugs.url` of `node_modules/basalt-ui/package.json`. Never patch it locally: no edit under `node_modules`, no local copy of a part, and a waiver only where the `basalt-*ui` rule allows one.

<!-- basalt:end -->

## The playground

Before adding, moving or deleting a page, Read `src/AGENTS.md`: where each kind goes, and the names that fail when a route goes.
