import { Catalog, CatalogEditor, CatalogGraph, PortolanError, WritePlanner, openDocument, validateMetadata } from '../dist/index.js';
import { nodeTransport } from './node-transport.mjs';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const sort = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const extra = (value, known) => Object.fromEntries(Object.entries(value).filter(([key]) => !known.includes(key)));
const entry = document => ({ id: document.id, uri: document.href });
const invalid = () => { throw new PortolanError('INVALID_REQUEST', 'Invalid request'); };

function graphInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) invalid();
  const value = input.graph ?? input;
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid();
  return CatalogGraph.fromDict(value);
}

function applyChanges(graph, changes = []) {
  if (!Array.isArray(changes)) invalid();
  const editor = new CatalogEditor(graph);
  for (const change of changes) {
    if (!change || typeof change !== 'object' || Array.isArray(change) || typeof change.kind !== 'string' || typeof change.key !== 'string') invalid();
    switch (change.kind) {
      case 'set_field':
        if (typeof change.field !== 'string' || !Object.hasOwn(change, 'value')) invalid();
        editor.setField(change.key, change.field, change.value);
        break;
      case 'add_document':
        if (!change.document || typeof change.document !== 'object' || Array.isArray(change.document)) invalid();
        if (change.parent_key != null && typeof change.parent_key !== 'string') invalid();
        if (change.relation != null && typeof change.relation !== 'string') invalid();
        if (change.link_title != null && typeof change.link_title !== 'string') invalid();
        editor.addDocument({ key: change.key, document: change.document, parentKey: change.parent_key, relation: change.relation ?? 'child', linkTitle: change.link_title });
        break;
      case 'remove_document': editor.removeDocument(change.key); break;
      case 'set_asset':
        if (typeof change.asset_key !== 'string' || !change.asset || typeof change.asset !== 'object' || Array.isArray(change.asset)) invalid();
        editor.setAsset(change.key, change.asset_key, change.asset);
        break;
      case 'remove_asset':
        if (typeof change.asset_key !== 'string') invalid();
        editor.removeAsset(change.key, change.asset_key);
        break;
      case 'set_documentation':
        if (typeof change.owner_key !== 'string' || typeof change.rel !== 'string' || typeof change.content !== 'string') invalid();
        if (change.media_type != null && typeof change.media_type !== 'string') invalid();
        editor.setDocumentation({ ownerKey: change.owner_key, key: change.key, relation: change.rel, content: change.content, mediaType: change.media_type ?? 'text/markdown' });
        break;
      case 'remove_documentation': editor.removeDocumentation(change.key); break;
      default: invalid();
    }
  }
  return editor.build();
}

const planResult = (plan, profileVersion) => ({
  profile_version: profileVersion, spec_version: plan.specVersion,
  operations: plan.operations.map(operation => ({ kind: operation.kind, key: operation.key, ...(operation.kind === 'put' ? { content: new TextDecoder().decode(operation.content) } : {}) })),
});

async function roundtrip(plan, profileVersion) {
  const directory = mkdtempSync(join(tmpdir(), 'portolan-typescript-'));
  try {
    for (const operation of plan.operations) {
      if (operation.kind !== 'put') continue;
      const target = join(directory, operation.key);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, operation.content);
    }
    const documents = [], documentation = [];
    for (const operation of plan.operations) {
      if (operation.kind !== 'put') continue;
      if (operation.key.endsWith('.json')) {
        const document = await openDocument(pathToFileURL(join(directory, operation.key)).href, nodeTransport);
        documents.push({ key: operation.key, document: document.data });
      } else documentation.push({ key: operation.key, content: new TextDecoder().decode(operation.content) });
    }
    return { profile_version: profileVersion, documents, ...(documentation.length ? { documentation } : {}) };
  } finally { rmSync(directory, { recursive: true, force: true }); }
}

async function authoring(operation, input) {
  let graph = graphInput(input);
  if (operation !== 'plan_write') graph = applyChanges(graph, input.changes);
  const priorManagedKeys = input.prior_managed_keys ?? [], keyPrefix = input.key_prefix ?? '';
  if (!Array.isArray(priorManagedKeys) || priorManagedKeys.some(key => typeof key !== 'string') || typeof keyPrefix !== 'string') invalid();
  const plan = new WritePlanner().plan(graph, { priorManagedKeys, keyPrefix });
  return operation === 'roundtrip' ? roundtrip(plan, input.profileVersion) : planResult(plan, input.profileVersion);
}

const traversalResult = result => ({
  profile_version: '1',
  entries: result.entries.map(value => ({ id: value.id, uri: value.href })),
  diagnostics: result.diagnostics.map(value => ({
    code: value.code, reference: value.reference, parent_reference: value.parentReference,
    operation: value.operation, message: value.message,
  })),
  complete: result.complete,
});

async function read(operation, uri) {
  const document = await openDocument(uri, nodeTransport);
  const entries = async links => ({ entries: (await Promise.all(links.map(link => document.linked(link)))).map(entry).sort((a, b) => sort(a.id, b.id) || sort(a.uri, b.uri)) });
  switch (operation) {
    case 'document': return { document: document.data };
    case 'inspect': return { type: document.type, id: document.id, title: document.title, description: document.description, stac_version: document.stacVersion, stac_extensions: document.stacExtensions };
    case 'children': return entries(document.children());
    case 'collections': return { entries: (document instanceof Catalog ? await document.collections() : []).map(entry).sort((a, b) => sort(a.id, b.id) || sort(a.uri, b.uri)) };
    case 'collections_tolerant': return document instanceof Catalog ? traversalResult(await document.collectionsTolerant()) : invalid();
    case 'items': return entries(document.directItemLinks());
    case 'items_recursive': return entries(await document.itemLinks());
    case 'items_recursive_tolerant': return traversalResult(await document.itemsRecursiveTolerant());
    case 'assets': return { entries: document.assets().map(asset => ({ key: asset.key, href: asset.originalHref, resolved_href: asset.href, type: asset.mediaType, roles: asset.roles, title: asset.data.title ?? null, description: asset.data.description ?? null, extra_fields: extra(asset.data, ['href', 'type', 'roles', 'title', 'description']) })).sort((a, b) => sort(a.key, b.key)) };
    case 'links': return { entries: document.links().map(link => ({ rel: link.rel, href: link.originalHref, resolved_href: link.href, type: link.mediaType, title: link.title, extra_fields: extra(link.data, ['rel', 'href', 'type', 'title']) })).sort((a, b) => sort(a.rel, b.rel) || sort(a.href, b.href)) };
    default: throw new PortolanError('UNSUPPORTED_OPERATION', 'Not implemented');
  }
}

async function run(request) {
  if (request.protocol_version !== '1') throw new PortolanError('UNSUPPORTED_PROTOCOL', 'Unsupported protocol');
  if (typeof request.operation !== 'string') invalid();
  if (['plan_write', 'edit_plan', 'roundtrip'].includes(request.operation)) {
    if (!request.input || Object.hasOwn(request, 'uri')) invalid();
    const profileVersion = request.profile_version ?? '1.1';
    if (!['1.1', '1.2', '1.3'].includes(profileVersion)) invalid();
    return authoring(request.operation, { ...request.input, profileVersion });
  }
  if (typeof request.uri !== 'string' || !request.uri || Object.hasOwn(request, 'input')) invalid();
  if (request.operation === 'validate_metadata') {
    const document = await openDocument(request.uri, nodeTransport);
    if (!(document instanceof Catalog)) throw new PortolanError('READ_ERROR', 'Root is not a catalog');
    const result = await validateMetadata(document);
    const errors = [...new Set(result.findings.filter(value => value.severity === 'error').map(value => value.code))].sort();
    const warnings = [...new Set(result.findings.filter(value => value.severity === 'warning').map(value => value.code))].sort();
    return { profile_version: '1', spec_version: result.specVersion, valid: errors.length === 0, errors, warnings };
  }
  return read(request.operation, request.uri);
}

try {
  let request;
  try { request = parseJsonPreservingIntegers(readFileSync(0, 'utf8')); } catch { invalid(); }
  if (!request || typeof request !== 'object' || Array.isArray(request)) invalid();
  console.log(JSON.stringify({ status: 'ok', result: await run(request) }));
} catch (error) {
  if (error instanceof PortolanError) console.log(JSON.stringify({ status: 'error', error: { code: error.code } }));
  else { console.error(error); process.exitCode = 1; }
}

function parseJsonPreservingIntegers(source) {
  let marker = '__PORTOLAN_BIGINT__';
  while (source.includes(marker)) marker += '_';
  let transformed = '';
  for (let index = 0; index < source.length;) {
    if (source[index] === '"') {
      const start = index++;
      while (index < source.length) {
        if (source[index] === '\\') index += 2;
        else if (source[index++] === '"') break;
      }
      transformed += source.slice(start, index);
      continue;
    }
    const match = source.slice(index).match(/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/);
    if (match) {
      const token = match[0];
      if (!/[.eE]/.test(token) && (BigInt(token) > BigInt(Number.MAX_SAFE_INTEGER) || BigInt(token) < BigInt(Number.MIN_SAFE_INTEGER))) transformed += JSON.stringify(marker + token);
      else transformed += token;
      index += token.length;
      continue;
    }
    transformed += source[index++];
  }
  return JSON.parse(transformed, (_key, value) => typeof value === 'string' && value.startsWith(marker) ? BigInt(value.slice(marker.length)) : value);
}
