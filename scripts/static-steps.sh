#!/bin/sh
# The static gates of `make check-fast` (Makefile `check-static`): one `factory slot run --off-mini` with no wait.
# A step host with room takes them (project.yaml `steps.static`, arm64 alone). Else the factory answers at once with exit 75,
# and they run here, at home, in no slot: the wait in a mini slot is what 4f12c8f705 took them out for. A red exits with its
# own code and is not run again here, since `--off-mini` has no second run. In CI, or without the factory CLI, they run where
# they are. The step's command is a bare `make`: a step host lacks the mini's path.
# Usage: static-steps.sh <make> <target>
set -u

make=$1
target=$2
if [ -z "${CI:-}" ] && command -v factory >/dev/null 2>&1; then
  FACTORY_SLOT_WAIT_MS=0 factory slot run --off-mini --name "basalt-ui static" -- make --no-print-directory "$target"
  rc=$?
  [ "$rc" -eq 75 ] || exit "$rc"
fi
exec "$make" --no-print-directory "$target"
