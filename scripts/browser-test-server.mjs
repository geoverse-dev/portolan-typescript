import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const host = '127.0.0.1';
const port = 4173;
const json = value => JSON.stringify(value);
const catalog = { type: 'Catalog', stac_version: '1.1.0', stac_extensions: ['https://schemas.portolan-sdi.org/portolan/v0.3.0/schema.json'], id: 'browser', title: 'Browser', description: 'Browser test', links: [{ rel: 'child', href: 'nested/collection.json', title: 'Roads' }] };
const collection = { type: 'Collection', stac_version: '1.1.0', id: 'roads', title: 'Roads', description: 'Roads', links: [], assets: { data: { href: 'https://example.test/roads.parquet', roles: ['data'] } } };

createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://${host}:${port}`);
  if (url.pathname.startsWith('/dist/')) {
    try {
      const body = await readFile(resolve(`.${url.pathname}`));
      response.writeHead(200, { 'content-type': 'application/javascript' }).end(body);
    } catch { response.writeHead(404).end(); }
    return;
  }
  if (url.pathname === '/redirect/catalog.json') {
    response.writeHead(302, { location: '/fixtures/catalog.json' }).end(); return;
  }
  if (url.pathname === '/fixtures/catalog.json') {
    response.writeHead(200, { 'content-type': 'application/json' }).end(json(catalog)); return;
  }
  if (url.pathname === '/fixtures/nested/collection.json') {
    response.writeHead(200, { 'content-type': 'application/json' }).end(json(collection)); return;
  }
  if (url.pathname === '/fixtures/malformed.json') {
    response.writeHead(200, { 'content-type': 'application/json' }).end('{'); return;
  }
  response.writeHead(404, { 'content-type': 'application/json' }).end(json({ error: 'not found' }));
}).listen(port, host);
