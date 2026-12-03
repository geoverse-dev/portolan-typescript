#!/usr/bin/env bash
set -euo pipefail

readonly CONFORMANCE_REVISION="v0.7.0"
readonly SOURCE="git+https://github.com/geoverse-dev/portolan-conformance.git@${CONFORMANCE_REVISION}"
readonly ADAPTER="node $(pwd)/scripts/conformance-adapter.mjs"
mkdir -p artifacts/conformance

run_profile() {
  local profile="$1"
  if [[ -n "${PORTOLAN_CONFORMANCE:-}" ]]; then
    "$PORTOLAN_CONFORMANCE" run \
      --profile "$profile" \
      --adapter "$ADAPTER" \
      --report "artifacts/conformance/${profile}.json"
  else
    uvx --from "$SOURCE" portolan-conformance run \
      --profile "$profile" \
      --adapter "$ADAPTER" \
      --report "artifacts/conformance/${profile}.json"
  fi
}

case "${1:-all}" in
  all)
    run_profile read
    run_profile resource-resolution
    run_profile compatibility
    run_profile metadata-validation
    run_profile write
    run_profile traversal-resilience
    ;;
  read|resource-resolution|compatibility|metadata-validation|write|traversal-resilience) run_profile "$1" ;;
  *) echo "Unknown conformance profile: $1" >&2; exit 2 ;;
esac
