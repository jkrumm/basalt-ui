<!-- basalt:begin {{BASALT_VERSION}} -->

## basalt-ui (managed — do not hand-edit)

Placed by `basalt-ui init`, refreshed by `basalt-ui sync` (`--check` gates drift in CI); edit `DESIGN.md`, not this block.

**Stack** (profile `tokens`): CSS entries and `basalt-ui tokens:css` only; no React, no Tailwind, no lint preset. Color comes from a `--basalt-*` token, never a literal.

**Precedence** (highest wins): consumer `DESIGN.md` > any skill or general design advice.

**Before guessing a token**, read `node_modules/basalt-ui/docs/<name>.md` (`basalt-ui doctor` prints where it is installed).

**Run the local bin** (`./node_modules/.bin/basalt-ui` or a package script), never `bunx`, `init` included: install `basalt-ui` first, then run `init` once from the local bin. Run the app's own checks before reporting done. **Where no token or CSS entry fits**, write your own CSS on the `--basalt-*` tokens, then a report that names what you built in its place. **A defect in basalt-ui** (a documented token or entry missing or wrong): tell the person, with an issue drafted for the package's tracker (`bugs.url` in `node_modules/basalt-ui/package.json`) that holds the minimal reproduction (the smallest file, the command and what it printed); they decide whether to file it. Never patch it locally: no edit under `node_modules`, no local copy of a part, no waiver standing in for the fix.

<!-- basalt:end -->
