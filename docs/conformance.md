# Conformance

Use [portolan-conformance v0.3.0](https://github.com/geoverse-dev/portolan-conformance/tree/v0.3.0), Read Profile v1 and Write Profile v1.1 (W01–W36, R01–R08). Spec baseline 0.3.0 commit f758c6e5ec05e411a19a276251bbbe3b8ba53916. The adapter is a test-only process reading one JSON request on stdin and writing one JSON response on stdout. It delegates to public APIs. The initial adapter implements read operations and basic plan_write; edit request mapping and round-trip operations must be completed against the actual pinned harness. No fixtures are copied or fabricated.

Install the pinned harness in an isolated Python environment and put its executable on PATH, then run `npm run conformance` and `npm run conformance:write`. These are development targets, not a passing claim. Use Rashid separately for normative validation. Metadata Validation Profile v1 is not implemented.
