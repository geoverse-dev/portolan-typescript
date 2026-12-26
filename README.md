# Portolan TypeScript

A lightweight, native TypeScript SDK for Portolan catalog metadata, part of the [geoverse.dev](https://geoverse.dev) SDK ecosystem alongside [Python](https://github.com/geoverse-dev/portolan-python) and [Java](https://github.com/geoverse-dev/portolan-java).

**Version `1.0.0-rc.4` aligns the SDK with Portolan Conformance v0.8.0.**

Portolan defines the contract. Specialized tools implement data processing. This SDK reads static STAC metadata, builds and edits catalog graphs in memory, and produces storage-independent write plans. Applications own publishing, storage credentials and asset bytes. Rashid remains the normative validator.

## Quick start

Node.js 20+, TypeScript 5.8. Pure ESM, with no runtime dependencies.

```sh
npm install @geoverse-dev/portolan@next
```

```sh
npm ci
make install-browser
make check
```

```ts
import { Catalog, CatalogBuilder, CatalogEditor, WritePlanner } from '@geoverse-dev/portolan';
const catalog = await Catalog.open('https://example.org/catalog.json');
for (const collection of await catalog.collections()) console.log(collection.id);
const base = new CatalogBuilder({id:'demo', specVersion:'0.3.0'})
  .title('Demo').description('Example catalog').build();
const graph = new CatalogEditor(base)
  .setDocumentation({
    ownerKey: 'catalog.json', key: 'README.md',
    relation: 'describedby', content: '# Demo\n',
  })
  .setDocumentation({
    ownerKey: 'catalog.json', key: 'AGENTS.md',
    relation: 'agents', content: '# Agents\n',
  })
  .build();
const plan = new WritePlanner().plan(graph);
for (const op of plan.operations) console.log(op.kind, op.key);
```

For local files, import `nodeTransport` from `@geoverse-dev/portolan/node` and pass it to `Catalog.open()`. The default browser-safe transport uses `fetch` and has no Node imports.

## Documentation

- [Scope](docs/scope.md)
- [Authoring](docs/authoring.md)
- [Examples](docs/examples.md)
- [Conformance](docs/conformance.md)
- [Sibling parity](docs/sibling-parity.md)
- [Pinned upstream revisions](docs/upstream-revisions.md)
- [Development and distribution](docs/development.md)
- [Kickoff implementation plan](docs/implementation-plan.md)

Apache-2.0. The SDK checks a documented metadata subset. Use Rashid for complete catalog validation.

Useful local targets are `make test`, `make coverage`, `make test-browser`, `make conformance`, and `make check-all`.
