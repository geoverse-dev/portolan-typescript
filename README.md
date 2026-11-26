# Portolan TypeScript

A lightweight, native TypeScript SDK for Portolan catalog metadata, part of the [geoverse.dev](https://geoverse.dev) SDK ecosystem alongside [Python](https://github.com/geoverse-dev/portolan-python) and [Java](https://github.com/geoverse-dev/portolan-java).

**Kickoff / 0.1.0 development baseline — not yet a conformant release.**

Portolan defines the contract. Specialized tools implement data processing. This SDK reads static STAC metadata, builds and edits catalog graphs in memory, and produces storage-independent write plans. Applications own publishing, storage credentials and asset bytes. Rashid remains the normative validator.

## Quick start

Node.js 22+, TypeScript 5.8. ESM, no mandatory runtime packages.

```sh
npm install
npm test
```

```ts
import { Catalog, CatalogBuilder, WritePlanner } from 'portolan-typescript';
const catalog = await Catalog.open('https://example.org/catalog.json');
for (const collection of await catalog.collections()) console.log(collection.id);
const graph = new CatalogBuilder({id:'demo', specVersion:'0.3.0'})
  .title('Demo').description('Example catalog').build();
const plan = new WritePlanner().plan(graph);
for (const op of plan.operations) console.log(op.kind, op.key);
```

For local files use the reference Node transport in `scripts/node-transport.mjs` or supply a `Transport`. The core uses fetch for HTTP and does not import Node filesystem APIs.

## Documentation

- [Scope](docs/scope.md)
- [Authoring](docs/authoring.md)
- [Examples](docs/examples.md)
- [Conformance](docs/conformance.md)
- [Development and distribution](docs/development.md)
- [Kickoff implementation plan](docs/implementation-plan.md)

Apache-2.0. No claim of official Portolan project affiliation or full normative compliance.
