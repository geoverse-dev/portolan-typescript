# Conformance

The test adapter uses the exact Portolan Conformance revision in [upstream revisions](upstream-revisions.md). It delegates to public SDK APIs. No fixture answers exist in the adapter.

Run all shared profiles with:

```sh
npm run conformance:all
```

The command checks Read Profile v1, Resource Resolution Profile v1, Compatibility Profile v1, Metadata Validation Profile v1, Write Profile v1.2, and Traversal Resilience Profile v1. It runs 115 shared cases against `portolan-conformance` v0.7.0.

Reports are written under `artifacts/conformance/`. Git ignores these generated reports. CI uploads them as workflow artifacts.

Run only tolerant traversal cases with:

```sh
npm run conformance:traversal
```

A passing report covers only the pinned fixture cases. Use Rashid for complete metadata, asset, and hosting validation.
