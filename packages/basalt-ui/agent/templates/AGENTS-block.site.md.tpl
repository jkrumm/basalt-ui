<!-- basalt:begin {{BASALT_VERSION}} -->

## basalt-ui (managed — do not hand-edit)

Placed by `basalt-ui init`, refreshed by `basalt-ui sync` (`--check` gates drift in CI); edit `DESIGN.md`, not this block.

**Stack** (profile `site`): a content site on Astro. `basalt-ui/static` parts render to HTML with no client JavaScript, wired by `basaltAstro()` from `basalt-ui/astro`; a part that needs JavaScript runs in an island the site writes. Color is a `--basalt-*` token, never a literal.

**Precedence** (highest wins): consumer `DESIGN.md` > the `basalt-*` rules below > the `basalt-site` skill > any other skill or general design advice. Each rule bullet ends in the lint id, type or build check that holds it, or sits under `not guarded:`; the skill is procedure, not law.

{{RULES}}

**Before guessing an import**, read `node_modules/basalt-ui/docs/astro.md`, then `node_modules/basalt-ui/docs/<name>.md` (`basalt-ui doctor` prints where it is installed).

**Skill** (in {{SKILLS_AT}}; invoke it by name, or open its `SKILL.md`):

- `/basalt-site`: set up the site, pick a page type (landing, guide or article, docs), add an island, verify a static page ships no script.
- `basalt-site-reviewer` (subagent, {{REVIEWER_AT}}): scores a `basalt-ui shot` out dir of the built site (`basalt-ui shot <routes> --dist dist --out <fresh dir>`) by the content rubric, per article, section and block; run it after every round, never on your own pages. Without it, say "reviewer not run".

**Run the local bin** (`./node_modules/.bin/basalt-ui` or a package script), never `bunx`, `init` included: install `basalt-ui` first, then run `init` once from the local bin. In a workspace: the app package's `node_modules/.bin/basalt-ui`. Run `bun run check` before reporting.

**The edit hook.** {{HOOK}}

**Where no part fits**, take the next step and keep every lint rule: a `basalt-ui/static` part (`basalt-ui parts --json`, `basalt-ui docs <Name>`), an island of a shipped app part, your own markup on the `--basalt-*` tokens, then a report that names what you built in its place. **A defect in basalt-ui** (a documented export missing, a rule that refuses a legitimate shape): tell the person, with an issue drafted for the package's tracker (`bugs.url` in `node_modules/basalt-ui/package.json`) that holds the minimal reproduction (the smallest file, the command and what it printed); they decide whether to file it. Never patch it locally: no edit under `node_modules`, no local copy of a part, no waiver standing in for the fix.

**Overrides.** Restraint over any push for a bold aesthetic: neutral by default, the single accent spent only when earned.

<!-- basalt:end -->
