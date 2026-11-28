# SDK status

Status recorded on 28 November 2026 from branch `feat/typescript-sdk-consolidation`.

## Implemented

- Pure ESM package for Node.js 20 and later.
- Browser-safe core and separate Node filesystem transport.
- Portolan metadata reading, traversal, and scoped validation.
- Copy-on-write graph editing and deterministic Portolan 0.3.0 write plans.
- Package name `@geoverse-dev/portolan` with generated declarations.

## Verification

| Gate | Result |
| --- | --- |
| Node tests | 19 passed |
| Chromium tests | 3 passed |
| Line coverage | 100% |
| Branch coverage | 89.93% |
| Shared Conformance | 101 passed, 0 failed |
| npm audit | 0 known findings reported |
| Package consumer | Runtime imports and TypeScript declarations pass |

Run `make check-all` to repeat the local gates. Generated reports and packages are not committed.

## Limitations

- Metadata validation covers the shared profile only. It does not replace Rashid.
- The SDK does not read geospatial asset bytes or publish to storage.
- Browser behavior depends on the remote server's CORS policy.
- No npm version, tag, remote release, or publication is prepared by this status record.
