# Sibling parity

| Capability | TypeScript status | Shared evidence |
| --- | --- | --- |
| Metadata read and traversal | Implemented | Read Profile v1, 31 cases |
| Partial traversal with diagnostics | Implemented | Traversal Resilience Profile v1, 10 cases |
| Resource resolution | Implemented | Resource Resolution Profile, 12 cases |
| Portolan 0.2.0 and 0.3.0 inspection | Implemented | Compatibility Profile, 6 cases |
| Scoped metadata validation | Implemented | Metadata Validation Profile v1, 8 cases |
| Graph building and deterministic planning | Implemented | Write Profile v1.2, W01–W40 |
| Copy-on-write editing and round trips | Implemented | Write Profile v1.2, R01–R08 |
| Node local-file transport | Implemented | SDK unit test and shared file fixtures |
| Browser fetch transport | Implemented | Local Chromium tests cover redirects, failures, reads, validation, and planning |
| Registry snapshot APIs | Out of scope | None |
| Complete normative validation | Out of scope | Use Rashid |

TypeScript exposes camel-case APIs and ESM exports. It does not copy the Python or Java API shape. The shared profiles define portable behavior.
