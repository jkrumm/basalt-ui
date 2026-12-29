#!/usr/bin/env bash
# One release is prepared at a time (docs/release.md step 4): the lead file is one path, so a second writer loses
# its run to a rebase conflict. The claim is a file in the git common dir, which every worktree of this clone shares.
#
# usage: scripts/release-claim.sh            claim the next release for this worktree, or say who holds it
#        scripts/release-claim.sh --staged   the pre-commit hook: claims only when the commit adds or changes the lead
set -euo pipefail

LEAD=packages/basalt-ui/.changes/unreleased/lead.md
TTL_SECONDS=14400 # 4 h: a release is prepared and published well inside it

if [[ "${1:-}" == --staged ]] && git diff --cached --quiet --diff-filter=AM -- "$LEAD"; then
  exit 0
fi

common="$(git rev-parse --path-format=absolute --git-common-dir)"
claim="$common/release-claim"
here="$(git rev-parse --show-toplevel)"
branch="$(git branch --show-current)"

git fetch -q --tags origin 2>/dev/null || echo "release-claim: fetch failed; judging by the refs this clone has" >&2
tag="$(git tag -l 'v*' --sort=-v:refname | head -n 1)"

# The claim is read and written under a lock, so two leads at once cannot both take it.
lock="$claim.lock"
if ! mkdir "$lock" 2>/dev/null; then
  sleep 2
  mkdir "$lock" 2>/dev/null || {
    echo "release-claim: $lock is held; run again, or remove it if no claim is running" >&2
    exit 1
  }
fi
trap 'rmdir "$lock"' EXIT

now="$(date +%s)"
mine=""
if [[ -f "$claim" ]]; then
  { read -r held_tree; read -r held_branch; read -r held_at; read -r held_tag; } <"$claim" || true
  # Over once a newer version is tagged, the holder's worktree is gone, or the claim is old.
  [[ "$held_tree" != "$here" ]] || mine=1
  if [[ -z "$mine" && -d "$held_tree" && "$held_tag" == "$tag" ]] && ((now - held_at < TTL_SECONDS)); then
    {
      echo "release-claim: a release is already under way: ${held_branch:-a detached checkout} claimed it $(((now - held_at) / 60)) min ago."
      echo "  worktree: $held_tree"
      echo "Do not write the lead. Leave the release to that lead; if it gave up, remove $claim"
    } >&2
    exit 1
  fi
fi

# A lead that is merged and not released is a release under way, also with no live claim. Only the claim's own
# worktree goes on; another one takes over by saying so.
if [[ -z "$mine" && "${TAKE_OVER:-}" != 1 ]] && git cat-file -e "origin/master:$LEAD" 2>/dev/null; then
  {
    echo "release-claim: a release is already under way: origin/master holds its lead."
    git log -1 --format='  %h %s (%cr)' origin/master -- "$LEAD"
    echo "Do not write a second one. Leave the release to the lead preparing it."
    echo "If that lead gave up, take it over: TAKE_OVER=1 make release-claim"
  } >&2
  exit 1
fi

printf '%s\n%s\n%s\n%s\n' "$here" "$branch" "$now" "$tag" >"$claim"
echo "release-claim: the next release after ${tag:-the first} is claimed for ${branch:-this checkout}"
