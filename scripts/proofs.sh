#!/usr/bin/env bash
#
# The proof pictures on basalt-ui.com show built pages; one whose page changed since it was taken is stale
# (apps/marketing/scripts/proof.ts --check). This retakes the stale ones and lands them on master by a pull request,
# waiting for its CI as any merge does. A release does not do it (scripts/release.sh files a signal naming this).
# It stays a local command: a picture of another repo's page is built from its sibling checkout, which CI has none of.
#
# Usage:  scripts/proofs.sh   (`make proofs`, from the main checkout, under the merge lock: docs/release.md)

# ── Library half: what scripts/release.sh shares ───────────────────
BRANCH="master"
# What a retake writes, and all it commits.
PICTURES=(apps/marketing/src/data/proof.json apps/marketing/src/assets/proof)
pushed='' # the pictures' branch, once it is on origin and until it is merged
retake='' # the pictures' local branch, while it exists

die() {
  echo "✖ $*" >&2
  exit 1
}

# sync_master <mode> <args…>
# Leaves a clean checkout at origin's `master`, with its dependencies installed. It may start on `master` or detached:
# another worktree can hold the branch, so no step here needs it. Mode `dry` moves nothing. A move may have changed the
# calling script, so it then runs the new one with the same arguments.
sync_master() {
  local mode="$1" current
  shift
  command -v gh >/dev/null || die "gh CLI not found"
  gh auth status >/dev/null 2>&1 || die "gh is not authenticated"

  current=$(git rev-parse --abbrev-ref HEAD)
  [ "$current" = "$BRANCH" ] || [ "$current" = HEAD ] ||
    die "on '$current' — run this from '$BRANCH' or a detached HEAD"
  # Tracked changes only. What gets released is `origin/$BRANCH` checked out fresh in CI, so an
  # untracked local file cannot reach it — failing on one (a stray `.env.local`, an editor scratch
  # file, a `.claude/` dir) would block a release for a reason that has nothing to do with the release.
  # A MODIFIED tracked file is different: it means the thing under test is not the thing shipping.
  [ -z "$(git status --porcelain --untracked-files=no)" ] ||
    die "tracked files are modified — commit or stash first"

  git fetch origin --quiet
  if [ "$(git rev-parse HEAD)" != "$(git rev-parse "origin/$BRANCH")" ]; then
    [ "$mode" = full ] || die "the checkout differs from origin/$BRANCH — push or pull first"
    git merge-base --is-ancestor HEAD "origin/$BRANCH" ||
      die "the checkout holds commits origin/$BRANCH lacks — land or drop them first"
    if [ "$current" = "$BRANCH" ]; then
      git merge --ff-only --quiet "origin/$BRANCH"
    else
      git switch --quiet --detach "origin/$BRANCH"
    fi
    exec "$0" "$@"
  fi
  # A checkout that just moved holds an old node_modules, and a build fails on it.
  bun install --frozen-lockfile >&2 || die "bun install --frozen-lockfile failed (above)."
}

# Prints one "warning: <id>: <why>" line per stale picture, nothing when all are fresh. Returns 1 with the reason on
# stderr when the committed proof no longer matches the package, which no retake repairs.
stale_pictures() {
  local out
  if ! out=$(bun apps/marketing/scripts/proof.ts --check); then
    printf '%s\n' "$out" >&2
    return 1
  fi
  grep '^warning: ' <<<"$out" || true
}

slotted() {
  if command -v factory >/dev/null 2>&1; then
    factory slot run --name "basalt-ui proof" -- "$@"
  else
    "$@"
  fi
}

# A failed retake or landing leaves the checkout as the next run needs it: detached at origin's master, with no
# half-written picture and no local branch.
# Its pull request is closed too, or every new run would leave another one open.
restore_checkout() {
  git restore --staged --worktree -- "${PICTURES[@]}"
  git clean -fdq -- apps/marketing/src/assets/proof
  git switch --quiet --detach "origin/$BRANCH"
  [ -z "$retake" ] || git branch --quiet -D "$retake"
  [ -z "$pushed" ] || gh pr close "$pushed" --delete-branch >&2 || echo "close by hand: $pushed" >&2
}

# Retakes the stale pictures and lands them on master by a pull request.
land_pictures() {
  local branch left
  branch="chore/proofs-$(date +%Y%m%d-%H%M%S)"
  echo "▸ retaking the stale proof pictures…" >&2
  trap restore_checkout EXIT
  git switch --quiet -c "$branch"
  retake=$branch
  make browser-shell >&2
  slotted bun apps/marketing/scripts/proof.ts --stale >&2 || die "the retake failed (above)."
  git add -A -- "${PICTURES[@]}"
  left=$(stale_pictures) || die "the retaken proof does not match the package (above)."
  [ -z "$left" ] || die "still stale after the retake:"$'\n'"$left"
  git commit --quiet -m "chore: retake the stale proof pictures"
  git push --quiet -u origin "$branch"
  pushed=$branch
  gh pr create --base "$BRANCH" --head "$branch" --title "chore: retake the stale proof pictures" \
    --body "Retaken by \`make proofs\`: the pages they show changed since they were taken." >&2
  bun scripts/merge-guard.ts --wait >&2 || die "the pictures' pull request is not mergeable (above): $branch"
  gh pr merge "$branch" --rebase >&2 || die "cannot merge the pictures' pull request: $branch"
  pushed=''
  git fetch --quiet origin
  git switch --quiet --detach "origin/$BRANCH"
  git branch --quiet -D "$branch"
  retake=''
  trap - EXIT
}

# Sourced (not run): stop here, before `set -euo pipefail`.
if [ "${BASH_SOURCE[0]}" != "$0" ]; then
  return 0
fi

set -euo pipefail

[ $# -eq 0 ] || {
  echo "usage: $0" >&2
  exit 2
}

sync_master full "$@"
stale=$(stale_pictures) || die "the committed proof no longer matches the package (above) — fix master first."
if [ -z "$stale" ]; then
  echo "All proof pictures are fresh: nothing to retake."
  exit 0
fi
land_pictures
echo "✔ the stale proof pictures are retaken and on $BRANCH"
