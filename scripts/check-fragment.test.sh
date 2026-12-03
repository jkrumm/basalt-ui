#!/usr/bin/env bash
# Test of scripts/check-fragment.sh: builds a throwaway repo per case and checks the gate's verdict.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GATE="$ROOT/scripts/check-fragment.sh"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
failures=0
PKG=packages/basalt-ui
FRAGMENTS=$PKG/.changes/unreleased

new_repo() {
  rm -rf "$tmp/r" && mkdir "$tmp/r" && cd "$tmp/r" || exit 1
  git init -q -b master
  git config user.email test@example.com && git config user.name test
  mkdir -p $PKG/src apps/marketing $FRAGMENTS
  echo base > $PKG/src/a.ts && echo base > apps/marketing/a.txt && touch $FRAGMENTS/.gitkeep
  git add -A && git commit -qm 'chore: base'
  git checkout -q -b topic
}

commit() { # <message> <file>...
  local message="$1"; shift
  for f in "$@"; do mkdir -p "$(dirname "$f")"; echo "$RANDOM" >> "$f"; done
  git add -A && git commit -qm "$message"
}

expect() { # <name> <want: pass|fail> [message-fragment]
  local out rc=0
  out="$(bash "$GATE" master 2>&1)" || rc=$?
  local got=pass; [[ $rc -ne 0 ]] && got=fail
  if [[ "$got" != "$2" ]] || { [[ -n "${3:-}" ]] && ! grep -qF -- "$3" <<<"$out"; }; then
    echo "FAIL $1: want $2, got $got (rc=$rc)"; echo "$out" | sed 's/^/    /'; failures=$((failures + 1))
  else
    echo "ok   $1"
  fi
}

new_repo; expect 'empty range passes' pass
new_repo; commit 'fix: handle x' $PKG/src/a.ts
expect 'fix under the package with no fragment fails and names changie' fail 'changie new --kind'
new_repo; commit 'fix: handle x' $PKG/src/a.ts; commit 'docs: note' $FRAGMENTS/Fixed-1.yaml
expect 'a fragment passes' pass
new_repo; commit 'feat: new thing' $PKG/src/a.ts
expect 'feat with no fragment fails' fail
new_repo; commit 'fix: handle x' $PKG/src/a.ts; commit 'docs: lead' $FRAGMENTS/lead.md
expect 'a lead alone is no fragment' fail
new_repo; commit 'perf: faster x' $PKG/src/a.ts
expect 'perf with no fragment fails' fail
new_repo; commit 'revert: undo x' $PKG/src/a.ts
expect 'revert with no fragment fails' fail
new_repo; commit 'Revert "feat: x"' $PKG/src/a.ts
expect 'a Revert subject with no fragment fails' fail
new_repo; commit 'chore: tidy' $PKG/src/a.ts
expect 'chore passes without a fragment' pass
new_repo; commit 'fix: typo on the site' apps/marketing/a.txt
expect 'fix outside the package passes' pass
new_repo; commit 'fix: release tooling' $PKG/scripts/a.ts
expect 'fix to package scripts passes' pass
new_repo; commit 'fix: test only' $PKG/src/a.test.ts
expect 'fix touching only tests passes' pass
new_repo; commit 'fix: test fixtures' $PKG/tests/a.ts
expect 'fix touching only the package tests passes' pass
new_repo; commit $'fix: never shipped\n\nChangelog: none' $PKG/src/a.ts
expect 'the Changelog: none trailer passes' pass
new_repo; commit 'fix!: break x' $PKG/src/a.ts
expect 'a breaking fix with no fragment fails' fail
new_repo; git checkout -q master && printf 'kind: Fixed\nbody: x\n' > $FRAGMENTS/Fixed-1.yaml && git add -A && git commit -qm 'chore: old fragment' && git checkout -q topic && git merge -q --ff-only master
git rm -q $FRAGMENTS/Fixed-1.yaml && printf 'kind: Fixed\nbody: x\n' > $FRAGMENTS/Fixed-2.yaml
commit 'fix: handle x' $PKG/src/a.ts
expect 'a fragment pruned and re-added as a rename still counts as added' pass

# Exercise the CI entry point in a scratch repository: invalid YAML must fail before the build.
new_repo
cp "$ROOT/.changie.yaml" .
cp "$ROOT/Makefile" Makefile
ln -s "$ROOT/node_modules" node_modules
printf 'kind: Fixed\nbody: broken: value\n' > "$FRAGMENTS/Fixed-invalid.yaml"
out="$(make check CI_SPLIT=1 2>&1)" && rc=0 || rc=$?
if [[ $rc -eq 0 ]] || ! grep -qF 'unmarshaling change file' <<<"$out"; then
  echo "FAIL CI rejects invalid fragment (rc=$rc)"; echo "$out" | sed 's/^/    /'; failures=$((failures + 1))
else
  echo 'ok   CI rejects invalid fragment'
fi

exit $((failures > 0))
