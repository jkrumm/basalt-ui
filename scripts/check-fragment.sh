#!/usr/bin/env bash
# Release-notes gate (docs/release.md): a branch with a feat, fix, perf or revert commit (the types that release) that changes what an app can notice
# in packages/basalt-ui must add a changie fragment under packages/basalt-ui/.changes/unreleased/. A commit
# that needs no release note says so with the trailer "Changelog: none" (a fix for a bug that never shipped).
#
# usage: scripts/check-fragment.sh [base-ref]   (default origin/master; run inside the repo to check)
set -euo pipefail

BASE_REF="${1:-origin/master}"
PACKAGE=packages/basalt-ui
FRAGMENTS="$PACKAGE/.changes/unreleased"

# What an app or its agent can notice: the shipped source, configs, blocks, agent layer, CLI, docs, migrations
# and the manifest. Not tests, fixtures, scripts, MAINTAINING.md or the release files themselves.
PRODUCT_PATHS=(
  "$PACKAGE/src" "$PACKAGE/configs" "$PACKAGE/blocks" "$PACKAGE/agent" "$PACKAGE/bin"
  "$PACKAGE/docs" "$PACKAGE/migrations" "$PACKAGE/package.json" "$PACKAGE/README.md" "$PACKAGE/AGENTS.md"
  ':(exclude)**/*.test.ts' ':(exclude)**/*.test.tsx' ':(exclude)**/*.cases.ts' ':(exclude)**/*.oxlint.mjs'
)

if ! git rev-parse --verify --quiet "$BASE_REF^{commit}" >/dev/null; then
  echo "check-fragment: $BASE_REF not found; gate skipped" >&2
  exit 0
fi
base="$(git merge-base "$BASE_REF" HEAD)"

offenders=()
while IFS= read -r commit; do
  [[ -n "$commit" ]] || continue
  subject="$(git log -1 --format=%s "$commit")"
  [[ "$subject" =~ ^(feat|fix|perf|revert)(\([^\)]*\))?!?: || "$subject" =~ ^Revert\ \" ]] || continue
  git log -1 --format=%B "$commit" | grep -qix 'Changelog: none' && continue
  [[ -n "$(git diff-tree --no-commit-id --name-only -r "$commit" -- "${PRODUCT_PATHS[@]}")" ]] || continue
  offenders+=("$(git log -1 --format='%h %s' "$commit")")
done < <(git log --no-merges --format=%H "$base..HEAD")

if [[ ${#offenders[@]} -eq 0 ]]; then
  exit 0
fi

# lead.md is a major's lead, not a change.
added="$(git diff --name-only --no-renames --diff-filter=A "$base" HEAD -- "$FRAGMENTS/*.yaml")"
if [[ -n "$added" ]]; then
  exit 0
fi

{
  echo "check-fragment: feat/fix commits change what an app can notice in $PACKAGE, and the branch adds no release-note fragment:"
  printf '  %s\n' "${offenders[@]}"
  echo "Write one sentence for the user of the package, in the same commit:"
  echo "  bunx changie new --kind <Breaking|Added|Changed|Fixed|Removed|Security> --body \"<sentence>\" --interactive=false"
  echo "A change with no user-visible effect carries the trailer 'Changelog: none' in its commit message."
} >&2
exit 1
