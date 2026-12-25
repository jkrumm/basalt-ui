# Sourced by node-cli-smoke.sh and pack-agents.sh.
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
