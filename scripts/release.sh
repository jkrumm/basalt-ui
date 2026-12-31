#!/usr/bin/env bash
#
# Release wrapper — dry run, show the verdict, confirm, then publish.
#
# Two workflows do the work and neither is replaced here. `Make Release` (workflow_dispatch) runs
# semantic-release: it computes the version, tags, and creates the GitHub release, using a PAT that
# bypasses branch protection. `Publish to npm` fires on `release: published` and is the one holding
# the OIDC identity that pushes to the registry with provenance. This script is a local FRONT DOOR
# to that pair, not a third path. What it adds:
#
#   • a preflight (`master` or detached, clean tree, in sync) before anything is dispatched — including
#     `release-migrating.ts --check`, because `prepareCmd`'s MIGRATING generation runs in the
#     `prepare` step, which a dry run SKIPS, so nothing else in the pipeline can catch a bad
#     migration row or an unmapped removal;
#   • a CI-green preflight (`ci_green`: the newest non-release commit's CI run must be completed/success);
#   • a release-notes preflight (`notes_ready`): the changie fragments written with each change are on master;
#   • a dry run first, ALWAYS, with the computed version and the notes it would publish read back
#     before the real one is offered (only commits touching the package count: scripts/release-plugin.ts);
#   • the version gate (`version_gate`, tested in scripts/release.test.ts): before GA only the
#     owner-flagged first 3.0.0 is releasable (`GA=1`), after it only non-major 3.x —
#     packages/basalt-ui/MAINTAINING.md § Major lines;
#   • one confirmation, on the number itself rather than on the intent;
#   • follow-through to the registry, so a green exit means "on npm" rather than "the job finished";
#   • first of all, a half release (release commit, no GitHub release) is finished instead of cutting a new one;
#   • last, the bump Issues: one per 3.x app a migration entry of the release matches (scripts/bump-issues.ts). `dry`
#     prints their verdicts and facts and files nothing.
#
# The whole release is this one run (docs/release.md). Before it stands in the merge line it refuses what it can
# (the preflight, on a throwaway checkout of origin's master) and gets the full CI run of that head green. It then
# runs itself again under the merge lock: pull master, the same checks, publish. A head that moved in the line has no
# full run yet: it leaves the window, waits outside and joins again (the third time it waits inside). Once the release
# run is done the lock is given back; the npm publish, the registry and the bump Issues are followed without it.
# Stale proof pictures are not retaken here (`make proofs`).
#
# Usage:  scripts/release.sh dry     — dry run only, print the verdict and what a release would do first, change nothing
#         scripts/release.sh         — dry run, confirm, publish
#         YES=1 scripts/release.sh   — same without the prompt (non-interactive callers)
#         GA=1 scripts/release.sh    — the owner's go for the first 3.0.0; no other release needs it
#         scripts/release.sh preflight — the checks of the checked-out tree; prints "release" when there is one to cut

# ── Library half: the version rule ─────────────────────────────────
# Sourcing this file (scripts/release.test.ts) defines the functions below and returns before
# `set -euo pipefail`, so it never changes the caller's shell options or releases anything.

# die, sync_master and stale_pictures, shared with `make proofs`.
# shellcheck source=scripts/proofs.sh
source "$(dirname "${BASH_SOURCE[0]}")/proofs.sh"

# The one statement of the doctrine. A new major is one edit here plus packages/basalt-ui/MAINTAINING.md
# § Major lines.
readonly CURRENT_MAJOR=3

readonly REPO_URL="https://github.com/jkrumm/basalt-ui"
# How old, in minutes, a full run on an ancestor may be (scripts/release-proof.ts). The earlier checks ask for less than
# the last one, so a proof does not run out between them.
readonly PROOF_MARGIN=45 PROOF_AGE=60

# ga_tag_exists
# Prints 1 when origin carries the v<CURRENT_MAJOR>.0.0 tag (the major is GA), else 0. A remote that
# cannot be read prints nothing and returns 1: the gate must not guess which side of GA it is on.
ga_tag_exists() {
  local refs
  if ! refs=$(git ls-remote --tags origin "v${CURRENT_MAJOR}.0.0" 2>/dev/null); then
    echo "version gate: cannot read the tags on origin — cannot tell whether v${CURRENT_MAJOR}.0.0 shipped." >&2
    return 1
  fi
  if [ -n "$refs" ]; then echo 1; else echo 0; fi
}

# version_gate <bump> <version> <ga_tag_exists 0|1> <ga_flag 0|1>
# ga_flag is 1 only when the owner set GA=1. Master-only: no line, no branch.
#   no v3.0.0 tag: accepts only <CURRENT_MAJOR>.0.0 with bump major and ga_flag=1 (the owner's go);
#                  refuses every other version — any 2.x, any prerelease, 3.0.0 without the flag.
#   v3.0.0 tag:    accepts ^3.N.N$ that is not a major and not 3.0.0; refuses any major until
#                  CURRENT_MAJOR changes.
# Fails closed on an unparsed bump, an empty version or a ga argument that is not 0|1. It judges the
# computed VERSION and bump, not the commit, and reads nothing from the registry.
version_gate() {
  local bump="${1:-}" version="${2:-}" ga_tag="${3:-}" ga_flag="${4:-}"
  local stable_line="^${CURRENT_MAJOR}\.[0-9]+\.[0-9]+\$" first="${CURRENT_MAJOR}.0.0"

  case "$bump" in
    major | minor | patch) ;;
    *)
      echo "version gate: unparsed bump '$bump' — cannot judge v$version." >&2
      return 1
      ;;
  esac
  if [ -z "$version" ]; then
    echo "version gate: no computed version." >&2
    return 1
  fi
  if { [ "$ga_tag" != 0 ] && [ "$ga_tag" != 1 ]; } || { [ "$ga_flag" != 0 ] && [ "$ga_flag" != 1 ]; }; then
    echo "version gate: ga_tag_exists '$ga_tag' and ga_flag '$ga_flag' must each be 0 or 1 — cannot judge v$version." >&2
    return 1
  fi

  if [ "$ga_tag" = 0 ]; then
    if [ "$version" = "$first" ] && [ "$bump" = major ]; then
      [ "$ga_flag" = 1 ] && return 0
      echo "v$first is the first publish of the major and needs the owner's go: re-run with GA=1." >&2
      return 1
    fi
    echo "before GA only v$first (major, GA=1) is releasable: computed v$version ($bump) is refused. The first publish is the owner's go." >&2
    return 1
  fi

  if [ "$bump" = major ]; then
    echo "no majors: computed v$version is a major bump and v${CURRENT_MAJOR}.0.0 has shipped. Ship a break as a plain feat: with a migration row; a new major is packages/basalt-ui/MAINTAINING.md § Major lines." >&2
    return 1
  fi
  if [ "$version" = "$first" ]; then
    echo "v$first has shipped; a recomputed $first means the release tags are out of sync with the registry." >&2
    return 1
  fi
  if [[ "$version" =~ $stable_line ]]; then
    return 0
  fi
  echo "only stable ${CURRENT_MAJOR}.x is releasable: computed v$version ($bump) is another line, a prerelease or build-metadata version." >&2
  return 1
}

# release_head <branch>
# The commit a release is judged by: the newest NON-release commit on the first-parent line of origin/<branch>.
# `chore: release …` commits get a push run, which is partial, and no full run of their own is asked for.
release_head() {
  git rev-list --first-parent -n1 --invert-grep --grep='^chore: release ' "origin/${1:-}" 2>/dev/null
}

# full_runs <branch> <sha>
# The full CI runs of that commit, newest first, as "<id> <status> <conclusion>" lines. A pull request's run and a push
# run run only part of the matrices; a full run is the nightly (`schedule`) or a workflow_dispatch of ci.yml with
# `-f sha=<head>`, both titled with the head.
full_runs() {
  local runs
  runs=$(gh run list --workflow CI --branch "$1" --limit 100 \
    --json databaseId,event,status,conclusion,displayTitle 2>/dev/null) || return 1
  jq -r --arg sha "$2" '.[]
    | select((.event == "workflow_dispatch" or .event == "schedule") and (.displayTitle | contains($sha)))
    | "\(.databaseId) \(.status) \(.conclusion)"' <<<"${runs:-[]}" 2>/dev/null
}

# release_proof <branch> <sha> <minutes>
# The verdict line of scripts/release-proof.ts: `proven <id> <commit>`, `wait <id> full|push <commit> <status>` or
# `none <reason>`. A proof that cannot run is `none`.
release_proof() {
  bun "$(dirname "${BASH_SOURCE[0]}")/release-proof.ts" --branch "$1" --head "$2" --max-age "$3" ||
    echo "none the proof cannot run"
}

# stands_on <sha> <run id> <run commit> — the log's name for the full run a release stands on.
stands_on() {
  echo "${1:0:8} stands on the full CI run of ${3:0:8}: $REPO_URL/actions/runs/$2"
}

# ci_green <branch>
# Releases need a proven head (release_head, scripts/release-proof.ts): a green full CI run on it, or a recent one on an
# ancestor. Anything else returns 1 with the reason on stderr (2.8.0 shipped on a red master), and the message names the
# dispatch that runs it on this head.
ci_green() {
  local branch="${1:-}" sha verdict kind rest id of state
  [ -n "$branch" ] || {
    echo "CI preflight: no branch given." >&2
    return 1
  }
  sha=$(release_head "$branch") || sha=''
  if [ -z "$sha" ]; then
    echo "CI preflight: no non-release commit found on origin/$branch." >&2
    return 1
  fi
  verdict=$(release_proof "$branch" "$sha" "$PROOF_AGE")
  read -r kind rest <<<"$verdict"
  case "$kind" in
    proven)
      read -r id of <<<"$rest"
      echo "▸ CI: $(stands_on "$sha" "$id" "$of")" >&2
      return 0
      ;;
    wait)
      read -r id of _ state <<<"$rest"
      rest="the $of run $id is $state"
      ;;
  esac
  {
    echo "CI on ${sha:0:8} is not proven: $rest."
    echo "A release needs a green full CI run (the nightly or a dispatched one) on the head, or a recent one on an ancestor"
    echo "(docs/release.md). Run everything on this head, wait for it, then release:"
    echo "  gh workflow run ci.yml --ref $branch -f sha=$sha"
  } >&2
  return 1
}

# notes_ready <branch> <package_path>
# The release publishes the notes changie builds from the fragments in <package_path>/.changes/unreleased
# (scripts/release-plugin.ts), one written with each change (docs/release.md). Returns 1 with the reason
# on stderr when origin/<branch> holds no fragment and no lead: a release with commits and no fragment is
# not cut, the merges still deploy. Which fragments a change needs is the gate of `make check-fast`
# (scripts/check-fragment.sh); the plugin refuses what this cannot see (a pending lead on a patch).
notes_ready() {
  local branch="${1:-}" package_path="${2:-}" pending
  if ! pending=$(git ls-tree --name-only "origin/$branch" "$package_path/.changes/unreleased/" 2>/dev/null); then
    echo "release notes: cannot read $package_path/.changes/unreleased on origin/$branch." >&2
    return 1
  fi
  if ! grep -qE '/(.+\.yaml|lead\.md)$' <<<"$pending"; then
    echo "release notes: $package_path/.changes/unreleased holds no fragment on origin/$branch. Write one per user-visible change: bunx changie new (docs/release.md)." >&2
    return 1
  fi
}

# unfinished_release <branch>
# "<version> <sha>" of the newest release commit on origin/<branch> when no GitHub release of it exists, else
# nothing. semantic-release pushes that commit before the tag: a refused tag push leaves it behind with its
# fragments consumed, and no later run can finish it (3.44.0). Returns 1 when GitHub cannot be read, and when the
# commit was reverted since: nothing is released over such a commit until it is restored.
unfinished_release() {
  local line sha version out
  line=$(git log --first-parent -n1 -E --grep='^chore: release [0-9]' --format='%H %s' "origin/${1:-}") || return 1
  [[ "$line" =~ ^([0-9a-f]+)\ chore:\ release\ ([0-9]+\.[0-9]+\.[0-9]+)( |$) ]] || return 0
  sha=${BASH_REMATCH[1]}
  version=${BASH_REMATCH[2]}
  if out=$(gh release view "v$version" --json tagName 2>&1); then
    return 0
  fi
  if ! grep -q 'release not found' <<<"$out"; then
    echo "cannot read the GitHub release v$version: $out" >&2
    return 1
  fi
  # a later revert gives the fragments back and drops this file: that release is abandoned, never published
  if ! git cat-file -e "origin/$1:packages/basalt-ui/.changes/$version.md" 2>/dev/null; then
    echo "release commit ${sha:0:8} of v$version has no GitHub release and was reverted: revert that revert to finish it." >&2
    return 1
  fi
  echo "$version $sha"
}

# Sourced (not run): stop here, before the release flow and before `set -euo pipefail`.
if [ "${BASH_SOURCE[0]}" != "$0" ]; then
  return 0
fi

set -euo pipefail

MODE="${1:-full}"
case "$MODE" in
  dry | full | preflight) ;;
  # Anything else would otherwise fall through to the publishing path — `release.sh dr` must not
  # ship a version, least of all under YES=1.
  *)
    echo "usage: $0 [dry]" >&2
    exit 2
    ;;
esac

RELEASE_WORKFLOW="Make Release"
PUBLISH_WORKFLOW="Publish to npm"
PACKAGE_PATH="packages/basalt-ui"
RUN_TIMEOUT=1800  # 30m — a release run takes ~1m; this only ever fires on a wedge.
CI_TIMEOUT=5400   # 90m — a full CI run takes 13 to 31 min with its queue; a hang guard.
START_TIMEOUT=180 # 3m for a dispatched/triggered run to appear.
# 60m for the published version to be readable — a hang guard, not a budget: 1.32.0 took ~7.5m
# and 2.24.0 ~25m to be served, and the old 20m gave up on a release that had in fact succeeded.
REGISTRY_TIMEOUT=3600
LEFT_WINDOW=10 # the window's exit code for "the head is not proven"
WAIT_INSIDE=3  # the first round that waits for that run inside the window

# ── Run helpers ──────────────────────────────────────────────────────────────
# latest_run <workflow> [sha] — with a sha, the newest full CI run of that commit.
# Returns 1 when the runs cannot be listed: an unreadable listing is not "no run".
latest_run() {
  local runs
  if [ -n "${2:-}" ]; then
    runs=$(full_runs "$BRANCH" "$2") || return 1
    awk 'NR == 1 { print $1 }' <<<"$runs"
    return 0
  fi
  gh run list --workflow "$1" --limit 1 --json databaseId --jq '.[0].databaseId // empty'
}

# The run that is newest before a dispatch or publish. Without it the previous run would pass for the new one, so a
# failed listing stops the release. Call it as `x=$(run_before …) || exit 1`.
run_before() {
  latest_run "$@" || die "cannot list the '$1' runs — $REPO_URL/actions"
}

# Wait for a run id to appear that is NOT the one that was newest before the trigger. Taking "the
# newest run" outright races the dispatch: for a few seconds it is still the PREVIOUS release's run,
# which is already `completed` and `success`, so the script would sail past a release that never ran.
await_new_run() {
  local workflow="$1" before="$2" sha="${3:-}" deadline=$((SECONDS + START_TIMEOUT)) id
  while :; do
    id=$(latest_run "$workflow" "$sha") || id=''
    if [ -n "$id" ] && [ "$id" != "$before" ]; then
      echo "$id"
      return 0
    fi
    [ "$SECONDS" -lt "$deadline" ] || die "no new '$workflow' run appeared within ${START_TIMEOUT}s"
    sleep 5
  done
}

# Poll to completion, bounded, and treat a persistently unreadable run as a failure rather than
# looping on it: a deleted run or a broken token would otherwise poll forever.
await_end() {
  local id="$1" workflow="$2" timeout="${3:-$RUN_TIMEOUT}" status errors=0
  local deadline=$((SECONDS + timeout))
  while :; do
    if status=$(gh run view "$id" --json status --jq .status 2>/dev/null); then
      errors=0
      [ "$status" = "completed" ] && break
    else
      errors=$((errors + 1))
      [ "$errors" -lt 5 ] || die "cannot read '$workflow' run $id — $REPO_URL/actions/runs/$id"
    fi
    [ "$SECONDS" -lt "$deadline" ] ||
      die "'$workflow' run $id did not finish within ${timeout}s — $REPO_URL/actions/runs/$id"
    sleep 15
  done
}

# await_end, and the run has to be green.
await_completion() {
  local id="$1" workflow="$2"
  await_end "$@"
  [ "$(gh run view "$id" --json conclusion --jq .conclusion)" = "success" ] ||
    die "'$workflow' run $id failed — $REPO_URL/actions/runs/$id"
}

# Poll the registry until it actually serves the version that was just published, and FAIL if it
# never does.
#
# This exists because the line it replaces was a single unretried `npm view` interpolated into the
# success message — so the script could, and did, print `✔ basalt-ui v1.30.1 published — registry
# reports 1.30.0` and exit 0. The whole reason this wrapper exists rather than a bare
# `gh workflow run` is that a green exit means "on npm" (see AGENTS.md § Release Process); a claim
# printed beside evidence contradicting it is worse than no claim, because it is the line a reader
# trusts instead of checking.
#
# Two independent reasons the read was stale, and the fix has to cover both: the registry needs a
# moment to serve a just-published version, and `npm view` will answer from the local cache without
# revalidating. `--prefer-online` forces the revalidation; the loop covers the propagation. A read
# that fails outright (network, registry 5xx) is retried rather than treated as a mismatch — only a
# DEFINITE wrong version, or the deadline, ends this.
await_registry() {
  overtaken_by='' # set when a later release already holds `latest`
  local want="$1" prev="${last_tag#v}" deadline=$((SECONDS + REGISTRY_TIMEOUT)) got
  while :; do
    got=$(npm view --prefer-online basalt-ui version 2>/dev/null || echo '')
    [ "$got" = "$want" ] && return 0
    # The lock is free by now: a later release may already hold `latest`.
    if [ -n "$got" ] && [ "$got" != "$prev" ] &&
      [ "$(npm view --prefer-online "basalt-ui@$want" version 2>/dev/null)" = "$want" ]; then
      overtaken_by="$got"
      return 0
    fi
    if [ "$SECONDS" -ge "$deadline" ]; then
      # Still the previous version: the publish run succeeded, the registry is just slow — not a failure.
      if [ -n "$got" ] && [ "$got" = "$prev" ]; then
        echo "published v$want (the publish run succeeded), the registry still serves $got after ${REGISTRY_TIMEOUT}s: still propagating — check \`npm view basalt-ui version\` later; do not release again"
        echo "no bump Issue was filed. Once npm serves it: git fetch --tags && bun scripts/bump-issues.ts --from $last_tag --to v$want"
        exit 3
      fi
      die "npm published v$want but the registry serves '${got:-<unreadable>}' after ${REGISTRY_TIMEOUT}s — check $REPO_URL/actions and \`npm view basalt-ui versions\` before releasing again."
    fi
    sleep 5
  done
}

release_run() {
  local dry="$1" before id
  # the dry run calls this inside $( ), where bash drops errexit
  before=$(run_before "$RELEASE_WORKFLOW") || exit 1
  gh workflow run "$RELEASE_WORKFLOW" --ref "$BRANCH" -f dry_run="$dry" >/dev/null || exit 1
  id=$(await_new_run "$RELEASE_WORKFLOW" "$before") || exit 1
  echo "  run: $REPO_URL/actions/runs/$id" >&2
  await_completion "$id" "$RELEASE_WORKFLOW"
  echo "$id"
}

# The publish of the release before may still be on its way: npm takes no version below `latest`, so the next release
# waits for that run to end, however it ends.
await_prior_publish() {
  local id status deadline=$((SECONDS + RUN_TIMEOUT))
  # not latest_run: a listing that failed must not read as "no run yet"
  until id=$(gh run list --workflow "$PUBLISH_WORKFLOW" --limit 1 --json databaseId --jq '.[0].databaseId // empty' 2>/dev/null); do
    [ "$SECONDS" -lt "$deadline" ] || die "cannot list the '$PUBLISH_WORKFLOW' runs — $REPO_URL/actions"
    sleep 5
  done
  [ -n "$id" ] || return 0
  until status=$(gh run view "$id" --json status --jq .status 2>/dev/null) && [ "$status" = completed ]; do
    [ "$SECONDS" -lt "$deadline" ] ||
      die "the publish run before has not ended after ${RUN_TIMEOUT}s — $REPO_URL/actions/runs/$id"
    sleep 15
  done
}

# Waits until the head being released is proven. A run it can stand on is waited for, the head's push run or a full run
# on the head or a recent ancestor; with none, a full run of the head is dispatched.
await_full_ci() {
  local age="${1:-$PROOF_MARGIN}" head kind rest id on of before deadline=$((SECONDS + CI_TIMEOUT))
  head=$(release_head "$BRANCH") || die "no non-release commit found on origin/$BRANCH."
  while :; do
    read -r kind rest <<<"$(release_proof "$BRANCH" "$head" "$age")"
    case "$kind" in
      proven)
        read -r id of <<<"$rest"
        echo "▸ $(stands_on "$head" "$id" "$of")" >&2
        return 0
        ;;
      wait)
        read -r id on of _ <<<"$rest"
        [ "$SECONDS" -lt "$deadline" ] || die "${head:0:8} is not proven after ${CI_TIMEOUT}s — $REPO_URL/actions"
        echo "▸ waiting for the $on CI run of ${of:0:8}: $REPO_URL/actions/runs/$id" >&2
        # A red full run of the head itself ends the release; after any other red the head is judged again.
        if [ "$on" = full ] && [ "$of" = "$head" ]; then
          await_completion "$id" CI "$CI_TIMEOUT"
          return 0
        fi
        await_end "$id" CI "$CI_TIMEOUT"
        sleep 5
        ;;
      *)
        echo "▸ dispatching the full CI run on ${head:0:8} ($rest)…" >&2
        before=$(run_before CI "$head") || exit 1
        gh workflow run ci.yml --ref "$BRANCH" -f sha="$head" >/dev/null
        id=$(await_new_run CI "$before" "$head")
        echo "▸ waiting for the full CI run: $REPO_URL/actions/runs/$id" >&2
        await_completion "$id" CI "$CI_TIMEOUT"
        return 0
        ;;
    esac
  done
}

# ── Around the publish ───────────────────────────────────────────────────────
# signal_stale <version>
# A published release with stale proof pictures files one signal for the retake. The title carries no version, so intake
# adds a later release to the open Issue instead of filing another. A signal that is not filed only warns: the package is
# on npm either way.
signal_stale() {
  local version="$1" ids text answer
  [ -n "$stale" ] || return 0
  ids=$(sed -E 's/^warning: ([^:]*):.*/\1/' <<<"$stale" | paste -sd ' ' -)
  text="why: v$version was published while proof pictures on basalt-ui.com show pages that have since changed.
what: stale pictures: $ids (apps/marketing/src/data/proof.json; scripts/proofs.sh).
change: run \`make proofs\` from the main checkout (docs/release.md § Proof pictures).
acceptance: \`bun apps/marketing/scripts/proof.ts --check\` on master prints no stale warning at all."
  answer=$(factory signal file --from agent:basalt-ui --repo basalt-ui \
    --title "Retake the stale proof pictures" --text "$text" --format json) || answer=""
  [ -z "$answer" ] || printf '%s\n' "$answer" >&2
  # Intake also exits 0 when it files nothing (`dropped`, `held`), so only these two answers count.
  grep -Eq '"outcome": *"(filed|amended)"' <<<"$answer" ||
    echo "warning: no signal filed for the stale proof pictures ($ids): run \`make proofs\`" >&2
}

# after_publish <publish run before> <version>
# Follows the publish run the GitHub release triggered, then the registry, then tells the apps and the factory. Reads last_tag, the
# tag before this release.
after_publish() {
  local publish_before="$1" version="$2" publish_id rerun to
  # `Publish to npm` fires on `release: published` — a separate run that can fail on its own, so the
  # script follows it rather than reporting success at the tag.
  echo "▸ waiting for the npm publish…" >&2
  publish_id=$(await_new_run "$PUBLISH_WORKFLOW" "$publish_before")
  echo "  run: $REPO_URL/actions/runs/$publish_id" >&2
  await_completion "$publish_id" "$PUBLISH_WORKFLOW"
  signal_stale "$version"

  # The claim is only made once the registry has been PROVEN to serve it — see `await_registry`.
  echo "▸ confirming the registry serves v${version}…" >&2
  await_registry "$version"

  echo
  echo "✔ basalt-ui v$version published — registry serves $version"

  # The apps hear of the release (docs/release.md § Bump Issues). The new tag is on origin only.
  echo
  # A later release that overtook this one has told the apps already: name its version, never turn them back.
  to="v${overtaken_by:-$version}"
  rerun="git fetch --tags && bun scripts/bump-issues.ts --from $last_tag --to $to"
  { git fetch origin --tags --quiet && bun scripts/bump-issues.ts --from "$last_tag" --to "$to"; } ||
    die "v$version is published, but the bump Issues are not all filed (above). Do not release again; rerun: $rerun"

  # One signal for the parts shipped a week ago that no public page shows (docs/release.md § Parts no page shows).
  bun scripts/shown.ts --file ||
    echo "warning: the parts no page shows were not filed (above): rerun bun scripts/shown.ts --file" >&2
}

# finish_release <version> <sha>
# Creates the tag and the GitHub release a half release lacks, from the notes its release commit holds. A GitHub
# release made with a user's token triggers the publish.
finish_release() {
  local version="$1" sha="$2" notes title publish_before reply
  echo "v$version is half released: ${sha:0:8} is its release commit on $BRANCH, but it has no GitHub release."
  if [ "$MODE" = "dry" ]; then
    echo "  \`make release\` creates the tag and the release, which publishes it, and releases nothing else."
    return 0
  fi
  last_tag=$(git describe --tags --abbrev=0 --match 'v*' "$sha^" 2>/dev/null || echo '')
  notes=$(bun scripts/release-plugin.ts notes "$version") || die "cannot render the release notes (reason above)."
  # .releaserc.json's releaseNameTemplate: the heading without its link and day
  title=$(sed -nE '1s/^## \[([^]]+)\]\([^)]*\) \([^)]*\)/v\1/p' <<<"$notes")
  if [ "${YES:-}" != "1" ]; then
    read -r -p "Publish v$version to npm? This is irreversible. [y/N] " reply
    [[ "$reply" =~ ^[Yy]$ ]] || die "aborted — nothing was published."
  fi

  await_prior_publish
  publish_before=$(run_before "$PUBLISH_WORKFLOW") || exit 1
  gh release create "v$version" --target "$sha" --title "${title:-v$version}" --notes "$notes" >&2 ||
    die "cannot create the GitHub release v$version (above) — run the command again."
  released "$publish_before" "$version"
}

# released <publish run before> <version>
# The last step that needs master to stand still is done. In a window this run asked for, what follows goes back to the
# outer run, which does it with the lock given back; a run the caller wrapped follows through itself.
released() {
  publish_before="$1" version="$2"
  if [ -n "${BASALT_HANDOFF:-}" ]; then
    declare -p publish_before version last_tag stale >"$BASALT_HANDOFF"
  else
    follow_through
  fi
}

# follow_through — reads what `released` set.
follow_through() {
  after_publish "$publish_before" "$version"
}

# ── Preflight ────────────────────────────────────────────────────────────────
# What can be refused without the merge lock, read from the checked-out tree. The window checks it all again: master may
# move in between. Everything but the verdict goes to stderr.
if [ "$MODE" = "preflight" ]; then
  half=$(unfinished_release "$BRANCH") || die "cannot tell whether the last release was finished (reason above)."
  if [ -n "$half" ]; then
    echo release
    exit 0
  fi
  notes_ready "$BRANCH" "$PACKAGE_PATH" || die "the release notes are not ready (reason above)."
  stale_pictures >/dev/null || die "the committed proof no longer matches the package (above) — fix master, then release."
  bun "$PACKAGE_PATH/scripts/release-migrating.ts" --check >&2 ||
    die "migration ledger check failed (reason above) — fix migrations/areas/*.json, then release."
  next=$(bun scripts/release-plugin.ts next) || die "cannot compute the next version (reason above)."
  [ -n "$next" ] || exit 0
  read -r bump version <<<"$next"
  bun scripts/release-plugin.ts notes "$version" >/dev/null || die "cannot render the release notes (reason above)."
  ga_tag=$(ga_tag_exists) || die "cannot tell whether v${CURRENT_MAJOR}.0.0 shipped (reason above)."
  ga_flag=0
  [ "${GA:-}" != "1" ] || ga_flag=1
  version_gate "$bump" "$version" "$ga_tag" "$ga_flag" || die "v$version is not releasable (reason above)."
  echo release
  exit 0
fi

if [ "$MODE" = "full" ] && before_merge_line; then
  checkout_state
  verdict=$(preflight scripts/release.sh) || exit 1
  if [ -z "$verdict" ]; then
    echo "No release: nothing since the last tag bumps the version."
    exit 0
  fi
  handoff=$(mktemp) || die "cannot make a temporary file"
  trap 'rm -f "$handoff"' EXIT
  round=1
  while :; do
    git fetch origin --quiet
    # A half release publishes its own commit and waits for no run.
    half=$(unfinished_release "$BRANCH") || die "cannot tell whether the last release was finished (reason above)."
    [ -n "$half" ] || await_full_ci
    status=0
    echo "▸ asking for the merge lock…" >&2
    BASALT_IN_MERGE_WINDOW=1 BASALT_HANDOFF="$handoff" BASALT_ROUND="$round" \
      factory merge-lock --project basalt-ui -- "$0" "$@" || status=$?
    [ "$status" = "$LEFT_WINDOW" ] || break
    round=$((round + 1))
  done
  # A handoff means it is published, whatever the lock command said after.
  [ -s "$handoff" ] || exit "$status"
  # shellcheck disable=SC1090
  source "$handoff"
  follow_through
  exit 0
fi

sync_master "$MODE" "$@"

# A release commit with no GitHub release is a release that stopped half way: it is finished, nothing new is cut.
stale=''
half=$(unfinished_release "$BRANCH") || die "cannot tell whether the last release was finished (reason above)."
if [ -n "$half" ]; then
  read -r half_version half_sha <<<"$half"
  stale=$(stale_pictures) || echo "warning: the committed proof no longer matches the package: run \`make proofs\`" >&2
  finish_release "$half_version" "$half_sha"
  exit 0
fi

# Master usually moved while this run stood in the line. The proof of a new head is waited for outside it, so other
# merges go on; from round WAIT_INSIDE on it is waited for here, so a release always ends.
if [ -n "${BASALT_HANDOFF:-}" ] && [ "$BASALT_ROUND" -lt "$WAIT_INSIDE" ]; then
  head=$(release_head "$BRANCH") || die "no non-release commit found on origin/$BRANCH."
  verdict=$(release_proof "$BRANCH" "$head" "$PROOF_MARGIN")
  if [[ "$verdict" != 'proven '* ]]; then
    echo "▸ ${head:0:8} is not proven yet: leaving the merge line to wait for it." >&2
    exit "$LEFT_WINDOW"
  fi
fi

notes_ready "$BRANCH" "$PACKAGE_PATH" || die "the release notes are not ready (reason above)."

# The tree this run judges and may publish.
judged=$(git rev-parse HEAD)

# Read early, so a proof that no retake repairs fails before anything is built. A stale picture does not stop a
# release: it is signalled after the publish (signal_stale).
stale=$(stale_pictures) || die "the committed proof no longer matches the package (above) — fix master, then release."

# The release step is `prepareCmd`: it writes the version over every `"since": "next"` in
# `migrations/areas/*.json` and renders MIGRATING.md from them, and semantic-release SKIPS `prepare` in
# a dry run — so the dry run below cannot exercise it and a bad row would only surface in the published
# tarball. `--check` runs the same validation here, before anything is dispatched: every area file
# parses strictly, no `since` names an unreleased version, and the surface-diff gate finds no removed or
# renamed public symbol, subpath or `--basalt-*` name that no row names.
bun "$PACKAGE_PATH/scripts/release-migrating.ts" --check ||
  die "migration ledger check failed (reason above) — fix migrations/areas/*.json (add the row for the removed or renamed name), then release."

last_tag=$(git describe --tags --abbrev=0 --match 'v*' 2>/dev/null || echo '')

# ── Dry run ──────────────────────────────────────────────────────────────────
echo "▸ dry run…" >&2
dry_id=$(release_run true) || exit 1
log=$(gh run view "$dry_id" --log)

if grep -q "no new version is released" <<<"$log"; then
  echo "No release: nothing since ${last_tag:-the beginning} bumps the version."
  exit 0
fi

# A line the log lacks leaves the value empty, so the checks below say what is missing.
version=$(grep -oE 'The next release version is [0-9]+\.[0-9]+\.[0-9]+[^ ]*' <<<"$log" |
  head -1 | grep -oE '[0-9]+\.[0-9]+\.[0-9]+[^ ]*') || version=''
bump=$(grep -oE 'Analysis of [0-9]+ commits complete: [a-z]+ release' <<<"$log" |
  head -1 | awk '{print $(NF-1)}') || bump=''
[ -n "$version" ] || die "could not read the next version out of the dry run"

echo
echo "  ${last_tag:-none} → v$version  (${bump:-unknown})"

# The text that would be published, rendered here from the same commit the dry run read.
echo
echo "── Release notes of v$version ──"
bun scripts/release-plugin.ts notes "$version" || die "cannot render the release notes (reason above)."
echo "── end of the notes ──"
head=$(release_head "$BRANCH")
read -r kind id of <<<"$(release_proof "$BRANCH" "$head" "$PROOF_MARGIN")"
[ "$kind" != proven ] || echo "  $(stands_on "$head" "$id" "$of")"
echo

ga_tag=$(ga_tag_exists) || die "cannot tell whether v${CURRENT_MAJOR}.0.0 shipped (reason above)."
ga_flag=0
[ "${GA:-}" != "1" ] || ga_flag=1
version_gate "$bump" "$version" "$ga_tag" "$ga_flag" || die "v$version is not releasable (reason above)."

if [ "$MODE" = "dry" ]; then
  echo
  echo "── Before it publishes, \`make release\` ──"
  if [ -n "$stale" ]; then
    echo "  leaves these stale proof pictures and files a signal naming \`make proofs\` after the publish:"
    sed 's/^warning: /    /' <<<"$stale"
  fi
  head=$(release_head "$BRANCH")
  read -r kind rest <<<"$(release_proof "$BRANCH" "$head" "$PROOF_MARGIN")"
  case "$kind" in
    proven)
      read -r id of <<<"$rest"
      echo "  $(stands_on "$head" "$id" "$of")"
      ;;
    wait)
      read -r id on of state <<<"$rest"
      echo "  waits for the $on CI run of ${of:0:8} (now '$state'): $REPO_URL/actions/runs/$id"
      ;;
    *) echo "  runs the full CI on ${head:0:8} and waits for it ($rest)" ;;
  esac
  echo
  echo "── Bump Issues of v$version (preview) ──"
  bun scripts/bump-issues.ts --from "$last_tag" --to HEAD --version "$version" --dry-run ||
    die "the bump-Issue preview failed (above)."
  exit 0
fi

# ── Confirm on the number, then publish ──────────────────────────────────────
if [ "${YES:-}" != "1" ]; then
  echo
  read -r -p "Publish v$version to npm? This is irreversible. [y/N] " reply
  [[ "$reply" =~ ^[Yy]$ ]] || {
    echo "Aborted — nothing was published."
    exit 1
  }
fi

# Part of the last check: the proof may be as old as ci_green takes it.
await_full_ci "$PROOF_AGE"
git fetch origin --quiet
# The last word before the irreversible step: master moved only if the caller holds no merge lock. A merge that landed
# was read by none of the above, green full run or not.
git diff --quiet "$judged" "origin/$BRANCH" ||
  die "$BRANCH moved during the release — run it under the merge lock (docs/release.md)."
ci_green "$BRANCH" || die "no green full CI run on the head being released (above)."

await_prior_publish
# Captured BEFORE the release so the publish run this waits on is provably the one it triggered.
publish_before=$(run_before "$PUBLISH_WORKFLOW") || exit 1

echo "▸ releasing…" >&2
release_run false >/dev/null

released "$publish_before" "$version"
