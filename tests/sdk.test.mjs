import test from 'node:test';import assert from 'node:assert/strict';import {CatalogBuilder,CatalogEditor,WritePlanner,Catalog,openDocument,CatalogGraph,PortolanError,validateMetadata} from '../dist/index.js';
import {nodeTransport} from '../dist/node.js';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const root=()=>new CatalogEditor(new CatalogBuilder({id:'demo',specVersion:'0.3.0'}).title('Demo').description('Example').build())
  .setDocumentation({key:'README.md',ownerKey:'catalog.json',relation:'describedby',content:'# Demo\n'})
  .setDocumentation({key:'AGENTS.md',ownerKey:'catalog.json',relation:'agents',content:'# Agents\n'})
  .build();
const planner=new WritePlanner();const decode=o=>JSON.parse(new TextDecoder().decode(o.content));
test('deterministic root and schema',()=>{const g=root(),p=planner.plan(g);assert.deepEqual(p,planner.plan(g));assert.equal(decode(p.operations.find(o=>o.key==='catalog.json')).links.length,4);assert.equal(g.documents[0].document.links,undefined);});
test('nested authoring and copy on write',()=>{const g=root();const e=new CatalogEditor(g).addDocument({key:'roads/collection.json',parentKey:'catalog.json',document:{type:'Collection',id:'roads',stac_version:'1.1.0',title:'Roads',description:'Roads',assets:{data:{href:'roads.parquet','file:size':42}}}}).setDocumentation({key:'roads/README.md',ownerKey:'roads/collection.json',relation:'describedby',content:'# Roads\n'}).setDocumentation({key:'roads/AGENTS.md',ownerKey:'roads/collection.json',relation:'agents',content:'# Road agents\n'}).build();const p=planner.plan(e);assert.equal(g.documents.length,1);assert.equal(decode(p.operations.find(o=>o.key==='catalog.json')).links.find(l=>l.rel==='child').title,'Roads');const next=new CatalogEditor(e).removeDocument('roads/collection.json').build();assert.equal(planner.plan(next,{priorManagedKeys:p.operations.map(o=>o.key)}).operations.find(o=>o.key==='roads/collection.json').kind,'delete');});
test('reject unsafe paths',()=>{assert.throws(()=>planner.plan(root(),{keyPrefix:'../escape'}),{code:'INVALID_OUTPUT_PATH'});});
test('round trip through caller-owned memory transport',async()=>{const p=planner.plan(root());const t={async read(uri){return {uri,document:decode(p.operations.find(o=>o.key===new URL(uri).pathname.slice(1)))}}};const c=await Catalog.open('https://example.test/catalog.json',t);assert.equal(c.id,'demo');assert.deepEqual(await c.collections(),[]);});
test('recursive read and original asset href',async()=>{const data={'https://x/catalog.json':{type:'Catalog',id:'r',links:[{rel:'child',href:'nested/catalog.json'}]},'https://x/nested/catalog.json':{type:'Catalog',id:'n',links:[{rel:'child',href:'../catalog.json'},{rel:'child',href:'collection.json'}]},'https://x/nested/collection.json':{type:'Collection',id:'c',assets:{data:{href:'s3://bucket/a.parquet',extra:true}}}};const t={async read(uri){return {uri,document:data[uri]}}};const c=await openDocument('https://x/catalog.json',t);const [collection]=await c.collections();assert.equal(collection.assets()[0].href,'s3://bucket/a.parquet');assert.equal(collection.assets()[0].data.extra,true);});
test('metadata validation reports version-aware findings and scope',async()=>{const document={type:'Catalog',id:'demo',description:'Demo',stac_extensions:['https://schemas.portolan-sdi.org/portolan/v0.3.0/schema.json'],links:[{rel:'child',href:'collection.json'}]};const collection={type:'Collection',id:'roads',title:'Roads',assets:{data:{href:'s3://bucket/roads.parquet',alternate:{https:{href:'https://example.test/roads.parquet'}}}}};const t={async read(uri){return {uri,document:uri.endsWith('collection.json')?collection:document}}};const result=await validateMetadata(await Catalog.open('https://example.test/catalog.json',t));assert.equal(result.specVersion,'0.3.0');assert.equal(result.valid,false);assert.deepEqual(result.findings.map(({code,severity})=>({code,severity})),[{code:'PTL-TTL-001',severity:'error'},{code:'PTL-AST-002',severity:'warning'}]);assert.deepEqual(result.uncheckedScopes,['asset-bytes','live-hosting']);});
test('metadata validation rejects unsupported declared profiles',async()=>{const t={async read(uri){return {uri,document:{type:'Catalog',id:'demo',title:'Demo',stac_extensions:['https://schemas.portolan-sdi.org/portolan/v9.9.9/schema.json']}}}};await assert.rejects(()=>validateMetadata(new Catalog({type:'Catalog',id:'demo',title:'Demo',stac_extensions:['https://schemas.portolan-sdi.org/portolan/v9.9.9/schema.json']},'https://example.test/catalog.json',t)),error=>error instanceof PortolanError&&error.code==='UNSUPPORTED_PROFILE');});
test('node transport reads local JSON and maps missing files',async()=>{const directory=await mkdtemp(join(tmpdir(),'portolan-ts-test-'));try{const path=join(directory,'catalog.json');await writeFile(path,JSON.stringify({type:'Catalog',id:'local'}));assert.equal((await nodeTransport.read(path)).document.id,'local');await assert.rejects(()=>nodeTransport.read(join(directory,'missing.json')),error=>error instanceof PortolanError&&error.code==='NOT_FOUND');}finally{await rm(directory,{recursive:true,force:true});}});

test('tolerant traversal keeps independent branches and reports failures', async () => {
  const values = {
    'https://x/catalog.json': { type: 'Catalog', id: 'root', links: [
      { rel: 'child', href: 'a.json' }, { rel: 'child', href: 'missing.json' },
      { rel: 'child', href: 'branch.json' },
    ] },
    'https://x/a.json': { type: 'Collection', id: 'a' },
    'https://x/branch.json': { type: 'Catalog', id: 'branch', links: [
      { rel: 'child', href: 'catalog.json' }, { rel: 'child', href: 'c.json' },
    ] },
    'https://x/c.json': { type: 'Collection', id: 'c' },
  };
  const transport = { async read(uri) {
    if (uri.endsWith('missing.json')) throw new PortolanError('NOT_FOUND', 'missing');
    return { uri, document: values[uri] };
  } };
  const result = await (await Catalog.open('https://x/catalog.json', transport)).collectionsTolerant();
  assert.deepEqual(result.entries.map(entry => entry.id), ['a', 'c']);
  assert.equal(result.complete, false);
  assert.deepEqual(result.diagnostics, [{
    code: 'NOT_FOUND', reference: 'https://x/missing.json',
    parentReference: 'https://x/catalog.json', operation: 'read_child',
    message: 'Linked document was not found',
  }]);
});

test('tolerant recursive items distinguish item failures and sanitize references', async () => {
  const transport = { async read(uri) {
    if (uri.includes('secret')) throw new PortolanError('READ_ERROR', 'secret');
    return { uri, document: uri.endsWith('catalog.json')
      ? { type: 'Catalog', id: 'root', links: [
          { rel: 'item', href: 'a.json' },
          { rel: 'item', href: 'https://user:pass@x/secret.json?token=1#part' },
        ] }
      : { type: 'Feature', id: 'a' } };
  } };
  const result = await (await Catalog.open('https://x/catalog.json', transport)).itemsRecursiveTolerant();
  assert.deepEqual(result.entries.map(entry => entry.id), ['a']);
  assert.equal(result.diagnostics[0].operation, 'read_item');
  assert.equal(result.diagnostics[0].reference, 'https://x/secret.json');
});
