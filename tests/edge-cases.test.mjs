import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Asset, Catalog, CatalogBuilder, CatalogEditor, CatalogGraph, Collection, Item, Link,
  PortolanError, WritePlanner, httpTransport, openDocument, resolveHref, serializeDocument,
  validateMetadata,
} from '../dist/index.js';
import { nodeTransport } from '../dist/node.js';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { packFilename } from '../scripts/npm-pack-metadata.mjs';

const errorCode = code => error => error instanceof PortolanError && error.code === code;
const rootDocument = (extra = {}) => ({ type: 'Catalog', stac_version: '1.1.0', id: 'demo', title: 'Demo', description: 'Demo', ...extra });
const rootGraph = () => new CatalogGraph('0.3.0', [{ key: 'catalog.json', document: rootDocument() }]);
const rootDocumentation = () => [
  { ownerKey: 'catalog.json', key: 'README.md', relation: 'describedby', content: '# Demo\n' },
  { ownerKey: 'catalog.json', key: 'AGENTS.md', relation: 'agents', content: '# Agents\n' },
];
const publicationRoot = (document = rootDocument()) =>
  new CatalogGraph('0.3.0', [{ key: 'catalog.json', document }], rootDocumentation());

test('graph import rejects malformed graph and documentation values', () => {
  for (const value of [{}, { spec_version: '0.3.0', documents: 'bad' }, { spec_version: '0.3.0', documents: [null] }, { spec_version: '0.3.0', documents: [], documentation: [null] }]) {
    assert.throws(() => CatalogGraph.fromDict(value), errorCode('INVALID_REQUEST'));
  }
  const graph = CatalogGraph.fromDict({ spec_version: '0.3.0', documents: [{ key: 'catalog.json', document: rootDocument(), parent_key: null, link_title: null }], documentation: [{ owner_key: 'catalog.json', key: 'README.md', rel: 'describedby', content: '# Demo' }] });
  assert.equal(graph.documents[0].relation, 'child');
  assert.equal(graph.documentation[0].mediaType, 'text/markdown');
});

test('builder preserves extra fields and optional fields', () => {
  const graph = new CatalogBuilder({ id: 'demo', specVersion: '0.3.0' }).extraFields({ 'x-vendor': { enabled: true } }).build();
  assert.deepEqual(graph.documents[0].document['x-vendor'], { enabled: true });
  assert.equal(graph.documents[0].document.title, null);
});

test('editor reports invalid mutations and handles assets and documentation', () => {
  const editor = new CatalogEditor(rootGraph());
  assert.throws(() => editor.setField('missing.json', 'title', 'x'), errorCode('INVALID_REQUEST'));
  assert.throws(() => editor.addDocument({ key: 'catalog.json', document: rootDocument() }), errorCode('DUPLICATE_OUTPUT_KEY'));
  assert.throws(() => editor.removeDocument('catalog.json'), errorCode('MISSING_REQUIRED_METADATA'));
  assert.throws(() => editor.setDocumentation({ ownerKey: 'missing.json', key: 'README.md', relation: 'describedby', content: 'x' }), errorCode('MISSING_REQUIRED_METADATA'));
  assert.throws(() => editor.setDocumentation({ ownerKey: 'catalog.json', key: 'catalog.json', relation: 'describedby', content: 'x' }), errorCode('DUPLICATE_OUTPUT_KEY'));
  assert.throws(() => editor.removeDocumentation('README.md'), errorCode('INVALID_REQUEST'));
  assert.throws(() => editor.removeAsset('catalog.json', 'missing'), errorCode('INVALID_REQUEST'));
  editor.setAsset('catalog.json', 'data', { href: 'https://example.test/data.parquet' });
  editor.removeAsset('catalog.json', 'data');
  editor.setDocumentation({ ownerKey: 'catalog.json', key: 'README.md', relation: 'describedby', content: '# Demo' });
  editor.removeDocumentation('README.md');
  assert.deepEqual(editor.build().documentation, []);
});

test('planner covers preflight domain errors', () => {
  const planner = new WritePlanner();
  assert.throws(() => planner.plan(new CatalogGraph('0.2.0', [])), errorCode('UNSUPPORTED_SPEC_VERSION'));
  assert.throws(() => planner.plan(new CatalogGraph('0.3.0', [{ key: 'catalog.json', document: rootDocument() }, { key: 'catalog.json', document: rootDocument() }])), errorCode('DUPLICATE_OUTPUT_KEY'));
  assert.throws(() => planner.plan(new CatalogGraph('0.3.0', [{ key: '/catalog.json', document: rootDocument() }])), errorCode('INVALID_OUTPUT_PATH'));
  assert.throws(() => planner.plan(new CatalogGraph('0.3.0', [{ key: 'catalog.json', document: { type: 'Collection' } }])), errorCode('MISSING_REQUIRED_METADATA'));
  assert.throws(() => planner.plan(new CatalogGraph('0.3.0', [{ key: 'catalog.json', document: rootDocument() }, { key: 'child.json', parentKey: 'missing.json', document: rootDocument({ id: 'child' }) }])), errorCode('MISSING_REQUIRED_METADATA'));
  assert.throws(() => planner.plan(new CatalogGraph('0.3.0', [{ key: 'catalog.json', document: rootDocument() }, { key: 'child.json', parentKey: 'catalog.json', relation: 'invalid', document: rootDocument({ id: 'child' }) }])), errorCode('INVALID_REQUEST'));
  assert.throws(() => planner.plan(new CatalogGraph('0.3.0', [{ key: 'catalog.json', document: rootDocument() }], [{ ownerKey: 'missing.json', key: 'README.md', relation: 'describedby', content: 'x' }])), errorCode('MISSING_REQUIRED_METADATA'));
});

test('planner requires the Portolan publication documentation surface', () => {
  const planner = new WritePlanner();
  assert.throws(() => planner.plan(rootGraph()), errorCode('MISSING_REQUIRED_METADATA'));
  assert.throws(() => planner.plan(new CatalogGraph(
    '0.3.0',
    [
      { key: 'catalog.json', document: rootDocument() },
      { key: 'roads/collection.json', parentKey: 'catalog.json', document: { type: 'Collection', stac_version: '1.1.0', id: 'roads', title: 'Roads', description: 'Roads' } },
    ],
    rootDocumentation(),
  )), errorCode('MISSING_REQUIRED_METADATA'));
  assert.throws(() => planner.plan(new CatalogGraph(
    '0.3.0',
    [{ key: 'catalog.json', document: rootDocument() }],
    [
      { ownerKey: 'catalog.json', key: 'README.md', relation: 'alternate', content: '# Demo\n' },
      { ownerKey: 'catalog.json', key: 'AGENTS.md', relation: 'agents', content: '# Agents\n' },
    ],
  )), errorCode('MISSING_REQUIRED_METADATA'));
  assert.throws(() => planner.plan(new CatalogGraph(
    '0.3.0',
    [{ key: 'catalog.json', document: rootDocument() }],
    [
      { ownerKey: 'catalog.json', key: 'README.md', relation: 'describedby', content: 'No title\n' },
      { ownerKey: 'catalog.json', key: 'AGENTS.md', relation: 'agents', content: '# Agents\n' },
    ],
  )), errorCode('MISSING_REQUIRED_METADATA'));
});

test('planner validates links, titles, assets, serialization, deletes, and prefixes', () => {
  const planner = new WritePlanner();
  assert.throws(() => planner.plan(publicationRoot(rootDocument({ links: 'bad' }))), errorCode('WRITE_ERROR'));
  assert.throws(() => planner.plan(new CatalogGraph('0.3.0', [{ key: 'catalog.json', document: rootDocument() }, { key: 'item.json', parentKey: 'catalog.json', relation: 'item', document: { type: 'Feature', stac_version: '1.1.0', id: 'item', collection: 'demo', properties: {} } }], rootDocumentation())), errorCode('MISSING_REQUIRED_METADATA'));
  assert.throws(() => serializeDocument({ value: Number.POSITIVE_INFINITY }), errorCode('WRITE_ERROR'));
  const graph = publicationRoot(rootDocument({ links: [{ rel: 'self', href: 'catalog.json' }, { rel: 'self', href: 'catalog.json' }] }));
  const plan = planner.plan(graph, { keyPrefix: 'release', priorManagedKeys: ['old.json', 'old.json'] });
  assert.deepEqual(plan.operations.map(value => [value.kind, value.key]), [['delete', 'old.json'], ['put', 'release/AGENTS.md'], ['put', 'release/README.md'], ['put', 'release/catalog.json']]);
  const written = JSON.parse(new TextDecoder().decode(plan.operations[3].content));
  assert.equal(written.links.filter(value => value.rel === 'self').length, 1);
});

test('models expose optional metadata and classify common asset formats', () => {
  const base = 'https://example.test/catalog.json';
  const link = new Link({ rel: 'child', href: 'child.json', type: 'application/json', title: 'Child' }, base);
  assert.equal(link.href, 'https://example.test/child.json');
  assert.equal(link.mediaType, 'application/json');
  assert.equal(link.title, 'Child');
  assert.equal(new Link({}, base).rel, '');
  const formats = [
    ['data.geoparquet', undefined, 'geoparquet'], ['data.pmtiles', undefined, 'pmtiles'],
    ['data.tif', 'image/tiff; application=geotiff; profile=cloud-optimized', 'cog'],
    ['data.copc.laz', undefined, 'copc'], ['data.parquet', undefined, 'parquet'],
    ['data.zarr', undefined, 'zarr'], ['data.bin', undefined, 'unknown'],
  ];
  for (const [href, type, expected] of formats) assert.equal(new Asset('data', { href, ...(type ? { type } : {}), roles: ['data', 1] }, base).format, expected);
});

test('document factories reject wrong types and recurse safely', async () => {
  const values = {
    'https://x/catalog.json': rootDocument({ links: [{ rel: 'child', href: 'collection.json' }] }),
    'https://x/collection.json': { type: 'Collection', id: 'collection', links: [{ rel: 'item', href: 'item.json' }] },
    'https://x/item.json': { type: 'Feature', id: 'item' },
    'https://x/unknown.json': { type: 'Unknown', id: 'unknown' },
  };
  const transport = { async read(uri) { return { uri, document: values[uri] }; } };
  assert.ok(await Catalog.open('https://x/catalog.json', transport) instanceof Catalog);
  assert.ok(await Collection.open('https://x/collection.json', transport) instanceof Collection);
  assert.ok(await Item.open('https://x/item.json', transport) instanceof Item);
  assert.deepEqual((await (await Collection.open('https://x/collection.json', transport)).items()).map(item => item.id), ['item']);
  await assert.rejects(() => Catalog.open('https://x/item.json', transport), errorCode('READ_ERROR'));
  await assert.rejects(() => Collection.open('https://x/catalog.json', transport), errorCode('READ_ERROR'));
  await assert.rejects(() => Item.open('https://x/catalog.json', transport), errorCode('READ_ERROR'));
  await assert.rejects(() => openDocument('https://x/unknown.json', transport), errorCode('READ_ERROR'));
});

test('HTTP transport maps fetch, status, JSON, and object failures', async t => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = async () => { throw new Error('offline'); };
  await assert.rejects(() => httpTransport.read('https://x/catalog.json'), errorCode('READ_ERROR'));
  globalThis.fetch = async () => ({ ok: false, status: 404 });
  await assert.rejects(() => httpTransport.read('https://x/catalog.json'), errorCode('NOT_FOUND'));
  globalThis.fetch = async () => ({ ok: false, status: 500 });
  await assert.rejects(() => httpTransport.read('https://x/catalog.json'), errorCode('READ_ERROR'));
  globalThis.fetch = async () => ({ ok: true, url: '', async json() { throw new SyntaxError(); } });
  await assert.rejects(() => httpTransport.read('https://x/catalog.json'), errorCode('INVALID_JSON'));
  globalThis.fetch = async () => ({ ok: true, url: '', async json() { return []; } });
  await assert.rejects(() => httpTransport.read('https://x/catalog.json'), errorCode('INVALID_JSON'));
  globalThis.fetch = async () => ({ ok: true, url: 'https://x/final.json', async json() { return rootDocument(); } });
  assert.equal((await httpTransport.read('https://x/start.json')).uri, 'https://x/final.json');
});

test('node transport maps malformed and non-object JSON', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'portolan-node-edge-'));
  try {
    const malformed = join(directory, 'malformed.json'), array = join(directory, 'array.json');
    await writeFile(malformed, '{'); await writeFile(array, '[]');
    await assert.rejects(() => nodeTransport.read(malformed), errorCode('INVALID_JSON'));
    await assert.rejects(() => nodeTransport.read(array), errorCode('INVALID_JSON'));
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('metadata validation handles missing profiles and 0.2.0 asset rules', async () => {
  const missing = new Catalog(rootDocument({ stac_extensions: [] }), 'https://x/catalog.json', { async read() { throw new Error(); } });
  const missingResult = await validateMetadata(missing);
  assert.equal(missingResult.valid, false);
  assert.deepEqual(missingResult.findings.map(value => value.code), ['PTL-CNF-001']);
  const v02 = new Catalog(rootDocument({ stac_extensions: ['https://schemas.portolan-sdi.org/portolan/v0.2.0/schema.json'], assets: { data: { href: 's3://bucket/data.parquet', alternate: { https: { href: 'https://x/data.parquet' } } } } }), 'https://x/catalog.json');
  const result = await validateMetadata(v02);
  assert.equal(result.specVersion, '0.2.0');
  assert.deepEqual(result.findings.map(value => value.severity), ['error']);
});

test('href resolution preserves absolute schemes and rejects invalid bases', () => {
  assert.equal(resolveHref('https://x/catalog.json', 's3://bucket/data'), 's3://bucket/data');
  assert.throws(() => resolveHref('not a URL', 'child.json'), errorCode('READ_ERROR'));
});

test('planner rejects disconnected and cyclic managed graphs', () => {
  const root = { key: 'catalog.json', document: rootDocument() };
  assert.throws(() => new WritePlanner().plan(new CatalogGraph('0.3.0', [
    root, { key: 'orphan/catalog.json', document: rootDocument({ id: 'orphan' }) },
  ])), errorCode('INVALID_REQUEST'));
  assert.throws(() => new WritePlanner().plan(new CatalogGraph('0.3.0', [
    root,
    { key: 'a/catalog.json', parentKey: 'b/catalog.json', document: rootDocument({ id: 'a' }) },
    { key: 'b/catalog.json', parentKey: 'a/catalog.json', document: rootDocument({ id: 'b' }) },
  ])), errorCode('INVALID_REQUEST'));
});

test('planner replaces managed structural links and retains opaque links', () => {
  const plan = new WritePlanner().plan(new CatalogGraph('0.3.0', [{
    key: 'catalog.json', document: rootDocument({ links: [
      { rel: 'self', href: 'stale.json', type: 'text/plain' },
      { rel: 'root', href: 'stale-root.json' },
      { rel: 'alternate', href: 'https://example.test/catalog.json', 'x-vendor': true },
    ], 'x-vendor': { keep: true } }),
  }], rootDocumentation()));
  const document = JSON.parse(new TextDecoder().decode(plan.operations.find(operation => operation.key === 'catalog.json').content));
  assert.deepEqual(document.links, [
    { href: 'AGENTS.md', rel: 'agents', type: 'text/markdown' },
    { href: 'https://example.test/catalog.json', rel: 'alternate', 'x-vendor': true },
    { href: 'README.md', rel: 'describedby', type: 'text/markdown' },
    { href: 'catalog.json', rel: 'root', type: 'application/json' },
    { href: 'catalog.json', rel: 'self', type: 'application/json' },
  ]);
});

test('serializer preserves bigint JSON integers exactly', () => {
  const document = new TextDecoder().decode(serializeDocument({ value: 184467440737095516160n }));
  assert.equal(document, '{"value":184467440737095516160}\n');
});

test('consumer smoke reads npm 10 and npm 12 pack metadata', () => {
  const entry = { filename: 'geoverse-dev-portolan-1.0.0-rc.4.tgz' };
  assert.equal(packFilename(JSON.stringify([entry]), '@geoverse-dev/portolan'), entry.filename);
  assert.equal(packFilename(JSON.stringify({ '@geoverse-dev/portolan': entry }), '@geoverse-dev/portolan'), entry.filename);
  assert.throws(() => packFilename('{}', '@geoverse-dev/portolan'), /package filename/);
});
