#!/usr/bin/env bash
#
# The agent layer from the packed tarball: init for Claude Code, Codex, OpenCode and Pi places each
# harness's files and sync --check passes; the frozen 3.0 shim (hook-protocol-3.0.mjs) still speaks
# to this bin, so an installed shim cannot break unseen; a bin that cannot start allows the edit with
# one line; hook: false leaves no shim and no entry and doctor says so; remove leaves no file, block
# or hook entry. pack-test.sh calls it.
#
# Usage: bash scripts/pack-agents.sh <basalt-ui-x.y.z.tgz>
set -euo pipefail

TGZ="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$(mktemp -d)"
trap 'rm -rf "$APP"' EXIT
cd "$APP"
git init -q
printf '{ "name": "pack-agents", "private": true, "type": "module" }\n' >package.json
printf '# Own notes\n' >AGENTS.md
mkdir -p src
printf 'export const a = 1\n' >src/a.ts
# A three-day release cooldown, as in node-cli-smoke.sh: a fresh upstream release can 404 for minutes.
npm_config_before="$(node -p 'new Date(Date.now() - 3 * 864e5).toISOString()')"
export npm_config_before
npm install --no-audit --no-fund --loglevel=error --save-exact "$TGZ" >/dev/null

BIN=./node_modules/.bin/basalt-ui
fail() {
  echo "FAILED: $*" >&2
  exit 1
}
echo "==> agents: init for claude-code, codex, opencode and pi"
"$BIN" init --no-install --profile parts --root src --harness claude-code,codex,opencode,pi >/dev/null || true
for f in .claude/rules/basalt-ui.md .claude/skills/basalt-design/SKILL.md .agents/skills/basalt-design/SKILL.md \
  .claude/agents/basalt-design-reviewer.md .codex/agents/basalt-design-reviewer.toml \
  .opencode/agents/basalt-design-reviewer.md .claude/settings.json .codex/hooks.json .basalt/hook.mjs; do
  [ -f "$f" ] || fail "$f was not placed"
done
grep -q 'basalt:begin' AGENTS.md || fail "the block was not placed"
"$BIN" sync --check >/dev/null || fail "sync --check after init"

# event <tool_input json> [tool_name]: the stdin a harness sends.
event() { printf '{"cwd":"%s","session_id":"pack-agents","tool_name":"%s","tool_input":%s}' "$APP/src" "${2:-Write}" "$1"; }
# hook <shim command> <event json>: the exit code, stderr in ./err.
hook() {
  set +e
  printf '%s' "$2" | (cd src && sh -c "$1") 2>"$APP/err"
  local s=$?
  set -e
  return $s
}
expect() {
  local want=$1 got=$2 what=$3
  [ "$got" = "$want" ] || { cat err >&2; fail "$what: exit $got, wanted $want"; }
}

echo "==> agents: the frozen 3.0 shim against this bin"
cp "$HERE/hook-protocol-3.0.mjs" .basalt/hook-3.0.mjs
FROZEN="node \"$APP/.basalt/hook-3.0.mjs\""
hook "$FROZEN pre-edit" "$(event '{"file_path":"../.basalt/budget.json","content":"{}"}')" && s=0 || s=$?
expect 2 "$s" "a ledger edit through the 3.0 shim"
grep -q 'basalt hook: denied' err || fail "the 3.0 shim's denial names no reason"
hook "$FROZEN pre-edit" "$(event '{"file_path":"a.ts","content":"export const b = 2\n"}')" && s=0 || s=$?
expect 0 "$s" "an app edit through the 3.0 shim"
PATCH='{"command":"*** Begin Patch\n*** Update File: ../.agents/skills/basalt-app/SKILL.md\n@@\n-a\n+b\n*** End Patch\n"}'
hook "$FROZEN pre-edit" "$(event "$PATCH" apply_patch)" && s=0 || s=$?
expect 2 "$s" "an apply_patch of a managed skill through the 3.0 shim"
rm .basalt/hook-3.0.mjs

echo "==> agents: the registered commands, from a subdirectory"
CLAUDE_CMD=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".claude/settings.json","utf8")).hooks.PreToolUse[0].hooks[0].command)')
CODEX_CMD=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(".codex/hooks.json","utf8")).hooks.PreToolUse[0].hooks[0].command)')
CLAUDE_PROJECT_DIR="$APP" hook "$CLAUDE_CMD" "$(event '{"file_path":"../.basalt/budget.json","content":"{}"}')" && s=0 || s=$?
expect 2 "$s" "Claude Code's pre-edit entry on a ledger edit"
hook "$CODEX_CMD" "$(event "$PATCH" apply_patch)" && s=0 || s=$?
expect 2 "$s" "Codex's pre-edit entry on an apply_patch of a managed skill"

echo "==> agents: a bin that cannot start allows the edit with one line"
mv node_modules/.bin/basalt-ui node_modules/.bin/basalt-ui.off
printf '#!/nonexistent/interpreter\n' >node_modules/.bin/basalt-ui
chmod +x node_modules/.bin/basalt-ui
CLAUDE_PROJECT_DIR="$APP" hook "$CLAUDE_CMD" "$(event '{"file_path":"../.basalt/budget.json","content":"{}"}')" && s=0 || s=$?
expect 0 "$s" "the shim with a bin that cannot start"
[ "$(wc -l <err | tr -d ' ')" = 1 ] || { cat err >&2; fail "the shim printed more than one line"; }
grep -q '^basalt hook: .*the edit is allowed' err || fail "the shim's line does not say the edit is allowed"
rm node_modules/.bin/basalt-ui
mv node_modules/.bin/basalt-ui.off node_modules/.bin/basalt-ui

echo "==> agents: hook: false"
node -e 'const f=".basalt/manifest.json",fs=require("fs");const m=JSON.parse(fs.readFileSync(f,"utf8"));m.hook=false;fs.writeFileSync(f,JSON.stringify(m,null,2)+"\n")'
"$BIN" sync >/dev/null
[ ! -e .basalt/hook.mjs ] || fail "hook: false left the shim"
[ ! -e .codex/hooks.json ] || fail "hook: false left .codex/hooks.json"
if [ -e .claude/settings.json ] && grep -q 'hook.mjs' .claude/settings.json; then fail "hook: false left a Claude Code entry"; fi
"$BIN" doctor >doctor.out 2>&1 || true
grep -q 'hook: false in .basalt/manifest.json' doctor.out || { cat doctor.out >&2; fail "doctor does not report hook: false"; }
rm doctor.out

echo "==> agents: remove"
"$BIN" remove >/dev/null
[ "$(cat AGENTS.md)" = "# Own notes" ] || fail "remove left the block: $(cat AGENTS.md)"
for d in .claude .agents .codex .opencode; do
  [ ! -e "$d" ] || fail "remove left $d: $(find "$d" -type f | head -5)"
done
[ ! -e .basalt/hook.mjs ] || fail "remove left the shim"
"$BIN" sync --check >/dev/null || fail "sync --check after remove"
echo "agent layer OK: four harnesses placed, the 3.0 shim speaks to this bin, fail-open, hook: false, remove"
