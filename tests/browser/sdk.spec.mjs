import { test, expect } from '@playwright/test';

test('reads a redirected catalog and resolves links from the final URL', async ({ page, baseURL }) => {
  await page.goto(`${baseURL}/fixtures/catalog.json`);
  const result = await page.evaluate(async () => {
    const { Catalog } = await import('/dist/index.js');
    const catalog = await Catalog.open('/redirect/catalog.json');
    const collections = await catalog.collections();
    return { href: catalog.href, ids: collections.map(value => value.id), asset: collections[0].assets()[0].href };
  });
  expect(result).toEqual({ href: `${baseURL}/fixtures/catalog.json`, ids: ['roads'], asset: 'https://example.test/roads.parquet' });
});

test('maps browser fetch failures to stable SDK errors', async ({ page, baseURL }) => {
  await page.goto(`${baseURL}/fixtures/catalog.json`);
  const result = await page.evaluate(async () => {
    const { Catalog } = await import('/dist/index.js');
    const codes = [];
    for (const uri of ['/missing.json', '/fixtures/malformed.json']) {
      try { await Catalog.open(uri); } catch (error) { codes.push(error.code); }
    }
    return codes;
  });
  expect(result).toEqual(['NOT_FOUND', 'INVALID_JSON']);
});

test('builds, edits, validates, and plans without storage access', async ({ page, baseURL }) => {
  await page.goto(`${baseURL}/fixtures/catalog.json`);
  const result = await page.evaluate(async () => {
    const { Catalog, CatalogBuilder, CatalogEditor, WritePlanner, validateMetadata } = await import('/dist/index.js');
    const catalog = await Catalog.open('/fixtures/catalog.json');
    const validation = await validateMetadata(catalog);
    const graph = new CatalogBuilder({ id: 'browser', specVersion: '0.3.0' }).title('Browser').description('Browser test').build();
    const edited = new CatalogEditor(graph).setField('catalog.json', 'x-browser', true).build();
    const plan = new WritePlanner().plan(edited);
    return { valid: validation.valid, operations: plan.operations.map(value => [value.kind, value.key]), document: JSON.parse(new TextDecoder().decode(plan.operations[0].content)) };
  });
  expect(result.valid).toBe(true);
  expect(result.operations).toEqual([['put', 'catalog.json']]);
  expect(result.document['x-browser']).toBe(true);
});
