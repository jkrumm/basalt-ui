#!/usr/bin/env bash
#
# The proof pictures on basalt-ui.com show built pages; one whose page changed since it was taken is stale
# (apps/marketing/scripts/proof.ts --check). This retakes the stale ones and lands them on master by a pull request,
# waiting for its CI outside the merge line. A release does not do it (scripts/release.sh files a signal naming this).
# It stays a local command: a picture of another repo's page is built from its sibling checkout, which CI has none of.
#
# Usage:  scripts/proofs.sh   (`make proofs`, from the main checkout: docs/release.md)
#
# The retake, its commit, its push and the wait for CI happen without the merge lock, in a worktree the script creates
# and removes itself: another session that moves the checkout it was started from changes nothing, and it moves that
# checkout itself never. The lock holds only the last look and the merge (`merge_in_window`).

# ── Library half: what scripts/release.sh shares ───────────────────
BRANCH="master"
# What a retake writes, and all it commits.
PICTURES=(apps/marketing/src/data/proof.json apps/marketing/src/assets/proof)
pushed='' # the pictures' branch, once it is on origin and until it is merged
retake='' # the pictures' local branch, while it exists
ROUNDS=3  # how often `make proofs` waits for CI before it gives up
AGAIN=3   # the exit of `merge_in_window` that asks for another round

die() {
  echo "✖ $*" >&2
  exit 1
}

gh_ready() {
  command -v gh >/dev/null || die "gh CLI not found"
  gh auth status >/dev/null 2>&1 || die "gh is not authenticated"
}

# checkout_state
# Refuses a checkout a run may not start from. Changes nothing but the remote refs.
checkout_state() {
  local current
  gh_ready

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
  git merge-base --is-ancestor HEAD "origin/$BRANCH" ||
    die "the checkout holds commits origin/$BRANCH lacks — land or drop them first"
}

# under_merge_lock
# True when a `factory merge-lock` of this project is an ancestor: the lock is not re-entrant, so a run a caller
# already wrapped must not ask for it again.
under_merge_lock() {
  # set by whoever asks for the lock: however the process table shows the holder, the run inside it asks for no second lock
  [ -z "${BASALT_IN_MERGE_WINDOW:-}" ] || return 0
  local pid=$PPID row command
  local holder='^(bash )?([^ ]*/)?factory merge-lock --project[ =]basalt-ui( |$)'
  while [ "$pid" -gt 1 ]; do
    row=$(ps -ww -o ppid=,command= -p "$pid") || return 1
    read -r pid command <<<"$row"
    [[ ! "$command" =~ $holder ]] || return 0
  done
  return 1
}

# before_merge_line
# True for a run that still has to ask for the merge lock. A machine without `factory` has no line to stand in.
before_merge_line() {
  command -v factory >/dev/null 2>&1 && ! under_merge_lock
}

# in_tree <script> <arg>
# Runs `<script> <arg>` of origin's master in a throwaway checkout of it, so the checkout the run holder may be
# working in never moves, and nothing another session does to that checkout reaches the run.
in_tree() (
  dir=$(mktemp -d) || die "cannot make a temporary directory"
  trap 'git worktree remove --force "$dir/tree" >/dev/null 2>&1; rm -rf "$dir"' EXIT
  git worktree add --quiet --detach "$dir/tree" "origin/$BRANCH" >&2 || die "cannot check out origin/$BRANCH"
  cd "$dir/tree" || exit 1
  bun install --frozen-lockfile --ignore-scripts >&2 || die "bun install --frozen-lockfile failed (above)."
  BASALT_IN_TREE=1 "$1" "$2"
)

# preflight <script>
# The stdout is the script's verdict.
preflight() {
  echo "▸ preflight on origin/$BRANCH, before the merge line…" >&2
  in_tree "$1" preflight
}

# sync_master <mode> <args…>
# Leaves a clean checkout at origin's `master`, with its dependencies installed. It may start on `master` or detached:
# another worktree can hold the branch, so no step here needs it. Mode `dry` moves nothing. A move may have changed the
# calling script, so it then runs the new one with the same arguments.
sync_master() {
  local mode="$1" current
  shift
  checkout_state
  current=$(git rev-parse --abbrev-ref HEAD)
  if [ "$(git rev-parse HEAD)" != "$(git rev-parse "origin/$BRANCH")" ]; then
    [ "$mode" = full ] || die "the checkout differs from origin/$BRANCH — push or pull first"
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

# A failed retake or landing leaves no local branch behind; the worktree itself goes with `in_tree`.
# Its pull request is closed too, or every new run would leave another one open.
drop_retake() {
  git switch --quiet --force --detach "origin/$BRANCH"
  [ -z "$retake" ] || git branch --quiet -D "$retake"
  [ -z "$pushed" ] || gh pr close "$pushed" --delete-branch >&2 || echo "close by hand: $pushed" >&2
}

# create_pr <gh pr create args…>
# GitHub may not see the commit of a just-pushed branch for some seconds ("No commits between …"): tried again for a
# minute on that answer alone.
create_pr() {
  local out deadline=$((SECONDS + 60))
  until out=$(gh pr create "$@" 2>&1); do
    if [ "$SECONDS" -ge "$deadline" ] || ! grep -q 'No commits between' <<<"$out"; then
      printf '%s\n' "$out" >&2
      return 1
    fi
    sleep 5
  done
  printf '%s\n' "$out" >&2
}

# merge_in_window <branch> <round>
# What runs under the merge lock. Merges only a head that holds origin's `master`: a merged tree that differs from the
# head's would run the whole push suite. The last round merges as the merge guard allows.
merge_in_window() {
  git fetch --quiet origin
  if [ "$2" -lt "$ROUNDS" ] && ! git merge-base --is-ancestor "origin/$BRANCH" HEAD; then
    echo "origin/$BRANCH moved past the pictures' head" >&2
    exit "$AGAIN"
  fi
  bun scripts/merge-guard.ts >&2 || exit "$AGAIN"
  gh pr merge "$1" --rebase >&2 || die "cannot merge the pictures' pull request: $1"
}

# rebase_pictures <branch>
rebase_pictures() {
  git fetch --quiet origin
  if ! git rebase --quiet "origin/$BRANCH" >&2; then
    # `drop_retake` cannot switch away from an unfinished rebase
    git rebase --abort
    die "the pictures conflict with origin/$BRANCH — run \`make proofs\` again: $1"
  fi
  bun install --frozen-lockfile --ignore-scripts >&2 || die "bun install --frozen-lockfile failed (above)."
  git push --quiet --force-with-lease origin "$1"
}

# merge_pictures <branch>
# Waits for the head's CI outside the merge line, then takes it for the merge alone.
merge_pictures() {
  local round status
  for ((round = 1; ; round++)); do
    status=0
    if ! bun scripts/merge-guard.ts --wait >&2; then
      status=$AGAIN
    elif before_merge_line; then
      echo "▸ asking for the merge lock…" >&2
      BASALT_IN_MERGE_WINDOW=1 factory merge-lock --project basalt-ui -- "$0" merge "$1" "$round" || status=$?
    else
      "$0" merge "$1" "$round" || status=$?
    fi
    [ "$status" -ne 0 ] || return 0
    [ "$status" -eq "$AGAIN" ] && [ "$round" -lt "$ROUNDS" ] ||
      die "the pictures' pull request is not mergeable (above): $1"
    rebase_pictures "$1"
  done
}

# Retakes the stale pictures and lands them on master by a pull request.
land_pictures() {
  local branch left
  branch="chore/proofs-$(date +%Y%m%d-%H%M%S)"
  echo "▸ retaking the stale proof pictures…" >&2
  trap drop_retake EXIT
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
  create_pr --base "$BRANCH" --head "$branch" --title "chore: retake the stale proof pictures" \
    --body "Retaken by \`make proofs\`: the pages they show changed since they were taken." ||
    die "cannot open the pictures' pull request: $branch"
  merge_pictures "$branch"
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

case "$#:${1:-}" in
  0:) ;;
  1:retake)
    # only inside `in_tree`: `drop_retake` forces the checkout it runs in
    [ -n "${BASALT_IN_TREE:-}" ] || die "retake runs only in the worktree \`make proofs\` creates"
    stale=$(stale_pictures) || die "the committed proof no longer matches the package (above) — fix master first."
    if [ -z "$stale" ]; then
      echo "All proof pictures are fresh: nothing to retake."
      exit 0
    fi
    land_pictures
    echo "✔ the stale proof pictures are retaken and on $BRANCH"
    exit 0
    ;;
  3:merge)
    [ -n "${BASALT_IN_TREE:-}" ] || die "merge runs only in the worktree \`make proofs\` creates"
    merge_in_window "$2" "$3"
    exit 0
    ;;
  *)
    echo "usage: $0" >&2
    exit 2
    ;;
esac

checkout_state
in_tree scripts/proofs.sh retake
