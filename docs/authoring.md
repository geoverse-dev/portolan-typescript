# Authoring

`CatalogGraph.fromDict()` imports the language-neutral snake_case graph format.
Native TypeScript constructors use camelCase. `ManagedDocument` holds key,
document, parentKey, relation and linkTitle. `DocumentationEntry` holds
ownerKey, key, relation, content and mediaType.

`CatalogEditor` copies the source graph, supports field, document, asset and
documentation changes, and builds a new graph. `WritePlanner.plan(graph,
{priorManagedKeys, keyPrefix})` returns sorted operations with relative POSIX
keys and Uint8Array content. It performs no I/O.

Write Profile v1.3 requires sibling `README.md` and `AGENTS.md` entries for
every managed Catalog and Collection. README uses `rel=describedby`. AGENTS
uses `rel=agents`. Both use `text/markdown`. README must contain a Markdown
heading. The planner rejects an incomplete publication graph before returning
operations.

Explicit prior keys alone authorize deletes. Callers must only provide managed
metadata keys. Never use a plan as a transaction or assume sorted keys are safe
publication order. The caller owns ordering, locking, rollback and atomicity.
The planner replaces stale structural and matching documentation links with
their canonical forms. JavaScript numbers cannot losslessly represent arbitrary
JSON integers. The Conformance adapter preserves large request integers as
BigInt values before planning.
