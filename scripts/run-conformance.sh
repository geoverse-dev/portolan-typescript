#!/usr/bin/env bash
set -euo pipefail

readonly CONFORMANCE_REVISION="0f7f1b1c20be80e7705b2fe1a6e32b6ef26379a9"
readonly SOURCE="git+https://github.com/geoverse-dev/portolan-conformance.git@${CONFORMANCE_REVISION}"
readonly ADAPTER="node $(pwd)/scripts/conformance-adapter.mjs"
mkdir -p artifacts/conformance

run_profile() {
  local profile="$1"
  uvx --from "$SOURCE" portolan-conformance run \
    --profile "$profile" \
    --adapter "$ADAPTER" \
    --report "artifacts/conformance/${profile}.json"
}

case "${1:-all}" in
  all)
    run_profile read
    run_profile resource-resolution
    run_profile compatibility
    run_profile metadata-validation
    run_profile write
    ;;
  read|resource-resolution|compatibility|metadata-validation|write) run_profile "$1" ;;
  *) echo "Unknown conformance profile: $1" >&2; exit 2 ;;
esac
