#!/usr/bin/env bash
# Test of scripts/release-claim.sh: a throwaway clone with two worktrees per case.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CLAIM="$ROOT/scripts/release-claim.sh"
tmp="$(cd "$(mktemp -d)" && pwd -P)"
trap 'rm -rf "$tmp"' EXIT
failures=0
LEAD=packages/basalt-ui/.changes/unreleased/lead.md
# a hook's git environment would point every command below at the real repository
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR

new_repo() {
  rm -rf "$tmp/origin" "$tmp/a" "$tmp/b"
  git init -q -b master "$tmp/origin"
  git -C "$tmp/origin" config user.email test@example.com
  git -C "$tmp/origin" config user.name test
  git -C "$tmp/origin" commit -q --allow-empty -m 'chore: base'
  git -C "$tmp/origin" tag v1.0.0
  git clone -q "$tmp/origin" "$tmp/a"
  git -C "$tmp/a" worktree add -q -b second "$tmp/b"
}

expect() { # <name> <want: pass|fail> <worktree> [message-fragment] [args]
  local out rc=0
  out="$(cd "$3" && bash "$CLAIM" ${5:-} 2>&1)" || rc=$?
  local got=pass; [[ $rc -ne 0 ]] && got=fail
  if [[ "$got" != "$2" ]] || { [[ -n "${4:-}" ]] && ! grep -qF -- "$4" <<<"$out"; }; then
    echo "FAIL $1: want $2, got $got (rc=$rc)"; echo "$out" | sed 's/^/    /'; failures=$((failures + 1))
  else
    echo "ok   $1"
  fi
}

new_repo; expect 'the first lead claims' pass "$tmp/a" 'is claimed for master'
expect 'a second lead is told' fail "$tmp/b" 'master claimed it'
expect 'the holder may claim again' pass "$tmp/a"

git -C "$tmp/origin" commit -q --allow-empty -m 'chore: release' && git -C "$tmp/origin" tag v1.1.0
expect 'a newer version ends the claim' pass "$tmp/b" 'after v1.1.0'

new_repo; expect 'claim' pass "$tmp/b"
rm -rf "$tmp/b"
expect 'a removed worktree ends the claim' pass "$tmp/a"

new_repo; expect 'claim' pass "$tmp/a"
printf '%s\nmaster\n1\nv1.0.0\n' "$tmp/a" >"$tmp/a/.git/release-claim"
expect 'an old claim ends' pass "$tmp/b"

new_repo
mkdir -p "$tmp/origin/$(dirname $LEAD)" && echo lead >"$tmp/origin/$LEAD"
git -C "$tmp/origin" add -A && git -C "$tmp/origin" commit -qm 'docs: lead'
expect 'a merged lead not released refuses a branch without it' fail "$tmp/b" 'origin/master holds its lead'
git -C "$tmp/b" fetch -q && git -C "$tmp/b" merge -q origin/master
expect 'and a branch that already holds it' fail "$tmp/b" 'origin/master holds its lead'
TAKE_OVER=1 expect 'a lead can be taken over' pass "$tmp/b"
expect 'the new holder goes on' pass "$tmp/b"

new_repo; expect 'claim' pass "$tmp/a"
mkdir -p "$tmp/origin/$(dirname $LEAD)" && echo lead >"$tmp/origin/$LEAD"
git -C "$tmp/origin" add -A && git -C "$tmp/origin" commit -qm 'docs: lead'
expect 'the holder keeps its merged lead' pass "$tmp/a"
TAKE_OVER=1 expect 'a live claim is not taken over' fail "$tmp/b" 'master claimed it'

new_repo; expect 'claim' pass "$tmp/a"
expect 'a commit without the lead passes the hook' pass "$tmp/b" '' --staged
mkdir -p "$tmp/b/$(dirname $LEAD)" && echo lead >"$tmp/b/$LEAD" && git -C "$tmp/b" add -A
expect 'a commit with the lead is refused while claimed' fail "$tmp/b" 'already under way' --staged

if ((failures > 0)); then echo "$failures failed"; exit 1; fi
