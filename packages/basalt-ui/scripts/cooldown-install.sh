# shellcheck shell=bash
# Sourced by node-cli-smoke.sh, pack-agents.sh, pack-test.sh and pack-consumers.sh.
#
# cooldown_install <npm install args>: installs only releases at least three days old, and exports
# that cutoff, so the installs `init` runs later resolve the same way (a fresh upstream release can
# list versions and tarballs the registry does not serve yet). The cutoff can fall inside an upstream
# release train: `@tanstack/react-table` 9.3.5 was older than it and the `table-core` 9.3.5 it pins,
# published 107 s later, was not, which npm reports as ETARGET. A failed install is therefore retried
# with the cutoff one hour and then one day further back.
cooldown_install() {
  local hours
  for hours in 72 73 96; do
    npm_config_before="$(node -p "new Date(Date.now() - $hours * 36e5).toISOString()")"
    export npm_config_before
    npm install "$@" && return 0
    echo "cooldown install: failed with releases before $npm_config_before" >&2
  done
  return 1
}

# cooldown_run <command>: the same for a command that installs with bun, whose cooldown is
# minimumReleaseAge in $XDG_CONFIG_HOME/.bunfig.toml: bun itself, `init`, or the build gate's install
# line. It also waits between attempts, for a tarball the registry does not serve yet.
# BASALT_NEWEST_PEERS (the newest-peers job) writes no cooldown and only retries.
cooldown_run() {
  local hours
  for hours in 72 73 96; do
    if [ -z "${BASALT_NEWEST_PEERS:-}" ]; then
      printf '[install]\nminimumReleaseAge = %d\nminimumReleaseAgeExcludes = ["basalt-ui", "basalt-config", "basalt-server"]\n' \
        "$((hours * 3600))" >"$XDG_CONFIG_HOME/.bunfig.toml"
    fi
    "$@" && return 0
    echo "cooldown install: attempt at $hours h of $* failed" >&2
    [ "$hours" = 96 ] || sleep 20
  done
  return 1
}

cooldown_bun() { cooldown_run bun "$@"; }
