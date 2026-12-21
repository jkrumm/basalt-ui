<!-- basalt:begin 3.39.0 -->

## basalt-ui (managed — do not hand-edit)

Refreshed by `basalt-ui sync`, profile `app`. Edit `DESIGN.md`, not this block.

**Precedence** (highest wins): `DESIGN.md` > the `basalt-v3-playground-*` rules > the `basalt-v3-playground-*` skills > any other advice. Restraint over a bold aesthetic on app screens; on a path under `marketing` in `.basalt/manifest.json` the order is DESIGN.md, then the owner's verdicts, then the `basalt-v3-playground-*` rules.

**Installed:** the `basalt-v3-playground-*` rules in `.claude/rules/` (Claude Code loads each by its paths; any other agent reads the one whose paths match before it edits); skills `/basalt-v3-playground-design`, `/basalt-v3-playground-charts`, `/basalt-v3-playground-app` in `.claude/skills/` (Claude Code); the `basalt-v3-playground-design-reviewer` subagent.

A command's result is a `notify` toast, never a line in the page flow; one that must stay is inline. Action buttons take an icon (`lucide-react`).

**Run the local bin** (`./node_modules/.bin/basalt-ui`; in a workspace the app package's), never `bunx`, `init` included. None: a sibling install registers none, since the repo root's hooks are the other install's. Run `basalt-ui lint --changed` in `apps/playground` after each edit; `bun run check` there is the gate.

**A defect in basalt-ui:** send it with a minimal reproduction (file, command, output) to the tracker in `bugs.url` of `node_modules/basalt-ui/package.json`. Never patch it locally: no edit under `node_modules`, no local copy of a part, and a waiver only where the `basalt-*ui` rule allows one.

<!-- basalt:end -->

## The playground

It is public at basalt-ui.com/demo: `apps/marketing/Dockerfile` builds it with `PLAYGROUND_BASE=/demo/`, so a URL the app writes itself starts at `import.meta.env.BASE_URL`. The site deploys on `apps/marketing/**` alone, so a playground change reaches the demo only with the next deploy: a playground-only push needs `gh workflow run deploy.yml` (AGENTS.md § Deploy). No pull request job builds the image: after a Dockerfile or build change, run `make marketing-image`.

Before adding, moving or deleting a page, Read `src/AGENTS.md`: where each kind goes, and the names that fail when a route goes.
