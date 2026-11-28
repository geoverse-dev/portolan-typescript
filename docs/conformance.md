# Conformance

The test adapter uses the exact Portolan Conformance revision in [upstream revisions](upstream-revisions.md). It delegates to public SDK APIs. No fixture answers exist in the adapter.

Run all shared profiles with:

```sh
npm run conformance:all
```

The command checks Read Profile v1, resource resolution, compatibility, Metadata Validation Profile v1, and Write Profile v1.1. It writes reports under `artifacts/conformance/`. Git ignores these generated reports. CI uploads them as workflow artifacts.

A passing report covers only the pinned fixture cases. Use Rashid for complete metadata, asset, and hosting validation.
